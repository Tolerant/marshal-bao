// Симуляция боя. Не трогает DOM, поэтому баланс гоняется в node (tools/balance.js).
(() => {
  const { BASE, ENEMIES, TURRETS, W, H } = SS;
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const sfx = (name) => SS.sfx && SS.sfx(name);

  function segDist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k);
  }
  // Точка на дороге со сдвигом поперёк участка: колонна идёт по всей ширине дороги.
  function lane(path, i, off) {
    const s = Math.max(1, i), a = path[s - 1], b = path[s], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [path[i][0] - (b[1] - a[1]) / l * off, path[i][1] + (b[0] - a[0]) / l * off];
  }
  SS.nearestPath = (paths, x, y) => {
    let best = { path: paths[0], d: Infinity };
    for (const p of paths) { const d = SS.roadDist([p], x, y); if (d < best.d) best = { path: p, d }; }
    return best;
  };
  SS.roadDist = (paths, x, y) => Math.min(...paths.flatMap((p) => p.slice(1).map((pt, i) => segDist(x, y, p[i], pt))));

  // Площадки под турели: рядом с дорогой, но не на ней и не под интерфейсом.
  function makePads(paths) {
    const found = [];
    for (let y = 110; y <= 640; y += 14) {
      for (let x = 100; x <= 1220; x += 14) {
        const d = SS.roadDist(paths, x, y);
        if (d < 62 || d > 92) continue;
        if (Math.hypot(x - BASE.x, y - BASE.y) < 140) continue;
        if ((x < 330 && y > 540) || (x > 890 && y > 590)) continue;
        // Чем больше дороги в радиусе, тем ценнее место.
        let cover = 0;
        for (const p of paths) for (let i = 1; i < p.length; i++) {
          for (let k = 0; k < 1; k += 0.1) {
            if (Math.hypot(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k - x, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k - y) < 170) cover++;
          }
        }
        found.push({ x, y, cover });
      }
    }
    found.sort((a, b) => b.cover - a.cover);
    const pads = [];
    const limit = 12 + paths.length;
    for (const c of found) {
      if (pads.length >= limit) break;
      if (pads.every((p) => dist(p, c) > 100)) pads.push({ ...c, turret: null });
    }
    return pads;
  }

  class Battle {
    constructor(index, stats) {
      this.level = SS.LEVELS[index];
      this.index = index;
      this.s = stats;
      this.hp = stats.maxHp;
      this.cash = this.level.cash + stats.cash;
      this.t = 0;
      this.wave = 0;
      this.waveTimer = 15;
      this.queue = [];
      this.enemies = [];
      this.pads = makePads(this.level.paths);
      this.fx = []; this.parts = []; this.bodies = []; this.wrecks = []; this.decals = []; this.texts = []; this.shots = [];
      this.events = [];
      this.kills = 0;
      this.pointer = { x: 600, y: 360, inside: false };
      this.cd = 0.5;
      this.airCd = 8;
      this.tankCd = 10;
      this.rams = [];
      this.nuke = 0.55;
      this.nukeBusy = false;
      this.shake = 0;
      this.flash = 0;
      this.over = null;
      this.mood = { name: 'idle', t: 0 };
      this.preview = null;

      this.allies = [];
      for (let i = 0; i < stats.guards; i++) {
        const a = Math.PI + (i - (stats.guards - 1) / 2) * 0.42;
        this.allies.push({ x: BASE.x + Math.cos(a) * 92, y: BASE.y + Math.sin(a) * 92, cd: rand(0, 1), aim: Math.PI, flash: 0, skin: i % 3 });
      }
      this.tank = stats.tank ? { x: BASE.x - 10, y: BASE.y + 112, cd: 1, aim: Math.PI, flash: 0 } : null;
      this.banner = null;
      this.plan = this.planWave(0);
    }

    emit(name) {
      this.events.push(name);
      if (this.events.length > 8) this.events.shift();
    }
    react(name, t = 2) { this.mood = { name, t }; }

    // ---------- волны ----------
    // Волна планируется заранее: игрок видит, с каких дорог и кто придёт, и успевает перестроиться.
    planWave(i) {
      const L = this.level;
      const pick = (arr) => arr[(Math.random() * arr.length) | 0];
      const open = L.types.slice(0, Math.max(3, Math.ceil(L.types.length * (i + 2) / (L.waves + 1))));
      const lanes = L.paths.slice(0, Math.min(L.paths.length, 1 + Math.ceil(i / 2)));
      let budget = (9 + i * 6) * L.size;
      const counts = {};
      const add = (type) => { counts[type] = (counts[type] || 0) + 1; budget -= ENEMIES[type].threat; };
      // Каждая волна с «лицом»: почти половина бюджета уходит на один тип, чаще самый новый.
      const focus = Math.random() < 0.65 ? open[open.length - 1] : pick(open);
      for (let f = budget * 0.45; f > 0 && ENEMIES[focus].threat <= budget + 2; f -= ENEMIES[focus].threat) add(focus);
      while (budget > 0) {
        const pool = open.filter((t) => ENEMIES[t].threat <= budget + 2);
        add(pool.length ? pick(pool) : 'soldier');
      }
      if (L.boss && i === L.waves - 1) counts.mega = 1;

      // Группы по дорогам: на каждой дороге свой ритм, поэтому с разных сторон давят одновременно.
      const entries = [], summary = new Map(), laneT = new Map();
      for (const [type, n] of Object.entries(counts)) {
        const d = ENEMIES[type], size = d.threat < 3 ? 6 : d.threat < 7 ? 3 : 1;
        for (let left = n; left > 0; left -= size) {
          const path = type === 'mega' ? lanes[0] : pick(lanes);
          const k = Math.min(size, left);
          let t = laneT.get(path) ?? rand(0, 2);
          for (let j = 0; j < k; j++) {
            entries.push({ type, path, delay: type === 'mega' ? 2 : t });
            t += d.vehicle || d.flying ? 0.9 : 0.35;
          }
          laneT.set(path, t + 1);
          const sum = summary.get(path) || {};
          sum[type] = (sum[type] || 0) + k;
          summary.set(path, sum);
        }
      }
      const totals = {};
      for (const e of entries) totals[e.type] = (totals[e.type] || 0) + 1;
      const types = Object.keys(totals).sort((a, b) => ENEMIES[b].threat - ENEMIES[a].threat);
      return { entries, summary, totals, types, text: types.map((t) => ENEMIES[t].icon + '×' + totals[t]).join(' '), boss: !!counts.mega };
    }

    callWave() {
      if (this.over || this.wave >= this.level.waves) return;
      const bonus = this.wave ? Math.round(Math.max(0, this.waveTimer) * 3) : 0;
      this.cash += bonus;
      const plan = this.plan, i = this.wave++;
      let last = 0;
      for (const e of plan.entries) {
        this.queue.push({ type: e.type, delay: e.delay, path: e.path, wave: i });
        last = Math.max(last, e.delay);
      }
      this.waveTimer = last + 16;

      // Баннер: откуда идут и кто новый. Подсказка про каждый новый тип показывается один раз.
      const dirs = [...plan.summary.keys()].map((p) => p.label).filter((v, k, a) => a.indexOf(v) === k);
      const fresh = this.demo ? [] : plan.types.filter((t) => ENEMIES[t].hint && !SS.seen.has(t));
      fresh.forEach((t) => SS.seen.add(t));
      const dirText = dirs.length > 1 ? dirs.slice(0, -1).join(', ') + ' и ' + dirs[dirs.length - 1] : dirs[0];
      this.banner = {
        t: fresh.length ? 7 : 3.5, title: 'Волна ' + (i + 1) + ' из ' + this.level.waves, sub: 'идут с ' + dirText, list: plan.text,
        hint: fresh.length ? ENEMIES[fresh[0]].icon + ' ' + ENEMIES[fresh[0]].hint : '',
      };
      this.plan = this.wave < this.level.waves ? this.planWave(this.wave) : null;
      this.emit(plan.boss ? 'boss' : 'wave');
      if (fresh.length) this.emit('newenemy');
      sfx(plan.boss ? 'siren' : 'horn');
    }

    spawn(type, path, at, wave = this.wave - 1) {
      const d = ENEMIES[type];
      const hp = d.hp * this.level.hp * (1 + wave * 0.15);
      const off = d.vehicle ? rand(-12, 12) : rand(-24, 24);
      const e = {
        type, d, hp, max: hp, path, wp: at ? at.wp : 1, off, r: d.r,
        x: at ? at.x : lane(path, 0, off)[0] + rand(-10, 10), y: at ? at.y : lane(path, 0, off)[1],
        speed: d.speed * rand(0.9, 1.1), atk: rand(0, 0.6), hit: 0, flash: 0,
        phase: rand(0, 6), a: 0, aim: 0, firing: false, travel: at ? at.travel : 0, dead: false,
      };
      this.enemies.push(e);
      return e;
    }

    // ---------- урон и смерть ----------
    damage(e, amount, from, pierce) {
      if (e.dead) return;
      if (e.shield > 0) amount *= 0.5;
      const dealt = pierce ? amount : Math.max(amount * 0.2, amount - (e.d.armor || 0));
      e.hp -= dealt;
      e.hit = 0.09;
      // Числа урона только у заметных ударов, чтобы пулемёт не засыпал экран.
      if (dealt >= 8 && dealt < 9999 && this.texts.length < 45) {
        this.texts.push({ x: e.x + rand(-8, 8), y: e.y - e.r - 10, txt: Math.round(dealt), t: 0.7, color: dealt >= 60 ? '#ffd24a' : '#fff', big: dealt >= 60 });
      }
      if (e.hp <= 0) this.kill(e, from);
    }

    kill(e, from) {
      e.dead = true;
      const value = Math.max(1, Math.round(e.d.cash * 0.65 * this.s.bounty));
      this.cash += value;
      this.kills++;
      this.nuke = Math.min(1, this.nuke + (e.d.cash / 1500) * this.s.nukeRate);
      if (this.texts.length < 30 && (e.d.vehicle || Math.random() < 0.3)) this.texts.push({ x: e.x, y: e.y - e.r - 6, txt: '+$' + value, t: 0.9, color: '#8dff7a' });
      if (e.d.vehicle) {
        this.explode(e.x, e.y - (e.d.flying ? 30 : 0), e.r * 2.2);
        this.wrecks.push({ x: e.x, y: e.y, type: e.type, a: e.a, t: e.d.boss ? 12 : 5, smoke: 0, fall: e.d.flying ? 40 : 0 });
        this.debris(e.x, e.y, e.d.boss ? 40 : 10);
        if (e.d.cargo) {
          for (let i = 0; i < e.d.cargo; i++) this.spawn(e.d.cargoType || 'soldier', e.path, { x: e.x + rand(-24, 24), y: e.y + rand(-20, 20), wp: e.wp, travel: e.travel });
        }
        if (e.d.boss) {
          for (let i = 0; i < 7; i++) this.fx.push({ kind: 'later', x: e.x + rand(-70, 70), y: e.y + rand(-50, 50), r: rand(50, 100), t: 0, dur: 0.15 + i * 0.18 });
          this.shake = 1.6;
        }
      } else if (this.bodies.length < 90) {
        // Взрыв подбрасывает солдата, пуля просто валит.
        const a = from ? Math.atan2(e.y - from.y, e.x - from.x) : rand(0, 6.28);
        const v = from && from.force ? rand(90, 230) : rand(5, 25);
        this.bodies.push({
          x: e.x, y: e.y, z: 0, type: e.type, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7,
          vz: from && from.force ? rand(170, 330) : 40, rot: 0, vr: (Math.cos(a) < 0 ? -1 : 1) * (from && from.force ? rand(8, 16) : 5), t: 2.6,
        });
        if (Math.random() < 0.25) sfx('yell');
      }
    }

    debris(x, y, n) {
      for (let i = 0; i < n && this.parts.length < 700; i++) {
        this.parts.push({ kind: 'debris', x, y, vx: rand(-200, 200), vy: rand(-280, -40), t: rand(0.5, 1.1), size: rand(3, 7), rot: rand(0, 6), color: Math.random() < 0.5 ? '#3a3548' : '#6b6478' });
      }
    }

    smoke(x, y, size, t = 0.8, color = '#4a4058') {
      if (this.parts.length < 700) this.parts.push({ kind: 'smoke', x: x + rand(-6, 6), y, vx: rand(-14, 14), vy: rand(-45, -18), t, max: t, size, color });
    }

    explode(x, y, r) {
      this.fx.push({ kind: 'boom', x, y, r, t: 0, dur: 0.55, seed: rand(0, 6) });
      this.decals.push({ kind: 'crater', x, y, r: r * 0.55 });
      for (let i = 0; i < r / 7 && this.parts.length < 700; i++) {
        const a = rand(0, 6.28), v = rand(80, 320);
        this.parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: rand(0.2, 0.5), size: rand(1.5, 3.5), color: Math.random() < 0.5 ? '#ffe066' : '#ff8a2a' });
      }
      this.smoke(x, y - 10, r * 0.25, 1.1);
      this.shake = Math.max(this.shake, Math.min(0.45, r / 220));
      sfx(r > 70 ? 'bigboom' : 'boom');
    }

    blast(x, y, r, dmg, pierce) {
      const from = { x, y, force: true };
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - x, e.y - y) <= r + e.r * 0.7) this.damage(e, dmg, from, pierce);
      }
      this.explode(x, y, r);
    }

    // ---------- способности ----------
    airstrike(x, y) {
      if (this.airCd > 0 || this.over) return false;
      this.airCd = this.s.airCd;
      this.fx.push({ kind: 'plane', x: -200, y, t: 0, dur: (W + 500) / 850 });
      for (let i = 0; i < 7; i++) {
        const bx = x - 240 + i * 80;
        this.shots.push({ kind: 'drop', x: bx, y: y + rand(-28, 28), delay: (bx + 200) / 850, t: 0, dur: 0.45, blast: 75, dmg: 70 * this.s.airPower });
      }
      this.emit('air');
      this.react('laugh', 1.5);
      sfx('plane');
      return true;
    }

    launchNuke(x, y) {
      if (this.nuke < 1 || this.nukeBusy || this.over) return false;
      this.nuke = 0;
      this.nukeBusy = true;
      this.fx.push({ kind: 'nukefall', x, y, t: 0, dur: 2.2 });
      this.emit('nuke');
      this.react('laugh', 5);
      sfx('siren');
      return true;
    }

    detonate(x, y) {
      this.flash = 1;
      this.shake = 2.8;
      this.fx.push({ kind: 'mushroom', x, y, t: 0, dur: 4.5, seed: rand(0, 6) });
      this.fx.push({ kind: 'shock', x, y, t: 0, dur: 1.4, hit: new Set() });
      this.decals.push({ kind: 'nuke', x, y, r: 190 });
      sfx('nuke');
    }

    // ---------- стройка ----------
    build(pad, type) {
      const d = TURRETS[type];
      if (pad.turret || this.cash < d.cost) return false;
      this.cash -= d.cost;
      pad.turret = { type, lvl: 1, x: pad.x, y: pad.y, a: Math.PI, cd: 0.2, flash: 0, born: this.t, spent: d.cost, spec: null };
      for (let i = 0; i < 10; i++) this.smoke(pad.x + rand(-20, 20), pad.y + rand(-4, 14), rand(5, 10), 0.6, '#d9c9a8');
      this.emit('build');
      sfx('build');
      return true;
    }
    upgrade(pad) {
      const tr = pad.turret;
      if (!tr || tr.lvl >= 3) return false;
      const cost = SS.upgradeCost(tr.type, tr.lvl);
      if (this.cash < cost) return false;
      this.cash -= cost;
      tr.spent += cost;
      tr.lvl++;
      tr.born = this.t;
      sfx('build');
      return true;
    }
    specialize(pad, id) {
      const tr = pad.turret;
      if (!tr || tr.lvl < 3 || tr.spec || !SS.SPECS[tr.type].some((s) => s.id === id)) return false;
      const cost = SS.specCost(tr.type);
      if (this.cash < cost) return false;
      this.cash -= cost; tr.spent += cost; tr.spec = id; tr.born = this.t;
      for (let i = 0; i < 12; i++) this.parts.push({ kind: 'spark', x: pad.x + rand(-16, 16), y: pad.y - 20, vx: rand(-90, 90), vy: rand(-200, -60), t: rand(0.3, 0.7), size: rand(2, 4), color: '#8ff0ff', rot: 0 });
      sfx('buy');
      return true;
    }
    sell(pad) {
      if (!pad.turret) return;
      this.cash += Math.round(pad.turret.spent * 0.6);
      this.smoke(pad.x, pad.y, 16);
      pad.turret = null;
      sfx('buy');
    }

    // ---------- встречные танки ----------
    // Танки выезжают из бункера и идут по выбранной дороге НАВСТРЕЧУ врагам: давят пехоту и бьют из пушки.
    sendTanks(path) {
      if (this.tankCd > 0 || this.over || !path) return false;
      this.tankCd = this.s.tankCd;
      const route = path.slice().reverse();
      const a = route[0], b = route[1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      for (let i = 0; i < this.s.tankN; i++) {
        const off = ((i % 3) - 1) * 18;
        this.rams.push({
          route, wp: 1, off, x: a[0] + dx / l * 85 - dy / l * off, y: a[1] + dy / l * 85 + dx / l * off,
          a: Math.atan2(dy, dx), aim: Math.atan2(dy, dx), delay: i * 0.8, hp: 170, max: 170, cd: 0.5, crush: 0, flash: 0, phase: 0, r: 24,
        });
      }
      this.emit('tanks');
      this.react('laugh', 1.5);
      sfx('engine');
      return true;
    }

    updateRams(dt) {
      // Вражеская техника с пушкой стреляет по танкам, пока едет.
      const live = this.rams.filter((r) => r.delay <= 0 && !r.gone);
      if (live.length) {
        for (const e of this.enemies) {
          if (e.dead || !e.d.vehicle || !e.d.range || e.firing) continue;
          e.ramCd = (e.ramCd || 0) - dt;
          if (e.ramCd > 0) continue;
          const r = live.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < e.d.range);
          if (!r) continue;
          e.ramCd = e.d.rate; e.flash = 0.1;
          e.aim = Math.atan2(r.y - e.y, r.x - e.x);
          r.hp -= e.d.dmg * 3;
          this.fx.push({ kind: 'tracer', x: e.x, y: e.y - (e.d.flying ? 34 : 6), x2: r.x, y2: r.y, t: 0, dur: 0.07 });
        }
      }
      for (const r of this.rams) {
        if (r.delay > 0) {
          r.delay -= dt;
          if (r.delay <= 0) this.smoke(r.x, r.y, 14, 0.8, '#cfc8dc');
          continue;
        }
        r.flash -= dt; r.cd -= dt; r.crush -= dt; r.phase += dt * 6;
        let [tx, ty] = lane(r.route, r.wp, r.off);
        if (Math.hypot(tx - r.x, ty - r.y) < 26) {
          if (r.wp >= r.route.length - 1) { r.gone = true; continue; }
          r.wp++;
          [tx, ty] = lane(r.route, r.wp, r.off);
        }
        const a = Math.atan2(ty - r.y, tx - r.x);
        let turn = a - r.a;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        r.a += turn * Math.min(1, dt * 8);
        r.x += Math.cos(r.a) * 78 * dt;
        r.y += Math.sin(r.a) * 78 * dt;
        if (Math.random() < dt * 12) this.smoke(r.x - Math.cos(r.a) * 26, r.y - Math.sin(r.a) * 26, 6, 0.5, 'rgba(120,100,80,.7)');
        // Таран: гусеницы давят всех, кто под ними.
        if (r.crush <= 0) {
          r.crush = 0.22;
          for (const e of this.enemies) {
            if (e.dead || e.d.flying || Math.hypot(e.x - r.x, e.y - r.y) > r.r + e.r * 0.6) continue;
            this.damage(e, e.d.boss ? 25 : 45, { x: r.x, y: r.y });
            r.hp -= e.d.boss ? 12 : e.d.vehicle ? 5 : 1;
          }
        }
        let best = null, bd = 260;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - r.x, e.y - r.y);
          if (d < bd) { bd = d; best = e; }
        }
        r.aim = best ? Math.atan2(best.y - r.y, best.x - r.x) : r.a;
        if (best && r.cd <= 0 && bd > 40) {
          r.cd = 1.2; r.flash = 0.12;
          this.shots.push({ kind: 'shell', sx: r.x, sy: r.y - 12, x: best.x, y: best.y, t: 0, dur: 0.28, dmg: 60 * this.s.turretDmg, blast: 46 });
          sfx('cannon');
        }
        if (r.hp <= 0) {
          r.gone = true;
          this.explode(r.x, r.y, 50);
          this.wrecks.push({ x: r.x, y: r.y, type: 'tank', a: r.a, t: 4, smoke: 0, fall: 0 });
          this.debris(r.x, r.y, 8);
        }
      }
      this.rams = this.rams.filter((r) => !r.gone);
    }

    // Ближе всех к бункеру из тех, кто в радиусе.
    target(x, y, range, air = true, detect = false) {
      let best = null, bd = Infinity;
      for (const e of this.enemies) {
        if (e.dead || (!air && e.d.flying) || (e.d.stealth && !detect) || e.x < 0 || e.x > W || e.y < 0 || e.y > H) continue;
        if (Math.hypot(e.x - x, e.y - y) > range) continue;
        const d = Math.hypot(e.x - BASE.x, e.y - BASE.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }

    tracer(x, y, e, dmg, pierce) {
      this.fx.push({ kind: 'tracer', x, y, x2: e.x + rand(-4, 4), y2: e.y - (e.d.flying ? 34 : 6), t: 0, dur: 0.07 });
      if (this.parts.length < 600) this.parts.push({ kind: 'casing', x, y, vx: rand(-60, 60), vy: rand(-130, -60), t: 0.45, size: 2.5, color: '#e8b43a', rot: rand(0, 6) });
      this.damage(e, dmg, { x, y }, pierce);
    }

    fire(tr, e, st) {
      tr.a = Math.atan2(e.y - (e.d.flying ? 34 : 0) - tr.y + 16, e.x - tr.x);
      tr.flash = 0.09;
      const mx = tr.x + Math.cos(tr.a) * 30, my = tr.y - 16 + Math.sin(tr.a) * 30;
      if (tr.type === 'mg') {
        this.tracer(mx, my, e, st.dmg, st.pierce);
        sfx('gun');
      } else if (tr.type === 'rocket') {
        this.shots.push({ kind: 'rocket', x: mx, y: my, target: e, tx: e.x, ty: e.y, a: tr.a, speed: 440, dmg: st.dmg, blast: st.blast, cluster: st.cluster, puff: 0 });
        sfx('rocket');
      } else if (tr.type === 'cannon') {
        // Упреждение: снаряд летит по дуге туда, где враг окажется.
        const lead = e.firing ? 0 : e.speed * 0.8;
        this.shots.push({ kind: 'shell', sx: mx, sy: my, x: e.x + Math.cos(e.a) * lead, y: e.y + Math.sin(e.a) * lead, t: 0, dur: 0.8, dmg: st.dmg, blast: st.blast, pierce: st.pierce });
        this.smoke(mx, my, 12, 0.6, '#cfc8dc');
        this.shake = Math.max(this.shake, 0.1);
        sfx('cannon');
      } else if (tr.type === 'flame') {
        for (const o of this.enemies) {
          if (o.dead || o.d.flying || Math.hypot(o.x - tr.x, o.y - tr.y) > st.range) continue;
          let da = Math.atan2(o.y - tr.y, o.x - tr.x) - tr.a;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) < 0.4) { this.damage(o, st.dmg, tr, true); if (st.burn) o.burn = { t: 4, dps: st.burn }; }
        }
        for (let i = 0; i < 6 && this.parts.length < 700; i++) {
          const a = tr.a + rand(-0.3, 0.3), v = rand(st.range * 1.8, st.range * 3);
          this.parts.push({ kind: 'fire', x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rand(0.2, 0.34), size: rand(5, 10), color: ['#ffe066', '#ffa21f', '#ff561f'][(Math.random() * 3) | 0] });
        }
        sfx('flame');
      } else {
        let from = { x: tr.x, y: tr.y - 44 }, cur = e;
        const seen = new Set();
        for (let i = 0; i < st.chain && cur; i++) {
          seen.add(cur);
          const cy = cur.y - (cur.d.flying ? 34 : 4);
          this.fx.push({ kind: 'zap', x: from.x, y: from.y, x2: cur.x, y2: cy, t: 0, dur: 0.18 });
          const src = cur;
          this.damage(cur, st.dmg, from);
          if (st.stun) cur.stun = st.stun;
          from = { x: src.x, y: cy };
          cur = this.enemies.find((o) => !o.dead && !seen.has(o) && Math.hypot(o.x - src.x, o.y - src.y) < 95);
        }
        sfx('zap');
      }
    }

    // ---------- обновление ----------
    updateEnemies(dt) {
      // Ауры: медики лечат, командиры ускоряют, щитовые дроны режут урон.
      for (const s of this.enemies) {
        if (s.dead || !s.d.aura) continue;
        for (const o of this.enemies) {
          if (o === s || o.dead || Math.hypot(o.x - s.x, o.y - s.y) > s.d.aura) continue;
          if (s.d.heal) {
            if (o.hp < o.max && Math.random() < dt * 4 && this.parts.length < 700) this.parts.push({ kind: 'spark', x: o.x + rand(-6, 6), y: o.y - 10, vx: 0, vy: -40, t: 0.4, size: 3, color: '#6bff8a', rot: 0 });
            o.hp = Math.min(o.max, o.hp + s.d.heal * dt);
          }
          if (s.d.haste) o.haste = 0.25;
          if (s.d.shieldAura) o.shield = 0.25;
        }
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        e.hit -= dt;
        e.flash -= dt;
        if (e.stun > 0) e.stun -= dt;
        if (e.haste > 0) e.haste -= dt;
        if (e.shield > 0) e.shield -= dt;
        if (e.burn) {
          e.burn.t -= dt;
          e.hp -= e.burn.dps * dt;
          if (Math.random() < dt * 9 && this.parts.length < 700) this.parts.push({ kind: 'fire', x: e.x + rand(-5, 5), y: e.y - 6, vx: 0, vy: -50, t: 0.3, size: rand(3, 6), color: '#ff8a1f' });
          if (e.burn.t <= 0) e.burn = null;
          if (e.hp <= 0) { this.kill(e, null); continue; }
        }
        const db = Math.hypot(e.x - BASE.x, e.y - BASE.y);
        const range = e.d.range || BASE.r + e.r;
        e.firing = db <= Math.max(range, BASE.r + e.r) + 3;
        if (e.firing && e.d.suicide) {
          // Сапёры и дроны взрываются о бункер.
          this.hurt(e.d.dmg);
          e.dead = true;
          this.explode(e.x, e.y - (e.d.flying ? 20 : 0), 34);
          continue;
        }
        if (e.firing) {
          e.aim = Math.atan2(BASE.y - e.y, BASE.x - e.x);
          e.a = e.aim;
          e.phase += e.d.flying ? dt * 20 : 0;
          e.atk += dt;
          if (e.atk >= e.d.rate) {
            e.atk = 0;
            e.flash = 0.1;
            if (e.d.shell) {
              this.shots.push({ kind: 'enemyshell', sx: e.x, sy: e.y - 20, x: BASE.x + rand(-30, 30), y: BASE.y + rand(-30, 20), t: 0, dur: 0.5, dmg: e.d.dmg });
              sfx('cannon');
            } else {
              if (e.d.range) this.fx.push({ kind: 'tracer', x: e.x, y: e.y - (e.d.flying ? 34 : 6), x2: BASE.x + rand(-30, 30), y2: BASE.y - rand(0, 40), t: 0, dur: 0.07 });
              this.hurt(e.d.dmg);
            }
          }
        } else {
          let tx = BASE.x, ty = BASE.y;
          if (!e.d.flying && e.wp < e.path.length - 1) {
            [tx, ty] = lane(e.path, e.wp, e.off);
            if (Math.hypot(tx - e.x, ty - e.y) < 28) e.wp++;
          }
          const a = Math.atan2(ty - e.y, tx - e.x);
          let turn = a - e.a;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          e.a += turn * Math.min(1, dt * 9);
          e.aim = e.a;
          const sp = e.speed * (e.stun > 0 && !e.d.noStun ? (e.d.boss ? 0.5 : 0.08) : 1) * (e.haste > 0 ? e.d.haste ? 1 : 1.35 : 1);
          e.x += Math.cos(a) * sp * dt;
          e.y += Math.sin(a) * sp * dt;
          e.phase += dt * e.speed * 0.22;
          e.travel += e.speed * dt;
          if (e.d.vehicle && !e.d.flying && Math.random() < dt * 7) this.smoke(e.x - Math.cos(a) * e.r, e.y - Math.sin(a) * e.r, 5, 0.5, 'rgba(120,100,80,.7)');
        }
        if (e.d.boss && e.hp < e.max * 0.5 && Math.random() < dt * 8) this.smoke(e.x + rand(-30, 30), e.y - 30, 10);
      }
      // Расталкивание пехоты.
      const list = this.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.d.vehicle || e.dead) continue;
        for (let j = i + 1; j < Math.min(list.length, i + 14); j++) {
          const o = list[j];
          if (o.d.vehicle || o.dead) continue;
          const dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy;
          if (d2 < 280 && d2 > 0.01) {
            const d = Math.sqrt(d2), k = (16.7 - d) / d * 0.12;
            e.x += dx * k; e.y += dy * k; o.x -= dx * k; o.y -= dy * k;
          }
        }
      }
    }

    hurt(dmg) {
      this.hp -= dmg;
      this.baseHit = 0.12;
      if (this.mood.t <= 0) {
        this.react('angry', 1.2);
        this.emit(this.hp < this.s.maxHp * 0.3 ? 'low' : 'hit');
      }
      sfx('hurt');
    }

    updateShots(dt) {
      for (const p of this.shots) {
        if (p.kind === 'rocket') {
          if (!p.target.dead) { p.tx = p.target.x; p.ty = p.target.y - (p.target.d.flying ? 34 : 0); }
          p.a = Math.atan2(p.ty - p.y, p.tx - p.x);
          const step = p.speed * dt;
          if (Math.hypot(p.tx - p.x, p.ty - p.y) <= step + 6) {
            p.done = true;
            this.blast(p.tx, p.ty + (p.target.d.flying ? 34 : 0), p.blast, p.dmg);
            for (let i = 0; i < (p.cluster || 0); i++) {
              const ang = i * 6.283 / p.cluster + 0.4;
              this.blast(p.tx + Math.cos(ang) * 46, p.ty + Math.sin(ang) * 36, 30, p.dmg * 0.4);
            }
          } else {
            p.x += Math.cos(p.a) * step; p.y += Math.sin(p.a) * step;
            if ((p.puff += dt) > 0.025) { p.puff = 0; this.smoke(p.x, p.y, 4, 0.35, '#e6e0f0'); }
          }
          continue;
        }
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.t += dt;
        if (p.t >= p.dur) {
          p.done = true;
          if (p.kind === 'enemyshell') { this.explode(p.x, p.y, 34); this.hurt(p.dmg); }
          else this.blast(p.x, p.y, p.blast, p.dmg, p.pierce);
        }
      }
      this.shots = this.shots.filter((p) => !p.done);
    }

    updateFx(dt) {
      const spawned = [];
      for (const f of this.fx) {
        f.t += dt;
        if (f.kind === 'later' && f.t >= f.dur) spawned.push(f);
        if (f.kind === 'nukefall' && f.t >= f.dur) { f.done = true; spawned.push(f); }
        if (f.kind === 'shock') {
          const r = f.t * 1100;
          for (const e of this.enemies) {
            if (e.dead || f.hit.has(e) || Math.hypot(e.x - f.x, e.y - f.y) > r) continue;
            f.hit.add(e);
            this.damage(e, e.d.boss ? e.max * 0.3 * this.s.nukePow : 1e6, { x: f.x, y: f.y, force: true });
          }
          if (f.t >= f.dur) this.nukeBusy = false;
        }
        if (f.kind === 'mushroom' && Math.random() < dt * 14 && f.t < 3) this.smoke(f.x + rand(-90, 90), f.y + rand(-20, 40), rand(10, 22), 1.4);
      }
      this.fx = this.fx.filter((f) => f.t < f.dur && !f.done);
      for (const f of spawned) {
        if (f.kind === 'later') this.explode(f.x, f.y, f.r);
        else this.detonate(f.x, f.y);
      }

      for (const p of this.parts) {
        p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'debris' || p.kind === 'casing' || p.kind === 'spark') { p.vy += 560 * dt; p.rot += dt * 12; }
        if (p.kind === 'smoke') p.size += dt * 14;
      }
      this.parts = this.parts.filter((p) => p.t > 0);
      for (const b of this.bodies) {
        b.t -= dt;
        if (b.landed) continue;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rot += b.vr * dt;
        b.vz -= 700 * dt;
        if (b.z <= 0 && b.vz < 0) {
          b.z = 0; b.landed = true;
          b.rot = b.vr > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      }
      this.bodies = this.bodies.filter((b) => b.t > 0);
      for (const w of this.wrecks) {
        w.t -= dt;
        w.fall = Math.max(0, w.fall - 90 * dt);
        if ((w.smoke += dt) > 0.14) {
          w.smoke = 0;
          this.smoke(w.x, w.y - 8 - w.fall, rand(6, 12), 1.1);
          if (w.t > 2 && this.parts.length < 700) this.parts.push({ kind: 'fire', x: w.x + rand(-14, 14), y: w.y - w.fall, vx: 0, vy: rand(-50, -20), t: 0.35, size: rand(5, 10), color: '#ff8a1f' });
        }
      }
      this.wrecks = this.wrecks.filter((w) => w.t > 0);
      for (const t of this.texts) { t.t -= dt; t.y -= 28 * dt; }
      this.texts = this.texts.filter((t) => t.t > 0);
      this.shake = Math.max(0, this.shake - dt * (this.shake > 1 ? 0.9 : 1.6));
      this.flash = Math.max(0, this.flash - dt * 1.1);
      this.mood.t -= dt;
      if (this.mood.t <= 0) this.mood.name = 'idle';
      this.baseHit -= dt;
      if (this.banner) this.banner.t -= dt;
    }

    update(dt) {
      this.t += dt;
      this.updateFx(dt);
      if (this.over) {
        this.updateShots(dt);
        this.enemies = this.enemies.filter((e) => !e.dead);
        return;
      }

      for (const q of this.queue) {
        q.delay -= dt;
        if (q.delay <= 0) this.spawn(q.type, q.path, null, q.wave);
      }
      this.queue = this.queue.filter((q) => q.delay > 0);
      if (this.wave < this.level.waves) {
        // Первую волну зовёт игрок или таймер; на пустом поле ждём меньше.
        if (this.wave && !this.queue.length && !this.enemies.length) this.waveTimer = Math.min(this.waveTimer, 7);
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) this.callWave();
      }

      this.updateEnemies(dt);

      this.cd -= dt;
      this.airCd -= dt;
      this.tankCd -= dt;
      this.updateRams(dt);
      if (this.cd <= 0 && this.pointer.inside) {
        const { x, y } = this.pointer;
        // Миномёт не тратит заряд впустую.
        if (this.enemies.some((e) => Math.hypot(e.x - x, e.y - y) < this.s.radius + e.r)) {
          this.cd = this.s.cooldown;
          this.shots.push({ kind: 'mortar', sx: BASE.x, sy: BASE.y - 60, x, y, t: 0, dur: 0.32, blast: this.s.radius, dmg: this.s.damage });
          sfx('thump');
        }
      }

      for (const pad of this.pads) {
        const tr = pad.turret;
        if (!tr) continue;
        tr.cd -= dt;
        tr.flash -= dt;
        if (tr.cd > 0) continue;
        const st = SS.turretStats(tr.type, tr.lvl, this.s, tr.spec);
        const e = this.target(tr.x, tr.y, st.range, TURRETS[tr.type].air, TURRETS[tr.type].detect);
        if (e) { tr.cd = st.cd; this.fire(tr, e, st); }
      }

      for (const a of this.allies) {
        a.cd -= dt; a.flash -= dt;
        if (a.cd > 0) continue;
        const e = this.target(a.x, a.y, 175);
        if (!e) continue;
        a.cd = 0.55; a.flash = 0.09;
        a.aim = Math.atan2(e.y - a.y, e.x - a.x);
        this.tracer(a.x + Math.cos(a.aim) * 14, a.y - 4 + Math.sin(a.aim) * 14, e, 4);
        sfx('gun');
      }
      const tk = this.tank;
      if (tk) {
        tk.cd -= dt; tk.flash -= dt;
        const e = this.target(tk.x, tk.y, 270);
        if (e) tk.aim = Math.atan2(e.y - tk.y, e.x - tk.x);
        if (e && tk.cd <= 0) {
          tk.cd = 2.2; tk.flash = 0.12;
          this.shots.push({ kind: 'shell', sx: tk.x, sy: tk.y - 12, x: e.x, y: e.y, t: 0, dur: 0.25, dmg: 55, blast: 50 });
          sfx('cannon');
        }
      }

      this.updateShots(dt);
      this.enemies = this.enemies.filter((e) => !e.dead);
      if (this.s.regen) this.hp = Math.min(this.s.maxHp, this.hp + this.s.regen * dt);
      if (this.hp <= 0) {
        this.hp = 0;
        this.over = 'lose';
        for (let i = 0; i < 9; i++) this.fx.push({ kind: 'later', x: BASE.x + rand(-60, 60), y: BASE.y + rand(-60, 30), r: rand(45, 95), t: 0, dur: 0.05 + i * 0.14 });
        this.react('angry', 99);
        this.emit('lose');
      } else if (this.wave >= this.level.waves && !this.queue.length && !this.enemies.length) {
        this.over = 'win';
        this.react('laugh', 99);
        this.emit('win');
      }
    }

    medals() {
      const part = Math.floor(this.kills / 3) + this.wave * 3;
      return this.over === 'win' ? part + 20 + this.index * 15 : part;
    }
  }

  SS.Battle = Battle;
})();

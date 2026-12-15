// Экраны, HUD, стройка, реплики маршала и главный цикл.
(() => {
  const $ = (id) => document.getElementById(id);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const { W, H, TURRETS } = SS;
  const stage = $('stage'), cv = $('game'), g = cv.getContext('2d');
  const face = $('face').getContext('2d');
  const screen = $('screen'), menuEl = $('menu');
  const SAVE_KEY = 'marshalBao.v1';
  const fresh = () => ({ medals: 0, skills: {}, unlocked: 0, stars: [] });

  let save = fresh();
  try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY)) }; } catch {}
  SS.seen = new Set(save.seen || []);
  const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

  let battle = null, bg = null, decal = null, paused = false, speed = 1, overT = 0, resultShown = false;
  let demo = null, demoBg = null, demoDecal = null, heroCtx = null, padOpen = null, menuKey = '';
  let bubbleT = 0, clock = 0;

  const LINES = {
    start: ['Защищать бункер! И холодильник!', 'Солдаты! Ужин в семь, не опоздайте.', 'Я лично всё проконтролирую. Сидя.'],
    wave:  ['Опять гости без приглашения!', 'Они что, не видели мой портрет?!', 'Встретить как следует!'],
    boss:  ['Ой. Большой. Очень большой!', 'Это что за сундук на гусеницах?!'],
    hit:   ['Кто поцарапал мой бункер?!', 'Мой любимый ковёр!', 'Эй! Там же мои пельмени!'],
    low:   ['Срочно подать вертолёт!', 'Может, переговоры? Нет! Огонь!'],
    build: ['Прекрасная пушка. Вся в меня.', 'Ещё! Больше стволов!', 'Одобряю лично.'],
    ready: ['Красная кнопочка готова…', 'Чешется палец, ох чешется.'],
    nuke:  ['ХА-ХА-ХА! КНОПОЧКА!', 'Всем надеть тёмные очки!'],
    air:   ['Соколы мои, полетели!', 'Бомбите аккуратно: там клумба.'],
    tanks: ['Танки, вперёд! Давить мелочь!', 'Встречный бой! Я всегда мечтал.'],
    win:   ['Я гений. Запишите это в учебники.', 'Ещё один орден мне!'],
    lose:  ['Это… тактическое отступление!'],
  };

  function say(kind, force) {
    if (bubbleT > 0 && !force) return;
    const list = LINES[kind];
    if (!list) return;
    $('bubble').textContent = list[(Math.random() * list.length) | 0];
    $('bubble').classList.remove('hidden');
    bubbleT = 2.8;
  }

  let scaleK = 1;
  function fit() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    scaleK = k;
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  }
  addEventListener('resize', fit);
  fit();

  function show(html, kind = 'dim') {
    screen.innerHTML = html;
    screen.className = 'screen ' + kind;
  }
  const hide = () => { screen.innerHTML = ''; screen.className = 'screen hidden'; };
  const on = (id, fn) => { $(id).onclick = () => { SS.audio.init(); fn(); }; };

  function leaveBattle() {
    battle = null; heroCtx = null;
    $('hud').classList.add('hidden');
    closeMenu();
  }

  // Живой фон меню: бой идёт сам.
  function startDemo() {
    demo = new SS.Battle(3, SS.computeStats({ hp: 6, regen: 3, guards: 4, tank: 1, tdmg: 3 }));
    demo.demo = true;
    const types = ['mg', 'rocket', 'flame', 'tesla', 'cannon'];
    demo.pads.forEach((p, i) => { demo.cash = 9999; demo.build(p, types[i % 5]); });
    demo.callWave();
    demoBg = SS.art.background(demo.level);
    demoDecal = SS.art.canvas(W, H);
  }

  // Офлайн: сервис-воркер кладёт игру в кэш, дальше она работает без сети.
  let offlineReady = false;
  try {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.ready.then(() => { offlineReady = true; const el = $('offline'); if (el) el.textContent = '✔ Работает без интернета'; }).catch(() => {});
    }
  } catch {}

  let onSplash = false;
  function splash() {
    onSplash = true;
    show(`<div class="splash-title">МАРШАЛ БАО</div><div class="splash-sub">ДЕРЖАТЬ БУНКЕР!</div>
      <div class="press">▶ НАЖМИ СТАРТ ◀</div><div class="copyright">© БАО-СОФТ 199X · 1 ИГРОК · 0 ДЕМОКРАТИИ</div>`, 'splash');
    screen.onclick = pressStart;
  }
  function pressStart() {
    if (!onSplash) return;
    onSplash = false;
    screen.onclick = null;
    SS.audio.init();
    SS.sfx('start');
    stage.classList.add('boom');
    setTimeout(() => { stage.classList.remove('boom'); menu(); }, 650);
  }

  function menu() {
    leaveBattle();
    SS.audio.play('title');
    if (!demo) startDemo();
    show(`<div class="menu-left"><div class="title">МАРШАЛ<br>БАО</div><div class="sub">Держать бункер! Приказ самого себя.</div>
      <button class="btn" id="m-play">В БОЙ</button>
      <button class="btn alt" id="m-tree">Награды и улучшения</button>
      <button class="btn alt small" id="m-reset">Сбросить прогресс</button>
      <div class="help">Клик по площадке — построить или улучшить турель.<br>Миномёт сам бьёт туда, где курсор.<br>1 — авиаудар, 2 — ядерка, 3 — танки, F — скорость, Esc — пауза.<br>На телефоне: касайся площадок и кнопок способностей.</div><div class="help" id="offline">${offlineReady ? '✔ Работает без интернета' : ''}</div></div>
      <canvas id="hero" width="620" height="620"></canvas>`);
    heroCtx = $('hero').getContext('2d');
    on('m-play', map);
    on('m-tree', tree);
    on('m-reset', () => {
      const el = $('m-reset');
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Точно стереть? Нажми ещё раз'; return; }
      save = fresh(); store();
      el.dataset.sure = ''; el.textContent = 'Прогресс стёрт';
    });
  }

  function map() {
    leaveBattle();
    SS.audio.play('title');
    const cards = SS.LEVELS.map((l, i) => {
      const locked = i > save.unlocked;
      const stars = save.stars[i] || 0;
      return `<div class="level ${locked ? 'locked' : ''}" data-i="${i}" style="background:${l.ground}">
        <div class="num">${i + 1}</div>
        <div><h3>${locked ? '🔒 ' : ''}${l.name}</h3><div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div></div></div>`;
    }).join('');
    show(`<div class="head">КАРТА ВОЙНЫ</div><div class="levels">${cards}</div>
      <div class="foot"><button class="btn alt small" id="m-back">В меню</button>
      <div class="chip">🎖 <b>${save.medals}</b></div>
      <button class="btn small" id="m-tree">Улучшения</button></div>`, 'solid');
    on('m-back', menu);
    on('m-tree', tree);
    screen.querySelectorAll('.level:not(.locked)').forEach((el) => {
      el.onclick = () => { SS.audio.init(); start(+el.dataset.i); };
    });
  }

  const deltaHtml = (s, maxed) => {
    if (maxed || !s.stat) return '';
    const pv = SS.skillPreview(s, save.skills);
    return `<div class="delta">${pv.label}: <b>${pv.from}</b> → <b>${pv.to}</b></div>`;
  };

  function statRows() {
    const s = SS.computeStats(save.skills);
    const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
    const pct = (v) => Math.round(v * 100) + '%';
    return '<h4>БУНКЕР</h4>' + row('Прочность', s.maxHp) + row('Ремонт', s.regen + '/с') + row('Гвардейцы', s.guards) + row('Танк', s.tank ? 'есть' : 'нет') +
      '<h4>МИНОМЁТ</h4>' + row('Урон', s.damage) + row('Перезарядка', s.cooldown.toFixed(2) + ' с') + row('Радиус', s.radius) +
      '<h4>АРМИЯ</h4>' + row('Деньги на старте', '+' + s.cash) + row('Трофеи', pct(s.bounty)) + row('Урон турелей', pct(s.turretDmg)) +
      row('Дальность турелей', pct(s.turretRange)) + row('Авиаудар', pct(s.airPower)) + row('Заряд ядерки', pct(s.nukeRate)) + row('Встречные танки', s.tankN);
  }

  function tree() {
    leaveBattle();
    SS.audio.play('title');
    const lv = (id) => save.skills[id] || 0;
    const byId = Object.fromEntries(SS.SKILLS.map((s) => [s.id, s]));
    const pos = (s) => [420 + s.x * 150, 150 + s.y * 112];
    // open — можно покупать; mystery — следующий слой, виден как «?».
    const open = (s) => !s.from || lv(s.from) > 0;
    const mystery = (s) => !open(s) && open(byId[s.from]);
    let lines = '', nodes = '';
    for (const s of SS.SKILLS) {
      if (!open(s) && !mystery(s)) continue;
      const [x, y] = pos(s);
      if (s.from) {
        const [px, py] = pos(byId[s.from]);
        lines += `<line x1="${px}" y1="${py}" x2="${x}" y2="${y}" stroke="${open(s) ? '#e8942c' : '#4a4260'}" stroke-width="8"/>`;
      }
      const n = lv(s.id), maxed = n >= s.max;
      const can = open(s) && !maxed && save.medals >= SS.skillCost(s, n);
      const cls = mystery(s) ? 'mystery' : [n ? 'owned' : '', can ? 'can' : '', maxed ? 'max' : ''].join(' ');
      nodes += `<div class="node ${cls}" data-id="${s.id}" style="left:${x - 38}px;top:${y - 38}px">${
        mystery(s) ? '?' : `${s.icon}<em>${n}/${s.max}</em>`}</div>`;
    }
    show(`<div class="head">НАГРАДЫ МАРШАЛА</div><div id="stats">${statRows()}</div>
      <div id="tree"><svg width="950" height="550">${lines}</svg>${nodes}<div id="tip" class="hidden"></div></div>
      <div class="foot"><button class="btn small" id="m-map">К карте</button>
      <div class="chip">🎖 <b>${save.medals}</b></div>
      <button class="btn alt small" id="m-back">В меню</button></div>`, 'solid');
    on('m-map', map);
    on('m-back', menu);

    const tip = $('tip');
    let tipFor = null;
    screen.querySelectorAll('.node:not(.mystery)').forEach((el) => {
      const s = byId[el.dataset.id];
      el.onmouseenter = () => {
        const n = lv(s.id), maxed = n >= s.max, cost = SS.skillCost(s, n);
        const [x, y] = pos(s);
        tip.innerHTML = `<h5>${s.name}</h5><p>${s.desc}</p>${deltaHtml(s, maxed)}<div class="cost" style="color:${maxed ? '#9cf07a' : save.medals >= cost ? '#ffd24a' : '#ff5468'}">${maxed ? 'МАКСИМУМ' : '🎖 ' + cost}</div>`;
        tip.style.left = Math.min(x + 46, 680) + 'px';
        tip.style.top = Math.min(y - 20, 420) + 'px';
        tip.classList.remove('hidden');
      };
      el.onmouseleave = () => tip.classList.add('hidden');
      el.onclick = () => {
        SS.audio.init();
        if (coarse && tipFor !== s.id) { tipFor = s.id; el.onmouseenter(); return; }
        const n = lv(s.id), cost = SS.skillCost(s, n);
        if (n >= s.max || save.medals < cost) return;
        save.medals -= cost;
        save.skills[s.id] = n + 1;
        store();
        SS.sfx('buy');
        tree();
      };
    });
  }

  function start(i) {
    heroCtx = null;
    closeMenu();
    battle = new SS.Battle(i, SS.computeStats(save.skills));
    bg = SS.art.background(battle.level);
    decal = SS.art.canvas(W, H);
    paused = false; resultShown = false; overT = 0; bubbleT = 0;
    $('banner').classList.add('hidden'); $('banner').dataset.k = '';
    hide();
    $('hud').classList.remove('hidden');
    say('start', true);
    SS.audio.play('battle');
    hud();
  }

  // ---------- стройка ----------
  function closeMenu() {
    padOpen = null; menuKey = '';
    menuEl.classList.add('hidden');
    if (battle) battle.preview = null;
  }

  const f1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const arrow = (o, n) => (Math.abs(o - n) < 0.05 ? f1(n) : `${f1(o)} → <b>${f1(n)}</b>`);
  // Сила турели в цифрах; если задано vs, показывает «было → стало».
  function statsHtml(type, lvl, spec, vs) {
    const st = SS.turretStats(type, lvl, battle.s, spec);
    const o = vs ? SS.turretStats(vs.type, vs.lvl, battle.s, vs.spec) : st;
    const parts = [`урон ${arrow(o.dmg, st.dmg)}`, `${arrow(o.dps, st.dps)} урона/с`, `дальность ${arrow(Math.round(o.range), Math.round(st.range))}`];
    if (st.blast) parts.push(`взрыв ${arrow(Math.round(o.blast), Math.round(st.blast))}`);
    if (st.chain) parts.push(`цепь ${arrow(o.chain, st.chain)}`);
    if (st.burn) parts.push(`ожог ${st.burn}/с`);
    if (st.stun) parts.push(`оглушение ${f1(st.stun)} с`);
    if (st.cluster) parts.push(`+${st.cluster} малых взрыва`);
    if (st.pierce) parts.push('пробивает броню');
    return parts.join(' · ');
  }

  let armed = null;
  function drawMenu() {
    const pad = padOpen, tr = pad.turret, cash = battle.cash;
    const specs = tr && tr.lvl >= 3 && !tr.spec ? SS.SPECS[tr.type] : null;
    const upCost = tr && tr.lvl < 3 ? SS.upgradeCost(tr.type, tr.lvl) : 0;
    // Перерисовываем только когда меняется доступность, иначе клики теряются.
    const key = tr ? `${tr.type}${tr.lvl}${tr.spec}${cash >= upCost}${specs && cash >= SS.specCost(tr.type)}`
      : Object.values(TURRETS).map((d) => +(cash >= d.cost)).join('');
    if (key === menuKey) return;
    menuKey = key; armed = null;
    const btn = (id, icon, name, price, off) => `<button data-id="${id}" class="${off ? 'off' : ''}"><i>${icon}</i>${name}<br>${price}</button>`;
    let buttons;
    if (!tr) buttons = Object.entries(TURRETS).map(([id, d]) => btn(id, d.icon, d.name, '$' + d.cost, cash < d.cost)).join('');
    else {
      buttons = specs
        ? specs.map((sp) => btn('spec:' + sp.id, sp.icon, sp.name, '$' + SS.specCost(tr.type), cash < SS.specCost(tr.type))).join('')
        : tr.lvl < 3 ? btn('up', '⬆', 'Улучшить', '$' + upCost, cash < upCost) : btn('up', '★', 'Максимум', '', true);
      buttons += btn('sell', '💵', 'Продать', '+$' + Math.round(tr.spent * 0.6));
    }
    menuEl.innerHTML = `<div class="row">${buttons}</div><div class="info" id="m-info"></div>`;
    menuEl.classList.remove('hidden');
    const w = tr ? 320 : 500;
    menuEl.style.left = Math.max(8, Math.min(W - w - 8, pad.x - w / 2)) + 'px';
    menuEl.style.top = (pad.y > 270 ? pad.y - 225 : pad.y + 40) + 'px';

    const info = $('m-info');
    const showRange = (type, lvl, spec) => { battle.preview = { x: pad.x, y: pad.y, r: SS.turretStats(type, lvl, battle.s, spec).range }; };
    const specOf = (id) => SS.SPECS[tr.type].find((sp) => sp.id === id);
    const infoFor = (id) => {
      if (id && TURRETS[id]) return `<b>${TURRETS[id].name}</b> — ${TURRETS[id].note}<br>${statsHtml(id, 1, null)}`;
      if (id === 'up') return `<b>Ур. ${tr.lvl} → ${tr.lvl + 1}</b><br>${statsHtml(tr.type, tr.lvl + 1, tr.spec, tr)}`;
      if (id && id.startsWith('spec:')) {
        const sp = specOf(id.slice(5));
        return `<b>${sp.name}</b> — ${sp.desc}<br>${statsHtml(tr.type, tr.lvl, sp.id, { type: tr.type, lvl: tr.lvl, spec: null })}<br><i>Вторая ветка после выбора закроется.</i>`;
      }
      if (id === 'sell') return 'Продажа возвращает 60% вложенных денег.';
      if (!tr) return coarse ? 'Коснись турели: покажу силу. Второе касание строит.' : 'Наведи на турель: покажу её силу в цифрах.';
      const sp = tr.spec && specOf(tr.spec);
      return `<b>${TURRETS[tr.type].name}, ур. ${tr.lvl}${sp ? ' · ' + sp.name : ''}</b> — ${TURRETS[tr.type].note}<br>${statsHtml(tr.type, tr.lvl, tr.spec)}${specs ? '<br><i>Выбери специализацию: у каждой своя сила.</i>' : ''}`;
    };
    const reset = () => { if (padOpen !== pad) return; info.innerHTML = infoFor(null); if (tr) showRange(tr.type, tr.lvl, tr.spec); else battle.preview = null; };
    reset();
    menuEl.querySelectorAll('button').forEach((el) => {
      const id = el.dataset.id;
      const preview = () => {
        if (padOpen !== pad) return;
        info.innerHTML = infoFor(id);
        if (TURRETS[id]) showRange(id, 1, null);
        else if (id === 'up' && tr.lvl < 3) showRange(tr.type, tr.lvl + 1, tr.spec);
        else if (id.startsWith('spec:')) showRange(tr.type, tr.lvl, id.slice(5));
      };
      el.onmouseenter = preview;
      el.onmouseleave = reset;
      el.onclick = () => {
        SS.audio.init();
        if ((coarse && armed !== id) || el.classList.contains('off')) {
          armed = id;
          menuEl.querySelectorAll('button').forEach((o) => o.classList.toggle('armed', o === el));
          preview();
          return;
        }
        if (id === 'up') battle.upgrade(pad);
        else if (id === 'sell') battle.sell(pad);
        else if (id.startsWith('spec:')) battle.specialize(pad, id.slice(5));
        else if (battle.build(pad, id)) say('build');
        closeMenu();
      };
    });
  }

  // ---------- HUD ----------
  function hud() {
    const b = battle;
    $('h-cash').textContent = Math.floor(b.cash);
    $('h-hp').style.width = (b.hp / b.s.maxHp) * 100 + '%';
    $('h-hptext').textContent = `БУНКЕР ${Math.ceil(b.hp)} / ${b.s.maxHp}`;
    $('h-wave').textContent = `Волна ${b.wave} / ${b.level.waves}`;
    $('h-next').textContent = b.plan && !b.over && !b.queue.length ? 'Дальше: ' + b.plan.text : '';
    const more = b.wave < b.level.waves && !b.over;
    $('b-wave').classList.toggle('hidden', !more);
    if (more) $('b-wave').textContent = b.wave ? `▶ Волна через ${Math.ceil(b.waveTimer)}` : `▶ Начать! (${Math.ceil(b.waveTimer)})`;
    const air = $('b-air'), nuke = $('b-nuke');
    air.firstElementChild.style.height = (1 - Math.max(0, b.airCd) / b.s.airCd) * 100 + '%';
    air.classList.toggle('ready', b.airCd <= 0);
    air.classList.toggle('aim', b.aiming === 'air');
    nuke.firstElementChild.style.height = b.nuke * 100 + '%';
    const ready = b.nuke >= 1;
    if (ready && !nuke.classList.contains('ready')) say('ready');
    nuke.classList.toggle('ready', ready);
    nuke.classList.toggle('aim', b.aiming === 'nuke');
    const tk = $('b-tanks');
    tk.firstElementChild.style.height = (1 - Math.max(0, b.tankCd) / b.s.tankCd) * 100 + '%';
    tk.classList.toggle('ready', b.tankCd <= 0);
    tk.classList.toggle('aim', b.aiming === 'tanks');
    if (padOpen) drawMenu();
  }

  function aim(kind) {
    if (!battle || paused || battle.over) return;
    const ready = kind === 'air' ? battle.airCd <= 0 : kind === 'tanks' ? battle.tankCd <= 0 : battle.nuke >= 1;
    closeMenu();
    battle.aiming = ready && battle.aiming !== kind ? kind : null;
  }

  function result() {
    resultShown = true;
    closeMenu();
    const win = battle.over === 'win', i = battle.index;
    const medals = battle.medals();
    let stars = 0;
    if (win) {
      const k = battle.hp / battle.s.maxHp;
      stars = k > 0.75 ? 3 : k > 0.35 ? 2 : 1;
      save.stars[i] = Math.max(save.stars[i] || 0, stars);
      save.unlocked = Math.max(save.unlocked, Math.min(SS.LEVELS.length - 1, i + 1));
    }
    save.medals += medals;
    store();
    SS.audio.play(win ? 'win' : 'lose');
    const last = win && i === SS.LEVELS.length - 1;
    show(`<div class="panel">
      <h2 style="color:${win ? '#9cf07a' : '#ff5468'}">${last ? 'МАРШАЛ НЕПОБЕДИМ!' : win ? 'ПОБЕДА!' : 'БУНКЕР ПАЛ'}</h2>
      ${win ? `<p class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p>` : '<p>Возьми улучшения и попробуй ещё раз.</p>'}
      <p>Уничтожено врагов: <b>${battle.kills}</b></p><p>Орденов получено: <b>🎖 ${medals}</b></p>
      <button class="btn" id="r-tree">Улучшения</button><br>
      ${win && !last ? '<button class="btn" id="r-next">Следующий уровень</button><br>' : ''}
      <button class="btn alt small" id="r-again">Заново</button> <button class="btn alt small" id="r-map">Карта</button></div>`);
    on('r-tree', tree);
    on('r-again', () => start(i));
    on('r-map', map);
    if (win && !last) on('r-next', () => start(i + 1));
  }

  function pause(v) {
    if (!battle || battle.over) return;
    paused = v;
    if (!v) return hide();
    closeMenu();
    show(`<div class="panel"><h2>ПАУЗА</h2>
      <button class="btn" id="p-go">Продолжить</button><br>
      <button class="btn alt" id="p-again">Заново</button><br>
      <button class="btn alt" id="p-map">Выйти на карту</button></div>`);
    on('p-go', () => pause(false));
    on('p-again', () => start(battle.index));
    on('p-map', map);
  }

  // ---------- ввод ----------
  function point(ev) {
    const r = cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H, inside: true };
  }
  cv.addEventListener('pointermove', (e) => { if (battle) battle.pointer = point(e); });
  cv.addEventListener('pointerleave', (e) => { if (battle && e.pointerType !== 'touch') battle.pointer.inside = false; });
  cv.addEventListener('pointerdown', (e) => {
    SS.audio.init();
    if (!battle || paused || battle.over) return;
    const p = point(e);
    battle.pointer = p;
    if (e.button === 2) { battle.aiming = null; closeMenu(); return; }
    if (battle.aiming) {
      if (battle.aiming === 'tanks') {
        // Танки едут по ближайшей к касанию дороге; мимо дороги режим не сбрасывается.
        const np = SS.nearestPath(battle.level.paths, p.x, p.y);
        if (np.d < 120 && battle.sendTanks(np.path)) battle.aiming = null;
        return;
      }
      if (battle.aiming === 'air') battle.airstrike(p.x, p.y);
      else battle.launchNuke(p.x, p.y);
      battle.aiming = null;
      return;
    }
    const pad = battle.pads.find((q) => Math.hypot(q.x - p.x, q.y - 8 - p.y) < Math.min(56, Math.max(34, 28 / scaleK)));
    closeMenu();
    if (pad) { padOpen = pad; drawMenu(); }
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  const toggleSpeed = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('b-speed').textContent = '×' + speed; };
  const toggleMute = () => { SS.audio.toggle(); $('b-mute').classList.toggle('off', SS.audio.muted); };
  on('b-pause', () => pause(!paused));
  on('b-speed', toggleSpeed);
  on('b-mute', toggleMute);
  const canFull = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
  $('b-full').classList.toggle('hidden', !canFull);
  on('b-full', () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch {} });
  on('b-air', () => aim('air'));
  on('b-nuke', () => aim('nuke'));
  on('b-tanks', () => aim('tanks'));
  on('b-wave', () => { if (battle && !paused) battle.callWave(); });
  addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') aim('air');
    if (e.code === 'Digit2') aim('nuke');
    if (e.code === 'Digit3') aim('tanks');
    if (e.code === 'Space') { e.preventDefault(); if (battle && !paused) battle.callWave(); }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (battle && (battle.aiming || padOpen)) { battle.aiming = null; closeMenu(); } else pause(!paused);
    }
    if (e.code === 'KeyF') toggleSpeed();
    if (e.code === 'KeyM') toggleMute();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && battle && !paused) pause(true); });

  // Режим «8 бит»: картинка боя рисуется в половинном разрешении.
  let retro = true;
  try { retro = localStorage.getItem(SAVE_KEY + '.retro') !== '0'; } catch {}
  function setRetro(v) {
    retro = v;
    cv.width = v ? W / 2 : W;
    cv.height = v ? H / 2 : H;
    stage.classList.toggle('retro', v);
    $('b-retro').classList.toggle('off', !v);
    try { localStorage.setItem(SAVE_KEY + '.retro', v ? '1' : '0'); } catch {}
  }

  let prev = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    clock += dt;
    const k = cv.width / W;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.imageSmoothingEnabled = !retro;
    if (onSplash) {
      SS.art.splash(g, clock);
    } else if (battle) {
      if (!paused) {
        for (let i = 0; i < speed; i++) battle.update(dt);
        while (battle.events.length) {
          const ev = battle.events.shift();
          say(ev, ['nuke', 'boss', 'win', 'lose'].includes(ev));
          if (ev === 'newenemy') { save.seen = [...SS.seen]; store(); }
          if (ev === 'boss') SS.audio.play('boss');
          if (ev === 'win' || ev === 'lose') SS.audio.play(null);
        }
        if ((bubbleT -= dt) <= 0) $('bubble').classList.add('hidden');
        const bn = battle.banner, bel = $('banner');
        if (bn && bn.t > 0) {
          if (bel.dataset.k !== bn.title) {
            bel.dataset.k = bn.title;
            bel.innerHTML = `<b>${bn.title}</b> · ${bn.sub}<br>${bn.list}${bn.hint ? `<span class="hint">НОВЫЙ ВРАГ: ${bn.hint}</span>` : ''}`;
          }
          bel.style.opacity = Math.min(1, bn.t);
          bel.classList.remove('hidden');
        } else bel.classList.add('hidden');
        hud();
        if (battle.over && !resultShown && (overT += dt) > 2) result();
      }
      SS.art.render(g, battle, bg, decal);
      SS.art.portrait(face, battle.mood.name, clock, 160);
    } else if (demo) {
      SS.quiet = true;
      demo.update(dt);
      demo.events.length = 0;
      if (demo.over || demo.wave >= demo.level.waves) startDemo();
      if (demo.nuke >= 1 && demo.enemies.length > 12) demo.launchNuke(450, 340);
      SS.quiet = false;
      SS.art.render(g, demo, demoBg, demoDecal);
      // Парадный портрет в меню: периодически хохочет.
      if (heroCtx) SS.art.portrait(heroCtx, clock % 6 > 4.6 ? 'laugh' : 'idle', clock, 620);
    }
  }

  on('b-retro', () => setRetro(!retro));
  addEventListener('keydown', (e) => {
    if (onSplash && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); pressStart(); }
    else if (e.code === 'KeyV') setRetro(!retro);
  });
  SS.art.buildSprites();
  setRetro(retro);
  splash();
  requestAnimationFrame(frame);
  SS.debug = { get battle() { return battle; }, get save() { return save; }, start };
})();

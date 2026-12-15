// Вся графика рисуется кодом: войска, техника, бункер, маршал, взрывы.
(() => {
  const INK = '#1b1230';
  const { W, H, BASE, ENEMIES } = SS;
  const TAU = Math.PI * 2;

  function ell(g, x, y, rx, ry, fill, lw = 2.5, rot = 0) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
    g.fillStyle = fill;
    g.fill();
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  }
  function box(g, x, y, w, h, r, fill, lw = 2.5) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  }
  function poly(g, pts, fill, lw = 2.5) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  }
  function line(g, pts, color, lw) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.stroke();
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function star(g, x, y, r, fill) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
    }
    poly(g, pts, fill, 1.2);
  }

  // ---------- Маршал Бао ----------
  // Начало координат — центр груди. mood: idle | angry | laugh.
  function marshal(g, mood, t) {
    const bob = mood === 'laugh' ? Math.abs(Math.sin(t * 11)) * -6 : Math.sin(t * 2.4) * 1.5;
    const skin = mood === 'angry' ? '#f0907a' : '#f6c99a';
    g.save();
    g.translate(mood === 'angry' ? Math.sin(t * 45) * 2 : 0, bob);
    g.lineJoin = 'round'; g.lineCap = 'round';
    // Мундир-колобок с ремнём и орденами.
    ell(g, 0, 36, 48, 42, '#5e7a3a', 4);
    box(g, -44, 48, 88, 12, 4, '#5a3a22', 3);
    box(g, -9, 46, 18, 16, 3, '#ffd24a', 2.5);
    for (const s of [-1, 1]) {
      ell(g, s * 36, 10, 15, 8, '#ffd24a', 3, s * 0.35);
      for (let i = -1; i <= 1; i++) line(g, [[s * (36 + i * 6), 16], [s * (38 + i * 6), 23]], '#ffd24a', 2.5);
    }
    for (let i = 0; i < 9; i++) {
      const x = -30 + (i % 3) * 9, y = 16 + Math.floor(i / 3) * 10;
      box(g, x - 3, y - 5, 6, 5, 1, ['#d8342f', '#3a78d8', '#f4f0e0'][i % 3], 1);
      ell(g, x, y + 2, 3.2, 3.2, '#ffd24a', 1.2);
    }
    // Руки: в ярости и на радостях машет.
    const wave = mood === 'idle' ? 0 : Math.sin(t * 14) * 8;
    for (const s of [-1, 1]) {
      const hx = s * 52, hy = mood === 'idle' ? 46 : -2 + wave * s;
      line(g, [[s * 38, 20], [hx, hy]], INK, 19);
      line(g, [[s * 38, 20], [hx, hy]], '#5e7a3a', 13);
      ell(g, hx, hy, 9, 9, skin, 3);
    }
    // Голова со щеками.
    ell(g, -33, -20, 8, 10, skin, 3); ell(g, 33, -20, 8, 10, skin, 3);
    ell(g, 0, -20, 34, 30, skin, 4);
    ell(g, 0, 2, 25, 9, skin, 0);
    ell(g, -21, -9, 8, 6, 'rgba(235,100,90,.5)', 0); ell(g, 21, -9, 8, 6, 'rgba(235,100,90,.5)', 0);
    // Зеркальные очки.
    for (const s of [-1, 1]) {
      poly(g, [[s * 3, -28], [s * 27, -29], [s * 24, -15], [s * 8, -14]], '#2b3550', 3);
      line(g, [[s * 9, -25], [s * 15, -25]], '#bfe8ff', 3);
    }
    line(g, [[-4, -26], [4, -26]], INK, 3);
    if (mood === 'angry') {
      line(g, [[-26, -38], [-6, -31]], INK, 5); line(g, [[26, -38], [6, -31]], INK, 5);
    }
    ell(g, 0, -12, 5, 4, skin, 2);
    // Усики и рот.
    poly(g, [[0, -7], [-12, -5], [-16, -1], [-5, -3], [0, -4], [5, -3], [16, -1], [12, -5]], INK, 1);
    if (mood === 'idle') line(g, [[-6, 2], [0, 4], [7, 1]], INK, 3);
    else {
      ell(g, 0, 4, 10, mood === 'laugh' ? 7 + Math.abs(Math.sin(t * 11)) * 3 : 7, '#6b1f2d', 3);
      box(g, -6, -1, 12, 4, 1, '#fff', 1);
    }
    // Огромная фуражка.
    poly(g, [[-40, -50], [-47, -70], [-20, -82], [20, -82], [47, -70], [40, -50]], '#5e7a3a', 4);
    box(g, -35, -52, 70, 12, 3, '#c92f2f', 3);
    ell(g, 0, -39, 30, 6, '#20242f', 3);
    star(g, 0, -66, 11, '#ffd24a');
    g.restore();
  }

  // ---------- пехота ----------
  const UNIFORM = {
    soldier: ['#5b7fb8', '#49679c'], runner: ['#c9a05a', '#a8803f'], shield: ['#4c5168', '#383c50'],
    guard: ['#6b8a3f', '#56702f'],
    medic: ['#e8eef5', '#b9c3d0'], ghost: ['#2c2f45', '#1d1f30'], kamikaze: ['#9a4a2a', '#74321c'],
    commander: ['#8a3fb0', '#662a88'], juggernaut: ['#454957', '#2c2e3a'],
  };

  // Лицом вправо, начало координат — у ног.
  function trooper(g, type, frame, aim) {
    const [coat, dark] = UNIFORM[type];
    g.lineCap = 'round'; g.lineJoin = 'round';
    const swing = aim ? 0 : [5, 1, -5, -1][frame];
    const lift = aim ? 0 : [0, -1.5, 0, -1.5][frame];
    for (const [s, color] of [[-swing, dark], [swing, coat]]) {
      line(g, [[0, -8], [s, 0]], INK, 7);
      line(g, [[0, -8], [s, 0]], color, 3.5);
      ell(g, s + 2, 0, 3.6, 2.6, INK, 0);
    }
    g.translate(0, lift);
    box(g, -10, -18, 7, 10, 2.5, dark, 2);
    box(g, -6, -19, 13, 13, 4, coat);
    if (type === 'medic') { box(g, -2, -16, 7, 2.2, 0, '#d8342f', 0); box(g, 0.4, -18.4, 2.2, 7, 0, '#d8342f', 0); }
    if (type === 'kamikaze') for (let i = 0; i < 3; i++) box(g, -4 + i * 3.6, -17, 2.8, 9, 1, '#e8342f', 1.2);
    if (type === 'commander') { line(g, [[-9, -12], [-9, -44]], INK, 3); poly(g, [[-9, -44], [4, -40], [-9, -35]], '#ff3d4f', 1.5); }
    if (type === 'juggernaut') { box(g, -9, -20, 19, 7, 3, '#8b97ad'); box(g, -8, -9, 17, 5, 2, '#8b97ad'); }
    // голова
    ell(g, 1, -25, 8, 8, '#f2c394');
    ell(g, 5, -24, 1.7, 2.2, INK, 0);
    if (type === 'guard') {
      poly(g, [[-9, -27], [-7, -34], [8, -34], [11, -28]], '#c92f2f', 2);
      star(g, 2, -31, 3, '#ffd24a');
    } else if (type === 'runner') {
      poly(g, [[-8, -28], [-4, -34], [7, -33], [9, -27]], '#c92f2f', 2);
      line(g, [[-8, -28], [-15, -25 + swing * 0.5]], '#c92f2f', 3.5);
    } else {
      g.beginPath(); g.arc(1, -27, 10, Math.PI, 0); g.closePath();
      g.fillStyle = dark; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      box(g, 2, -28, 9, 4, 2, '#8ff0ff', 1.5);
    }
    if (type === 'shield') {
      box(g, 6, -24, 9, 23, 4, '#8b97ad');
      box(g, 8, -19, 5, 5, 1, '#3a4258', 1.5);
    } else {
      line(g, [[-2, -12], [17, -14]], INK, 5.5);
      line(g, [[-2, -12], [17, -14]], '#7b7f92', 2.5);
      ell(g, 6, -12, 2.6, 2.6, '#f2c394', 1.5);
    }
  }

  const sprites = {};
  function buildSprites() {
    for (const type of Object.keys(UNIFORM)) {
      sprites[type] = [0, 1, 2, 3, 4].map((f) => {
        const c = canvas(112, 112), g = c.getContext('2d');
        g.scale(2, 2);
        g.translate(28, 46);
        trooper(g, type, f % 4, f === 4);
        const w = canvas(112, 112), wg = w.getContext('2d');
        wg.drawImage(c, 0, 0);
        wg.globalCompositeOperation = 'source-atop';
        wg.fillStyle = 'rgba(255,255,255,.75)';
        wg.fillRect(0, 0, 112, 112);
        return { c, w };
      });
    }
  }

  function infantry(g, type, x, y, a, frame, aiming, hit, flash, k = 1) {
    const left = Math.cos(a) < 0;
    const sp = sprites[type][aiming ? 4 : frame & 3];
    ell(g, x, y + 8, 11 * k, 4 * k, 'rgba(0,0,0,.25)', 0);
    g.save();
    g.translate(x, y + 8);
    g.scale(k * (left ? -1 : 1), k);
    const recoil = flash > 0 ? -2.5 : 0;
    g.drawImage(hit > 0 ? sp.w : sp.c, -31 + recoil, -51, 62, 62);
    if (flash > 0) star(g, 23, -16, 8, '#fff3a8');
    g.restore();
  }

  // ---------- техника (вид сверху, нос вправо) ----------
  function treads(g, len, wid, phase) {
    for (const s of [-1, 1]) {
      const y = s * wid - 5;
      box(g, -len / 2, y, len, 11, 5, '#2f2b3c');
      for (let x = -len / 2 + 3 + (phase * 4 % 9); x < len / 2 - 3; x += 9) line(g, [[x, y + 1.5], [x, y + 9.5]], '#6b6478', 2.5);
    }
  }
  function wheels(g, xs, y, phase) {
    for (const x of xs) for (const s of [-1, 1]) {
      box(g, x - 6, s * y - 4, 12, 8, 3, '#25212f', 2);
      line(g, [[x - 4 + (phase * 5 % 8), s * y - 3], [x - 4 + (phase * 5 % 8), s * y + 3]], '#8b849c', 2);
    }
  }

  // body рисуется с поворотом a, башня — с поворотом aim.
  function vehicle(g, type, x, y, a, aim, phase, flash, color) {
    g.save();
    g.translate(x, y);
    const hull = color || { apc: '#4f6f9f', tank: '#4a6490', mega: '#3c4468', moto: '#c9443a', heli: '#4f6f9f', ally: '#6b8a3f' }[type];
    g.lineJoin = 'round';
    if (type === 'moto') {
      g.rotate(a);
      for (const wx of [-13, 13]) box(g, wx - 7, -3.5, 14, 7, 3, '#25212f', 2);
      box(g, -10, -5, 20, 10, 5, hull);
      line(g, [[9, -9], [9, 9]], INK, 3);
      ell(g, -3, 0, 7, 8, '#3a4258');
      ell(g, 1, 0, 6, 6, '#c9a05a');
      if (flash > 0) star(g, 22, 0, 8, '#fff3a8');
    } else if (type === 'apc') {
      g.rotate(a);
      wheels(g, [-15, 0, 15], 15, phase);
      poly(g, [[-24, -13], [14, -13], [26, -6], [26, 6], [14, 13], [-24, 13]], hull, 3);
      box(g, 10, -8, 8, 16, 3, '#8ff0ff', 2);
      box(g, -21, -9, 14, 18, 3, '#3d5a86', 2);
      g.rotate(aim - a);
      ell(g, 0, 0, 9, 9, '#3d5a86');
      box(g, 4, -2.5, 16, 5, 2, '#2f2b3c', 2);
      if (flash > 0) star(g, 25, 0, 10, '#fff3a8');
    } else {
      const k = type === 'mega' ? 2 : 1;
      g.scale(k, k);
      g.rotate(a);
      treads(g, 52, 17, phase);
      poly(g, [[-25, -13], [18, -13], [27, -5], [27, 5], [18, 13], [-25, 13]], hull, 3);
      box(g, -22, -8, 9, 16, 2, '#2f2b3c', 1.5);
      g.rotate(aim - a);
      const kick = flash > 0 ? -5 : 0;
      if (type === 'mega') for (const dy of [-6, 6]) box(g, 4 + kick, dy - 3, 32, 6, 2, '#6b6478', 2);
      else box(g, 6 + kick, -4, 30, 8, 2, '#6b6478', 2);
      ell(g, -2, 0, 13, 12, hull, 3);
      ell(g, -5, -3, 5, 5, '#2f2b3c', 2);
      star(g, 4, 3, 4.5, type === 'ally' ? '#ff4a3d' : '#f4f0e0');
      if (flash > 0) star(g, 42, 0, 13, '#fff3a8');
    }
    g.restore();
  }

  function heli(g, x, y, a, t, flash) {
    ell(g, x, y + 8, 22, 8, 'rgba(0,0,0,.22)', 0);
    const hy = y - 34 + Math.sin(t * 5 + x * 0.05) * 3;
    g.save();
    g.translate(x, hy);
    g.rotate(a);
    box(g, -34, -3, 24, 6, 3, '#3d5a86');
    ell(g, 0, 0, 19, 12, '#4f6f9f', 3);
    ell(g, 9, 0, 7, 8, '#8ff0ff', 2);
    for (const s of [-1, 1]) box(g, -6, s * 14 - 3, 16, 6, 3, '#2f2b3c', 2);
    line(g, [[-34, -9], [-34, 9]], INK, 3);
    g.restore();
    g.save();
    g.translate(x, hy - 6);
    ell(g, 0, 0, 34, 34, 'rgba(230,240,255,.13)', 0);
    g.rotate(t * 28);
    for (let i = 0; i < 2; i++) { g.rotate(Math.PI / 2); box(g, -34, -2, 68, 4, 2, '#2f2b3c', 0); }
    g.restore();
    if (flash > 0) star(g, x + Math.cos(a) * 24, hy + Math.sin(a) * 24, 9, '#fff3a8');
  }

  function drone(g, e, t) {
    const hy = e.y - 30 + Math.sin(t * 9 + e.off) * 2;
    ell(g, e.x, e.y + 6, 12, 5, 'rgba(0,0,0,.22)', 0);
    g.save(); g.translate(e.x, hy);
    for (const [dx, dy] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) {
      line(g, [[0, 0], [dx, dy]], INK, 4);
      ell(g, dx, dy, 8, 3.5, 'rgba(230,240,255,.8)', 1.5, t * 40 + dx);
    }
    ell(g, 0, 0, 8, 7, e.hit > 0 ? '#fff' : '#d8342f');
    ell(g, 0, 2, 3, 3, '#ffd24a', 1);
    g.restore();
  }

  function shieldgen(g, e, t) {
    ell(g, e.x, e.y + 10, 16, 6, 'rgba(0,0,0,.25)', 0);
    const hy = e.y - 8 + Math.sin(t * 4 + e.off) * 3;
    ell(g, e.x, hy, 15, 11, e.hit > 0 ? '#fff' : '#4a5268');
    ell(g, e.x, hy - 7, 10, 8, '#6fd8ff');
    ell(g, e.x - 3, hy - 10, 3, 2.5, 'rgba(255,255,255,.7)', 0);
    for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; ell(g, e.x + Math.cos(a) * 20, hy + Math.sin(a) * 8, 3, 3, '#bff4ff', 1.5); }
  }

  function enemy(g, e, t) {
    const d = e.d;
    if (d.aura) {
      g.globalAlpha = 0.16;
      ell(g, e.x, e.y + 6, d.aura, d.aura * 0.7, d.heal ? '#6bff8a' : d.shieldAura ? '#6fd8ff' : '#ff6a5a', 0);
      g.globalAlpha = 1;
    }
    if (e.type === 'drone') drone(g, e, t);
    else if (d.flying) heli(g, e.x, e.y, e.a, t, e.flash);
    else if (e.type === 'shieldgen') shieldgen(g, e, t);
    else if (e.type === 'matryoshka') {
      ell(g, e.x, e.y + 12, 44, 20, 'rgba(0,0,0,.25)', 0);
      g.save(); g.translate(e.x, e.y); g.scale(1.7, 1.7);
      vehicle(g, 'apc', 0, 0, e.a, e.aim, e.firing ? 0 : e.phase, e.flash, '#c23a3a');
      g.restore();
      ell(g, e.x, e.y - 14, 14, 14, '#e8b23a'); ell(g, e.x, e.y - 12, 10, 11, '#f6c99a');
      ell(g, e.x - 3.5, e.y - 13, 1.8, 1.8, INK, 0); ell(g, e.x + 3.5, e.y - 13, 1.8, 1.8, INK, 0); ell(g, e.x, e.y - 8, 3, 1.8, '#c92f2f', 0);
      if (e.hit > 0) ell(g, e.x, e.y, 36, 26, 'rgba(255,255,255,.4)', 0);
    } else if (d.vehicle) {
      ell(g, e.x, e.y + 8, e.r * 1.25, e.r * 0.7, 'rgba(0,0,0,.22)', 0);
      vehicle(g, e.type, e.x, e.y, e.a, e.aim, e.firing ? 0 : e.phase, e.flash);
      if (e.hit > 0) ell(g, e.x, e.y, e.r * 0.8, e.r * 0.6, 'rgba(255,255,255,.4)', 0);
    } else {
      if (d.stealth) g.globalAlpha = e.hit > 0 ? 1 : 0.38;
      infantry(g, e.type, e.x, e.y, e.a, e.phase | 0, e.firing && d.range, e.hit, e.flash, d.scale || 1);
      g.globalAlpha = 1;
    }
    if (e.shield > 0) {
      g.strokeStyle = 'rgba(120,220,255,.85)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(e.x, e.y - e.r * 0.3, e.r + 6, e.r + 9, 0, 0, TAU); g.stroke();
    }
    if (e.hp < e.max && (e.d.vehicle || e.d.armor || e.d.heal)) {
      const w = Math.max(22, e.r * 2), y = e.y - e.r - (e.d.flying ? 52 : e.d.boss ? 42 : 16);
      box(g, e.x - w / 2, y, w, 6, 2, INK, 0);
      box(g, e.x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, e.hp / e.max), 4, 1, e.d.boss ? '#ffd24a' : '#ff5468', 0);
    }
  }

  // ---------- турели ----------
  function turret(g, tr, t) {
    const { x, y, a, type, lvl } = tr;
    g.save();
    g.translate(x, y);
    const pop = Math.max(0, 1 - (t - tr.born) * 4);
    if (pop) g.scale(1 + pop * 0.35, 1 - pop * 0.3);
    ell(g, 0, 8, 27, 13, 'rgba(0,0,0,.25)', 0);
    ell(g, 0, 3, 24, 13, '#6b7488', 3);
    box(g, -11, -16, 22, 20, 5, '#8b97ad');
    for (let i = 0; i < lvl; i++) star(g, -9 + i * 9, 10, 4.5, '#ffd24a');
    if (tr.spec) star(g, 18, 10, 4.5, '#8ff0ff');
    g.translate(0, -16);
    const kick = tr.flash > 0 ? -5 : 0;
    const s = 1 + (lvl - 1) * 0.12;
    g.scale(s, s);
    if (type === 'tesla') {
      for (let i = 0; i < 3; i++) ell(g, 0, -i * 9, 13 - i * 2.5, 6, '#d88a3a');
      ell(g, 0, -30, 9 + Math.sin(t * 12) * 0.8, 9, '#8ff0ff');
      ell(g, -3, -33, 3, 3, '#fff', 0);
    } else {
      g.rotate(a);
      if (type === 'mg') {
        const spin = tr.flash > 0 ? (t * 40 % 2) * 2 : 0;
        for (const dy of [-7 + spin, 2 + spin]) box(g, 6 + kick, dy, 28, 4.5, 2, '#3a4258', 2);
        box(g, -13, -11, 25, 22, 8, '#6b8a3f', 3);
        star(g, -2, 0, 6, '#ff4a3d');
      } else if (type === 'rocket') {
        box(g, -16 + kick, -16, 36, 32, 6, '#c9443a', 3);
        for (const dy of [-8, 8]) { ell(g, 20 + kick, dy, 5.5, 5.5, '#f4f0e0', 2); ell(g, 21 + kick, dy, 2, 2, '#ff4a3d', 0); }
        star(g, -3 + kick, 0, 6, '#ffd24a');
      } else if (type === 'flame') {
        box(g, -20, -10, 16, 20, 8, '#c92f2f', 3);
        box(g, 2 + kick, -4.5, 28, 9, 3, '#6d5a4a');
        ell(g, 30 + kick, 0, 3.5, 3.5, '#ffa21f', 1.5);
        box(g, -8, -11, 20, 22, 7, '#e8942c', 3);
      } else {
        box(g, 4 + kick * 2, -7, 38, 14, 4, '#4a5268', 3);
        box(g, 36 + kick * 2, -9, 8, 18, 3, '#2f2b3c');
        box(g, -16, -15, 30, 30, 9, '#6b8a3f', 3);
        star(g, -2, 0, 7, '#ff4a3d');
      }
      if (tr.flash > 0.03 && type !== 'flame') star(g, type === 'cannon' ? 56 : 40, 0, type === 'cannon' ? 20 : 12, '#fff3a8');
    }
    g.restore();
  }

  // ---------- бункер ----------
  function bunker(g, b) {
    const { x, y } = BASE, t = b.t, ratio = b.hp / b.s.maxHp;
    g.save();
    g.translate(x, y);
    if (b.baseHit > 0) g.translate(Math.sin(t * 90) * 3, 0);
    ell(g, 0, 38, 92, 36, 'rgba(0,0,0,.28)', 0);
    poly(g, [[-70, 40], [-56, -18], [56, -18], [70, 40]], '#8f8a78', 4);
    for (let i = -2; i <= 2; i++) box(g, i * 24 - 8, -6, 16, 6, 3, '#2f2b3c', 2);
    box(g, -18, 10, 36, 32, 5, '#5a3a22', 3);
    star(g, 0, 24, 9, '#ffd24a');
    box(g, -62, -26, 124, 12, 4, '#a9a38e', 3);
    // радар
    g.save();
    g.translate(-44, -40);
    line(g, [[0, 14], [0, 0]], INK, 4);
    ell(g, 0, -2, 14 * Math.abs(Math.cos(t * 1.6)) + 3, 11, '#c8d0dc', 2.5);
    g.restore();
    // флаг
    line(g, [[48, -24], [48, -82]], INK, 4);
    const w = Math.sin(t * 6) * 4;
    poly(g, [[48, -82], [64, -79 + w], [80, -82 - w], [80, -60 - w], [64, -57 + w], [48, -60]], '#c92f2f');
    star(g, 62, -70 + w * 0.6, 7, '#ffd24a');
    // маршал на балконе
    g.save();
    g.translate(0, -45);
    g.scale(0.52, 0.52);
    marshal(g, b.mood.name, t);
    g.restore();
    // мешки с песком
    for (let i = -3; i <= 3; i++) ell(g, i * 23, 44 - Math.abs(i) * 2, 14, 8, '#c4ad78', 2.5);
    for (let i = -2; i <= 2; i++) ell(g, i * 23 + 2, 33 - Math.abs(i), 12, 6.5, '#d4bd88', 2.5);
    g.restore();
    if (ratio < 0.6 && Math.random() < 0.3) b.smoke(x - 40 + Math.random() * 80, y - 20, 8);
  }

  // ---------- фон ----------
  function background(level) {
    const c = canvas(W, H), g = c.getContext('2d');
    let seed = level.name.length * 977 + level.waves * 31;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = level.ground;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 300; i++) ell(g, rnd() * W, rnd() * H, 10 + rnd() * 60, 6 + rnd() * 24, rnd() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)', 0);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, color] of [[86, INK], [78, level.road]]) for (const p of level.paths) line(g, p, color, w);
    g.setLineDash([18, 18]);
    for (const p of level.paths) line(g, p, 'rgba(255,215,90,.75)', 4);
    g.setLineDash([]);
    ell(g, BASE.x, BASE.y + 14, 140, 112, '#9d988a', 4);
    ell(g, BASE.x, BASE.y + 14, 118, 92, 'rgba(255,255,255,.08)', 0);
    const things = [];
    for (let i = 0; i < 150; i++) {
      const x = rnd() * W, y = rnd() * H, s = 0.65 + rnd() * 0.75, rock = rnd() < 0.25;
      if (SS.roadDist(level.paths, x, y) < 78 || Math.hypot(x - BASE.x, y - BASE.y) < 185) continue;
      things.push({ x, y, s, rock });
    }
    things.sort((a, b) => a.y - b.y);
    for (const { x, y, s, rock } of things) {
      g.save(); g.translate(x, y); g.scale(s, s);
      ell(g, 4, 3, 22, 8, 'rgba(0,0,0,.22)', 0);
      if (rock) {
        poly(g, [[-18, 2], [-12, -13], [3, -17], [17, -8], [19, 3]], '#8a7f8c', 3);
        line(g, [[-7, -10], [3, -13]], 'rgba(255,255,255,.45)', 3);
      } else if (level.deco === 'cactus') {
        for (const [bx, by, h] of [[-13, -20, 14], [8, -28, 14]]) box(g, bx, by, 7, h, 3.5, '#3f8f4a');
        box(g, -5, -38, 11, 40, 5.5, '#4ca857', 3);
      } else if (level.deco === 'palm') {
        line(g, [[0, 2], [3, -18], [0, -34]], INK, 9); line(g, [[0, 2], [3, -18], [0, -34]], '#8a5a32', 5);
        for (let k = 0; k < 6; k++) ell(g, Math.cos(k * 1.05) * 15, -36 + Math.sin(k * 1.05) * 9, 17, 6, k % 2 ? '#2f8a3f' : '#3da84c', 2.5, k * 1.05 * 0.6);
      } else if (level.deco === 'pine') {
        box(g, -3, -8, 6, 11, 1, '#6b4a2f');
        for (let k = 0; k < 3; k++) poly(g, [[-19 + k * 3, -8 - k * 13], [0, -32 - k * 13], [19 - k * 3, -8 - k * 13]], '#2f6b58', 3);
        poly(g, [[-6, -50], [0, -58], [6, -50]], '#fff', 1.5);
      } else if (level.deco === 'derrick') {
        line(g, [[-16, 2], [-4, -48], [4, -48], [16, 2]], INK, 5);
        line(g, [[-12, -12], [9, -28], [-7, -38]], INK, 3);
        box(g, 14, -14, 18, 18, 7, '#c9443a', 3);
      } else {
        const h = 40 + ((x * 7) % 34);
        box(g, -20, -h, 40, h + 2, 3, '#62657f', 3);
        for (let wy = -h + 7; wy < -8; wy += 12) for (const wx of [-13, 3]) box(g, wx, wy, 9, 6, 1, (wx + wy) % 5 ? '#ffd96a' : '#2b2a3d', 1.5);
      }
      g.restore();
    }
    return c;
  }

  function paintDecals(dg, list) {
    for (const d of list) {
      if (d.kind === 'nuke') {
        const r = dg.createRadialGradient(d.x, d.y, 20, d.x, d.y, d.r);
        r.addColorStop(0, 'rgba(25,15,30,.85)'); r.addColorStop(0.6, 'rgba(60,40,30,.55)'); r.addColorStop(1, 'rgba(60,40,30,0)');
        dg.fillStyle = r;
        dg.fillRect(d.x - d.r, d.y - d.r, d.r * 2, d.r * 2);
      } else {
        ell(dg, d.x, d.y, d.r, d.r * 0.6, 'rgba(40,25,30,.22)', 0);
        ell(dg, d.x, d.y, d.r * 0.5, d.r * 0.3, 'rgba(25,15,30,.25)', 0);
      }
    }
    list.length = 0;
  }

  function jagged(g, x1, y1, x2, y2) {
    const pts = [[x1, y1]];
    for (let i = 1; i < 6; i++) pts.push([x1 + (x2 - x1) * i / 6 + (Math.random() - 0.5) * 22, y1 + (y2 - y1) * i / 6 + (Math.random() - 0.5) * 22]);
    pts.push([x2, y2]);
    line(g, pts, 'rgba(58,168,255,.8)', 8);
    line(g, pts, '#eafcff', 3);
  }

  function bombShape(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    poly(g, [[-11, -22], [11, -22], [5, -10], [-5, -10]], '#c92f2f');
    ell(g, 0, 0, 10, 17, '#4a5268', 3);
    ell(g, -3, -5, 2.5, 6, 'rgba(255,255,255,.4)', 0);
    g.restore();
  }

  function effect(g, f) {
    const k = Math.min(1, f.t / f.dur);
    if (f.kind === 'tracer') {
      line(g, [[f.x, f.y], [f.x2, f.y2]], 'rgba(255,225,110,.9)', 3);
      ell(g, f.x2, f.y2, 4, 4, '#fff', 0);
    } else if (f.kind === 'zap') {
      jagged(g, f.x, f.y, f.x2, f.y2);
    } else if (f.kind === 'boom') {
      g.globalAlpha = 1 - k * k;
      for (let i = 0; i < 7; i++) {
        const a = f.seed + i * 0.9, d = f.r * (0.2 + k * 0.6);
        ell(g, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.65 - k * 20, f.r * 0.27, f.r * 0.25, '#53405a', 2.5);
      }
      const s = f.r * (0.4 + k * 0.55) * (1 - k * 0.65);
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const a = f.seed + i * Math.PI / 8, rr = i % 2 ? s * 0.65 : s * 1.15;
        pts.push([f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.85]);
      }
      poly(g, pts, '#ff7a1f', 3);
      ell(g, f.x, f.y, s * 0.6, s * 0.55, '#ffe066', 0);
      ell(g, f.x, f.y, s * 0.25 * (1 - k), s * 0.25 * (1 - k), '#fff', 0);
      if (k < 0.5) {
        g.strokeStyle = `rgba(255,255,255,${0.7 - k * 1.4})`; g.lineWidth = 4;
        g.beginPath(); g.ellipse(f.x, f.y, f.r * k * 2.6, f.r * k * 1.7, 0, 0, TAU); g.stroke();
      }
      g.globalAlpha = 1;
    } else if (f.kind === 'plane') {
      const x = f.x + f.t * 850, y = f.y - 170;
      ell(g, x, f.y + 20, 60, 14, 'rgba(0,0,0,.22)', 0);
      poly(g, [[x - 10, y], [x - 40, y - 62], [x - 18, y - 62], [x + 26, y]], '#56702f', 3);
      poly(g, [[x - 62, y - 8], [x + 46, y - 12], [x + 70, y], [x + 46, y + 12], [x - 62, y + 6]], '#6b8a3f', 3);
      poly(g, [[x - 14, y + 4], [x - 44, y + 56], [x - 22, y + 56], [x + 22, y + 4]], '#6b8a3f', 3);
      poly(g, [[x - 58, y - 4], [x - 76, y - 34], [x - 58, y - 34], [x - 40, y - 4]], '#c92f2f', 3);
      star(g, x, y, 10, '#ffd24a');
      ell(g, x + 46, y - 3, 9, 5, '#8ff0ff', 2);
    } else if (f.kind === 'nukefall') {
      // Мигающая метка и падающая бомба.
      const blink = Math.floor(f.t * 8) % 2;
      for (const r of [190, 130, 70]) {
        g.strokeStyle = blink ? '#ff2a3d' : '#ffd24a'; g.lineWidth = 4;
        g.setLineDash([14, 10]);
        g.beginPath(); g.ellipse(f.x, f.y, r * (1.15 - k * 0.15), r * 0.7 * (1.15 - k * 0.15), 0, 0, TAU); g.stroke();
      }
      g.setLineDash([]);
      const y = f.y - 640 * (1 - k * k);
      line(g, [[f.x, y - 60], [f.x, y - 180]], 'rgba(255,200,120,.5)', 14);
      bombShape(g, f.x, y - 30, 2.6);
      g.font = 'bold 46px "Trebuchet MS"'; g.textAlign = 'center';
      g.lineWidth = 8; g.strokeStyle = INK;
      const txt = String(Math.max(1, Math.ceil(f.dur - f.t)));
      g.strokeText(txt, f.x, f.y + 14); g.fillStyle = '#fff'; g.fillText(txt, f.x, f.y + 14);
    } else if (f.kind === 'shock') {
      const r = f.t * 1100;
      g.strokeStyle = `rgba(255,240,200,${1 - k})`; g.lineWidth = 46 * (1 - k) + 4;
      g.beginPath(); g.ellipse(f.x, f.y, r, r * 0.72, 0, 0, TAU); g.stroke();
    } else if (f.kind === 'mushroom') {
      const grow = Math.min(1, f.t / 0.9), rise = grow * 190 + f.t * 16;
      g.globalAlpha = Math.min(1, (f.dur - f.t) / 1.5);
      const puff = (x, y, r, color) => ell(g, x, y, r, r * 0.85, color, 3.5);
      // ножка
      for (let i = 0; i < 8; i++) {
        const y = f.y - rise * i / 8;
        puff(f.x + Math.sin(f.t * 5 + i) * 6, y, (34 - i * 2) * grow + (i === 0 ? 30 * grow : 0), i % 2 ? '#7a4a48' : '#8d5a4a');
      }
      // шляпка
      const cy = Math.max(f.y - rise, 190), R = 150 * grow + f.t * 8;
      for (let i = 0; i < 11; i++) {
        const a = f.seed + i * TAU / 11 + f.t * 0.3;
        puff(f.x + Math.cos(a) * R * 0.72, cy + Math.sin(a) * R * 0.26, R * 0.34, i % 2 ? '#6b3f4a' : '#80504a');
      }
      puff(f.x, cy - R * 0.2, R * 0.62, '#b0603a');
      puff(f.x, cy - R * 0.25, R * 0.4 * Math.max(0.3, 1 - f.t * 0.25), '#ff9a2a');
      puff(f.x - 10, cy - R * 0.32, R * 0.2 * Math.max(0, 1 - f.t * 0.4), '#ffe890');
      g.globalAlpha = 1;
    }
  }

  function shot(g, p, t) {
    if (p.kind === 'rocket') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      ell(g, -12, 0, 9 + Math.random() * 4, 4, '#ffb02e', 0);
      box(g, -8, -4.5, 18, 9, 4, '#f4f0e0', 2);
      box(g, 6, -4.5, 6, 9, 3, '#c92f2f', 2);
      g.restore();
      return;
    }
    if (p.delay > 0) return;
    const k = Math.min(1, p.t / p.dur);
    if (p.kind === 'drop') {
      ell(g, p.x, p.y, 16 * k, 8 * k, 'rgba(0,0,0,.3)', 0);
      bombShape(g, p.x, p.y - 170 * (1 - k * k), 1.1);
      return;
    }
    const arc = p.kind === 'mortar' ? 130 : p.kind === 'shell' ? 90 : 30;
    const x = p.sx + (p.x - p.sx) * k, y = p.sy + (p.y - p.sy) * k - Math.sin(k * Math.PI) * arc;
    ell(g, x, y, 6, 6, '#2f2b3c', 2);
    ell(g, x - 2, y - 2, 2, 2, '#ffb02e', 0);
  }

  // Предупреждение о следующей волне: красная стрелка у входа каждой дороги и список врагов.
  function warnings(g, b) {
    if (!b.plan || b.over || b.queue.length || b.wave >= b.level.waves) return;
    const urgent = b.waveTimer < 5;
    const pulse = 0.65 + 0.35 * Math.sin(b.t * (urgent ? 13 : 5));
    g.lineJoin = 'round';
    for (const [path, types] of b.plan.summary) {
      const p = path[0], q = path[1];
      const x = Math.max(46, Math.min(W - 46, p[0])), y = Math.max(110, Math.min(H - 46, p[1]));
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      g.save();
      g.globalAlpha = pulse;
      g.translate(x + Math.cos(ang) * 6 * pulse, y + Math.sin(ang) * 6 * pulse);
      g.rotate(ang);
      poly(g, [[24, 0], [-12, -20], [-12, 20]], urgent ? '#ff2a2a' : '#ff6a3d', 4);
      box(g, -34, -7, 24, 14, 3, urgent ? '#ff2a2a' : '#ff6a3d', 3);
      g.restore();
      // Список врагов этой дороги рядом со стрелкой, подальше от края.
      const list = Object.entries(types).sort((a, c) => ENEMIES[c[0]].threat - ENEMIES[a[0]].threat);
      const text = list.map(([t, n]) => ENEMIES[t].icon + '×' + n);
      const px = x < W / 2 ? x + 44 : x - 44 - 128, py = Math.min(y - 18, H - 30 - text.length * 24);
      g.globalAlpha = 0.92;
      box(g, px, py, 128, 12 + text.length * 24, 9, 'rgba(30,10,20,.88)', 3);
      g.globalAlpha = 1;
      g.font = 'bold 18px "Trebuchet MS"'; g.textAlign = 'left'; g.fillStyle = '#fff';
      text.forEach((s, i) => g.fillText(s, px + 10, py + 25 + i * 24));
    }
    g.textAlign = 'center';
  }

  function render(g, b, bg, decal) {
    paintDecals(decal.getContext('2d'), b.decals);
    const t = b.t;
    g.save();
    if (b.shake > 0) {
      const amp = Math.min(34, b.shake * 16);
      g.translate(W / 2, H / 2);
      g.rotate((Math.random() - 0.5) * Math.min(0.03, b.shake * 0.012));
      g.scale(1 + Math.min(0.05, b.shake * 0.02), 1 + Math.min(0.05, b.shake * 0.02));
      g.translate(-W / 2 + (Math.random() - 0.5) * amp, -H / 2 + (Math.random() - 0.5) * amp);
    }
    g.drawImage(bg, 0, 0);
    g.drawImage(decal, 0, 0);

    for (const pad of b.pads) {
      if (pad.turret) continue;
      const can = b.cash >= SS.TURRETS.mg.cost;
      ell(g, pad.x, pad.y + 4, 27, 17, '#8f897c', 3);
      ell(g, pad.x, pad.y + 2, 19, 11, 'rgba(255,255,255,.18)', 0);
      const s = can ? 1 + Math.sin(t * 4 + pad.x) * 0.15 : 0.8;
      line(g, [[pad.x - 7 * s, pad.y + 2], [pad.x + 7 * s, pad.y + 2]], can ? '#ffe066' : '#5a5470', 4);
      line(g, [[pad.x, pad.y + 2 - 7 * s], [pad.x, pad.y + 2 + 7 * s]], can ? '#ffe066' : '#5a5470', 4);
    }

    // Лежащие тела — под ногами у всех.
    const drawBody = (d) => {
      g.save();
      g.globalAlpha = Math.min(1, d.t * 1.5);
      if (d.z > 0) ell(g, d.x, d.y + 8, 9, 3, 'rgba(0,0,0,.2)', 0);
      g.translate(d.x, d.y - d.z - 6);
      g.rotate(d.rot);
      g.drawImage(sprites[d.type][4].c, -31, -37, 62, 62);
      g.restore();
    };
    for (const d of b.bodies) if (d.landed) drawBody(d);
    for (const w of b.wrecks) {
      g.globalAlpha = Math.min(1, w.t);
      vehicle(g, { heli: 'apc', drone: 'moto', shieldgen: 'moto', matryoshka: 'apc' }[w.type] || w.type, w.x, w.y - w.fall, w.a + (w.fall ? w.fall * 0.3 : 0), w.a + 0.7, 0, 0, '#3a3442');
      g.globalAlpha = 1;
    }

    // Всё стоящее сортируется по y.
    const items = b.enemies.filter((e) => !e.d.flying).map((e) => [e.y, () => enemy(g, e, t)]);
    for (const pad of b.pads) if (pad.turret) items.push([pad.y, () => turret(g, pad.turret, t)]);
    for (const a of b.allies) items.push([a.y, () => infantry(g, 'guard', a.x, a.y, a.aim, 0, true, 0, a.flash)]);
    if (b.tank) items.push([b.tank.y, () => vehicle(g, 'ally', b.tank.x, b.tank.y, Math.PI, b.tank.aim, 0, b.tank.flash)]);
    for (const r of b.rams) {
      if (r.delay > 0) continue;
      items.push([r.y, () => {
        ell(g, r.x, r.y + 11, 34, 15, 'rgba(0,0,0,.25)', 0);
        g.save(); g.translate(r.x, r.y); g.scale(1.15, 1.15);
        vehicle(g, 'ally', 0, 0, r.a, r.aim, r.phase, r.flash);
        g.restore();
        if (r.hp < r.max) {
          box(g, r.x - 20, r.y - 34, 40, 6, 2, INK, 0);
          box(g, r.x - 19, r.y - 33, 38 * Math.max(0, r.hp / r.max), 4, 1, '#8dff7a', 0);
        }
      }]);
    }
    items.push([BASE.y, () => bunker(g, b)]);
    items.sort((a, c) => a[0] - c[0]);
    for (const [, draw] of items) draw();

    if (b.level.night) {
      const n = g.createRadialGradient(BASE.x - 200, BASE.y, 200, BASE.x - 200, BASE.y, 900);
      n.addColorStop(0, 'rgba(12,8,44,.08)');
      n.addColorStop(1, 'rgba(12,8,44,.55)');
      g.fillStyle = n;
      g.fillRect(-40, -40, W + 80, H + 80);
    }

    for (const e of b.enemies) if (e.d.flying) enemy(g, e, t);
    for (const d of b.bodies) if (!d.landed) drawBody(d);
    for (const p of b.shots) shot(g, p, t);
    for (const p of b.parts) {
      g.globalAlpha = Math.max(0, Math.min(1, p.kind === 'smoke' ? p.t / p.max : p.t * 4));
      if (p.kind === 'debris' || p.kind === 'casing') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        box(g, -p.size, -p.size / 2, p.size * 2, p.size, 1, p.color, p.kind === 'debris' ? 1.5 : 0);
        g.restore();
      } else ell(g, p.x, p.y, p.size, p.size, p.color, 0);
    }
    g.globalAlpha = 1;
    for (const f of b.fx) effect(g, f);

    warnings(g, b);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const x of b.texts) {
      g.font = x.big ? 'bold 26px "Trebuchet MS"' : 'bold 17px "Trebuchet MS"';
      g.lineWidth = 4; g.strokeStyle = INK;
      g.strokeText(x.txt, x.x, x.y);
      g.fillStyle = x.color;
      g.fillText(x.txt, x.x, x.y);
    }

    if (b.preview) {
      const { x, y, r } = b.preview;
      ell(g, x, y, r, r, 'rgba(255,255,255,.12)', 0);
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.setLineDash([10, 8]);
      g.beginPath(); g.arc(x, y, r, t, t + TAU); g.stroke();
      g.setLineDash([]);
    }
    g.restore();

    if (b.flash > 0) {
      g.fillStyle = `rgba(255,248,225,${Math.min(1, b.flash * 1.15)})`;
      g.fillRect(0, 0, W, H);
    }

    // Прицел.
    if (b.pointer.inside && !b.over) {
      const { x, y } = b.pointer;
      const aim = b.aiming;
      const r = aim === 'nuke' ? 190 : aim === 'air' ? 0 : aim === 'tanks' ? 26 : b.s.radius;
      if (aim === 'tanks') {
        // Подсвечиваем дорогу, по которой поедут танки.
        const np = SS.nearestPath(b.level.paths, x, y);
        if (np.d < 120) {
          g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
          line(g, np.path, 'rgba(255,70,70,.3)', 92);
          g.setLineDash([22, 16]); g.lineDashOffset = b.t * 70;
          line(g, np.path, 'rgba(255,255,255,.9)', 5);
          g.restore();
        }
      }
      const color = aim ? '#ff3d4f' : '#ffffff';
      g.strokeStyle = color; g.lineWidth = aim ? 4 : 2;
      g.setLineDash([9, 7]);
      g.beginPath();
      if (aim === 'air') g.roundRect(x - 280, y - 70, 560, 140, 40);
      else g.arc(x, y, r, t, t + TAU);
      g.stroke();
      g.setLineDash([]);
      line(g, [[x - 9, y], [x + 9, y]], color, 3);
      line(g, [[x, y - 9], [x, y + 9]], color, 3);
      if (!aim) {
        g.strokeStyle = '#ffd24a'; g.lineWidth = 4;
        g.beginPath();
        g.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - Math.max(0, b.cd) / b.s.cooldown));
        g.stroke();
      }
    }
  }

  function portrait(g, mood, t, size) {
    g.clearRect(0, 0, size, size);
    g.save();
    g.translate(size / 2, size * 0.58);
    g.scale(size / 150, size / 150);
    marshal(g, mood, t);
    g.restore();
  }

  // Заставка рисуется в 320×180 и растягивается без сглаживания — честные крупные пиксели.
  const lo = canvas(320, 180);
  function splash(out, t) {
    const g = lo.getContext('2d');
    g.save();
    g.scale(0.25, 0.25);
    const sky = g.createLinearGradient(0, 0, 0, 720);
    sky.addColorStop(0, '#1a0b2e'); sky.addColorStop(0.55, '#a82a3a'); sky.addColorStop(0.75, '#ff9a2a');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 40; i++) box(g, (i * 331) % 1280, (i * 97) % 300, 6, 6, 0, Math.sin(t * 3 + i) > 0 ? '#fff' : '#8a7aa8', 0);
    // лучи из-за маршала
    for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14 + t * 0.25;
      poly(g, [[640, 420], [640 + Math.cos(a) * 900, 420 + Math.sin(a) * 900], [640 + Math.cos(a + 0.2) * 900, 420 + Math.sin(a + 0.2) * 900]], 'rgba(255,210,74,.16)', 0);
    }
    // грибы взрывов на горизонте
    for (const [x, phase] of [[180, 0], [1100, 1.3]]) {
      const k = ((t + phase) % 2.6) / 2.6;
      g.globalAlpha = 1 - k;
      box(g, x - 22, 540 - k * 150, 44, k * 150 + 10, 12, '#7a3a40', 6);
      ell(g, x, 540 - k * 170, 50 + k * 70, 36 + k * 40, '#c8503a', 6);
      ell(g, x, 535 - k * 170, 26 + k * 30, 18 + k * 18, '#ffe066', 0);
      g.globalAlpha = 1;
    }
    g.save(); g.translate(640, 420); g.scale(2.6, 2.6); marshal(g, t % 4 > 2.8 ? 'laugh' : 'idle', t); g.restore();
    box(g, -10, 560, 1300, 170, 0, '#2a1830', 6);
    for (let i = 0; i < 9; i++) {
      const x = ((t * 130 + i * 150) % 1500) - 110;
      g.save(); g.translate(x, 610); g.scale(2, 2); infantry(g, 'guard', 0, 0, 0, (t * 9 + i) | 0, false, 0, 0); g.restore();
    }
    g.save(); g.translate(1400 - (t * 90) % 1600, 668); g.scale(1.7, 1.7); vehicle(g, 'ally', 0, 0, Math.PI, Math.PI, t * 8, t % 1.4 < 0.12 ? 1 : 0); g.restore();
    g.restore();
    out.imageSmoothingEnabled = false;
    out.drawImage(lo, 0, 0, 1280, 720);
    out.imageSmoothingEnabled = true;
  }

  SS.art = { buildSprites, background, render, canvas, portrait, splash };
})();

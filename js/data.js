// Все числа баланса: враги, уровни, турели, дерево наград.
const SS = (globalThis.SS = globalThis.SS || {});

SS.W = 1280;
SS.H = 720;
SS.BASE = { x: 1090, y: 380, r: 62 };

// threat — сколько «очков волны» стоит враг. range — с какой дистанции стреляет по бункеру.
SS.ENEMIES = {
  soldier: { threat: 1,  hp: 14,   speed: 36, dmg: 1,  cash: 4,   r: 11, range: 120, rate: 1.4 },
  runner:  { threat: 1,  hp: 9,    speed: 66, dmg: 1,  cash: 4,   r: 10, rate: 0.9 },
  shield:  { threat: 3,  hp: 40,   speed: 27, dmg: 2,  cash: 9,   r: 13, armor: 2, rate: 1.2 },
  moto:    { threat: 3,  hp: 30,   speed: 92, dmg: 3,  cash: 10,  r: 15, vehicle: true, rate: 1.2 },
  apc:     { threat: 7,  hp: 110,  speed: 46, dmg: 4,  cash: 22,  r: 23, vehicle: true, armor: 1, range: 150, rate: 1.6, cargo: 4 },
  tank:    { threat: 14, hp: 300,  speed: 24, dmg: 9,  cash: 45,  r: 29, vehicle: true, armor: 3, range: 190, rate: 2.8, shell: true },
  heli:    { threat: 8,  hp: 80,   speed: 50, dmg: 3,  cash: 28,  r: 21, vehicle: true, flying: true, range: 200, rate: 1.5 },
  mega:    { threat: 0,  hp: 3500, speed: 13, dmg: 18, cash: 300, r: 58, vehicle: true, armor: 4, range: 240, rate: 3, shell: true, boss: true },
};

const B = [1090, 380];
const P = {
  mid:    [[-60, 380], [190, 380], [270, 210], [500, 200], [570, 470], [800, 490], [870, 340], B],
  top:    [[400, -60], [410, 120], [680, 140], [740, 290], [930, 240], B],
  bottom: [[300, 780], [330, 590], [610, 600], [700, 400], [850, 590], [990, 540], B],
  east:   [[1340, 150], [1190, 140], [980, 130], [950, 280], B],
  south:  [[1340, 640], [1180, 630], [1100, 560], B],
};

SS.LEVELS = [
  { name: 'Пустыня Песчаной Бури', paths: [P.mid], waves: 6, size: 1.3, hp: 1.15, cash: 240,
    types: ['soldier', 'runner', 'moto'], ground: '#d9a45c', road: '#8d8479', deco: 'cactus' },
  { name: 'Рисовые холмы', paths: [P.mid, P.top], waves: 7, size: 1.7, hp: 1.55, cash: 260,
    types: ['soldier', 'runner', 'moto', 'shield'], ground: '#6f9f4a', road: '#b08d60', deco: 'palm' },
  { name: 'Снежный перевал', paths: [P.mid, P.bottom], waves: 8, size: 2.1, hp: 2, cash: 290,
    types: ['soldier', 'runner', 'moto', 'shield', 'apc'], ground: '#cfdde8', road: '#7d8894', deco: 'pine' },
  { name: 'Нефтяные промыслы', paths: [P.mid, P.top, P.bottom], waves: 9, size: 2.5, hp: 2.6, cash: 330,
    types: ['soldier', 'runner', 'moto', 'shield', 'apc', 'tank'], ground: '#8a7560', road: '#4f4a52', deco: 'derrick' },
  { name: 'Джунгли', paths: [P.mid, P.top, P.bottom, P.east], waves: 10, size: 2.9, hp: 3.2, cash: 370,
    types: ['soldier', 'runner', 'moto', 'shield', 'apc', 'tank', 'heli'], ground: '#3f7347', road: '#9c7a52', deco: 'palm' },
  { name: 'Столица, ночь', paths: [P.mid, P.top, P.bottom, P.east, P.south], waves: 11, size: 3.2, hp: 3.7, cash: 420, boss: true,
    types: ['soldier', 'runner', 'moto', 'shield', 'apc', 'tank', 'heli'], ground: '#4a4d66', road: '#2d2c3d', deco: 'building', night: true },
];

SS.TURRETS = {
  mg:     { name: 'Пулемёт',   cost: 60,  dmg: 4,  cd: 0.22, range: 170, icon: '🔫' },
  flame:  { name: 'Огнемёт',   cost: 110, dmg: 5,  cd: 0.16, range: 130, icon: '🔥' },
  rocket: { name: 'Ракетница', cost: 140, dmg: 34, cd: 1.6,  range: 260, blast: 55, icon: '🚀' },
  tesla:  { name: 'Тесла',     cost: 190, dmg: 20, cd: 0.95, range: 180, chain: 4, icon: '⚡' },
  cannon: { name: 'Гаубица',   cost: 250, dmg: 85, cd: 3.2,  range: 350, blast: 80, icon: '💣' },
};
SS.turretStats = (type, lvl, meta) => {
  const d = SS.TURRETS[type];
  return { dmg: d.dmg * Math.pow(1.65, lvl - 1) * meta.turretDmg, range: d.range * (1 + 0.1 * (lvl - 1)) * meta.turretRange, cd: d.cd * (1 - 0.08 * (lvl - 1)) };
};
SS.upgradeCost = (type, lvl) => Math.round(SS.TURRETS[type].cost * 0.8 * lvl);

SS.SKILLS = [
  { id: 'dmg',    x: 0,  y: 0,  icon: '💥', name: 'Личный миномёт',  max: 5, cost: 10, grow: 1.6, desc: '+4 урона миномёта под курсором' },
  { id: 'cd',     x: 1,  y: 0,  icon: '↻',  name: 'Заряжающий',      max: 5, cost: 16, grow: 1.6, desc: 'Миномёт на 0,12 с быстрее', from: 'dmg' },
  { id: 'radius', x: 2,  y: 0,  icon: '◎',  name: 'Крупный калибр',  max: 4, cost: 30, grow: 1.7, desc: '+7 к радиусу взрыва', from: 'cd' },
  { id: 'hp',     x: 0,  y: 1,  icon: '♥',  name: 'Толстые стены',   max: 6, cost: 10, grow: 1.6, desc: '+25 к прочности бункера', from: 'dmg' },
  { id: 'regen',  x: 1,  y: 1,  icon: '🔧', name: 'Прорабы',         max: 3, cost: 40, grow: 2,   desc: '+0,5 ремонта в секунду', from: 'hp' },
  { id: 'guards', x: 0,  y: 2,  icon: '💂', name: 'Гвардия',         max: 4, cost: 25, grow: 1.7, desc: '+1 гвардеец у бункера', from: 'hp' },
  { id: 'tank',   x: 1,  y: 2,  icon: '🚜', name: 'Танк «Пончик»',   max: 1, cost: 150, grow: 1,  desc: 'Личный танк маршала охраняет вход', from: 'guards' },
  { id: 'cash',   x: -1, y: 0,  icon: '$',  name: 'Казна',           max: 5, cost: 14, grow: 1.6, desc: '+50 денег на старте боя', from: 'dmg' },
  { id: 'bounty', x: -2, y: 0,  icon: '💰', name: 'Трофеи',          max: 4, cost: 35, grow: 1.7, desc: '+12% денег за врагов', from: 'cash' },
  { id: 'tdmg',   x: -1, y: -1, icon: '➶',  name: 'Оружейный завод', max: 6, cost: 20, grow: 1.6, desc: '+15% урона турелей', from: 'cash' },
  { id: 'trange', x: -2, y: -1, icon: '🔭', name: 'Оптика',          max: 3, cost: 45, grow: 1.8, desc: '+7% дальности турелей', from: 'tdmg' },
  { id: 'air',    x: 0,  y: -1, icon: '✈',  name: 'ВВС',             max: 4, cost: 30, grow: 1.7, desc: '+50% урона авиаудара, чаще вылеты', from: 'dmg' },
  { id: 'nuke',   x: 1,  y: -1, icon: '☢',  name: 'Центрифуги',      max: 4, cost: 50, grow: 1.7, desc: 'Ядерка копится на 25% быстрее', from: 'air' },
  { id: 'nukep',  x: 2,  y: -1, icon: '☠',  name: 'Толстяк',         max: 3, cost: 90, grow: 1.8, desc: 'Ядерка сильнее бьёт по боссу', from: 'nuke' },
];

SS.skillCost = (s, lvl) => Math.round(s.cost * Math.pow(s.grow, lvl));

SS.computeStats = (lv) => {
  const n = (id) => lv[id] || 0;
  return {
    damage: 12 + 4 * n('dmg'),
    cooldown: 1.3 - 0.12 * n('cd'),
    radius: 44 + 7 * n('radius'),
    maxHp: 100 + 25 * n('hp'),
    regen: 0.5 * n('regen'),
    guards: 2 + n('guards'),
    tank: n('tank') > 0,
    cash: 50 * n('cash'),
    bounty: 1 + 0.12 * n('bounty'),
    turretDmg: 1 + 0.15 * n('tdmg'),
    turretRange: 1 + 0.07 * n('trange'),
    airPower: 1 + 0.5 * n('air'),
    airCd: 30 - 3 * n('air'),
    nukeRate: 1 + 0.25 * n('nuke'),
    nukePow: 1 + 0.35 * n('nukep'),
  };
};

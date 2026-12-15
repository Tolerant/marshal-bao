// Все числа баланса: враги, маршруты, уровни, турели, специализации, дерево наград.
const SS = (globalThis.SS = globalThis.SS || {});

SS.W = 1280;
SS.H = 720;
SS.BASE = { x: 1090, y: 380, r: 62 };
// Какие враги уже встречались игроку: подсказка про нового врага показывается один раз.
SS.seen = new Set();

// threat — сколько «очков волны» стоит враг. range — с какой дистанции стреляет по бункеру.
SS.ENEMIES = {
  soldier:  { threat: 1,  hp: 14,   speed: 36,  dmg: 1,  cash: 4,   r: 11, range: 120, rate: 1.4, name: 'Пехота', icon: '🪖' },
  runner:   { threat: 1,  hp: 9,    speed: 66,  dmg: 1,  cash: 4,   r: 10, rate: 0.9, name: 'Штурмовики', icon: '🏃' },
  shield:   { threat: 3,  hp: 40,   speed: 27,  dmg: 2,  cash: 9,   r: 13, armor: 2, rate: 1.2, name: 'Щитоносцы', icon: '🛡️',
              hint: 'Щитоносцы режут слабые пули. Бери бронебойные и взрывы.' },
  moto:     { threat: 3,  hp: 30,   speed: 92,  dmg: 3,  cash: 10,  r: 15, vehicle: true, rate: 1.2, name: 'Мотоциклы', icon: '🏍️',
              hint: 'Мотоциклы быстрые: нужны турели с большим радиусом.' },
  kamikaze: { threat: 2,  hp: 12,  speed: 108, dmg: 10, cash: 6,   r: 10, suicide: true, name: 'Сапёры', icon: '💣',
              hint: 'Сапёры бегут подрывать бункер. Убей их до подхода!' },
  medic:    { threat: 4,  hp: 36,   speed: 30,  dmg: 1,  cash: 12,  r: 12, rate: 1.4, heal: 9, aura: 120, name: 'Медики', icon: '➕',
              hint: 'Медики лечат всех вокруг. Бей их первыми.' },
  apc:      { threat: 7,  hp: 110,  speed: 46,  dmg: 4,  cash: 22,  r: 23, vehicle: true, armor: 1, range: 150, rate: 1.6, cargo: 4, name: 'БТР', icon: '🚐',
              hint: 'БТР везёт десант: после взрыва выскочат четыре солдата.' },
  ghost:    { threat: 4,  hp: 24,   speed: 58,  dmg: 2,  cash: 10,  r: 11, rate: 1.1, stealth: true, name: 'Невидимки', icon: '👻',
              hint: 'Невидимки: пулемёты и ракеты их не видят. Нужны Тесла, миномёт, бомбы и танки.' },
  tank:     { threat: 14, hp: 300,  speed: 24,  dmg: 9,  cash: 45,  r: 29, vehicle: true, armor: 3, range: 190, rate: 2.8, shell: true, name: 'Танки', icon: '🚛',
              hint: 'Танки бьют по бункеру издали и носят толстую броню.' },
  heli:     { threat: 8,  hp: 80,   speed: 50,  dmg: 3,  cash: 28,  r: 21, vehicle: true, flying: true, range: 200, rate: 1.5, name: 'Вертолёты', icon: '🚁',
              hint: 'Вертолёты летят напрямик. Огнемёт и гаубица по воздуху не бьют.' },
  commander:{ threat: 5,  hp: 70,   speed: 32,  dmg: 1,  cash: 16,  r: 12, rate: 1.4, haste: 1.35, aura: 130, name: 'Командиры', icon: '🚩',
              hint: 'Командир ускоряет колонну вокруг себя. Убери знамя.' },
  drone:    { threat: 3,  hp: 10,   speed: 88,  dmg: 6,  cash: 8,   r: 11, vehicle: true, flying: true, suicide: true, name: 'Дроны', icon: '🛸',
              hint: 'Дроны-камикадзе летят прямо в бункер. Нужны пулемёты и ракеты.' },
  shieldgen:{ threat: 6,  hp: 70,   speed: 28,  dmg: 1,  cash: 20,  r: 14, vehicle: true, shieldAura: true, aura: 110, name: 'Щитовые дроны', icon: '🔰',
              hint: 'Щитовой дрон вдвое режет урон вокруг. Убей его первым.' },
  juggernaut:{ threat: 22, hp: 700,  speed: 17,  dmg: 6,  cash: 90,  r: 30, armor: 4, rate: 1.6, scale: 1.8, noStun: true, name: 'Громилы', icon: '🦍',
              hint: 'Громила почти неубиваем и не боится оглушения. Бери бронебойные и бомбы.' },
  matryoshka:{ threat: 18, hp: 520,  speed: 30,  dmg: 8,  cash: 55,  r: 32, vehicle: true, armor: 2, range: 170, rate: 2.2, cargo: 2, cargoType: 'apc', name: 'Мега-БТР', icon: '🪆',
              hint: 'Мега-БТР при смерти выпускает два БТР, а те десант.' },
  mega:     { threat: 0,  hp: 3500, speed: 18,  dmg: 18, cash: 300, r: 58, vehicle: true, armor: 4, range: 240, rate: 3, shell: true, boss: true, name: 'Босс', icon: '👹' },
};

const B = [1090, 380];
// ПРАВИЛА МАРШРУТОВ (проверяет node tools/routes.js):
//  1. Каждый участок идёт строго под углом, кратным 45° (прямо, вертикаль или диагональ).
//  2. Поворот между участками не больше 90°, участок не короче 60 px.
//  3. Старт далеко от бункера: по прямой от 600 px, по дороге от 1000 px. Справа спавна нет.
//  4. Последний участок к бункеру не короче 160 px: у защитников есть время среагировать.
//  5. Разные дороги и разные витки одной дороги не ближе 100 px друг к другу (кроме зоны у бункера).
const P = {
  west_a: [[-60, 400], [120, 400], [200, 320], [380, 320], [460, 400], [640, 400], [720, 480], [820, 480], [920, 380], B],
  west_b: [[-60, 380], [100, 380], [180, 460], [300, 460], [380, 380], [520, 380], [600, 460], [760, 460], [840, 380], B],
  nw:     [[-60, 180], [240, 180], [320, 100], [420, 100], [500, 180], [890, 180], B],
  sw:     [[240, 780], [240, 690], [340, 590], [440, 590], [520, 670], [620, 670], [700, 590], [880, 590], B],
};
SS.PATHS = P;
P.west_a.label = 'запада'; P.west_b.label = 'запада'; P.nw.label = 'северо-запада'; P.sw.label = 'юго-запада';

SS.LEVELS = [
  { name: 'Пустыня Песчаной Бури', paths: [P.west_a], waves: 6, size: 1.3, hp: 1.15, cash: 240,
    types: ['soldier', 'runner', 'moto'], ground: '#d9a45c', road: '#8d8479', deco: 'cactus' },
  { name: 'Рисовые холмы', paths: [P.west_b, P.nw], waves: 7, size: 1.7, hp: 1.55, cash: 260,
    types: ['soldier', 'runner', 'kamikaze', 'moto', 'shield'], ground: '#6f9f4a', road: '#b08d60', deco: 'palm' },
  { name: 'Снежный перевал', paths: [P.west_a, P.sw], waves: 8, size: 2.1, hp: 2, cash: 290,
    types: ['soldier', 'runner', 'kamikaze', 'moto', 'shield', 'medic', 'apc'], ground: '#cfdde8', road: '#7d8894', deco: 'pine' },
  { name: 'Нефтяные промыслы', paths: [P.nw, P.west_b, P.sw], waves: 9, size: 2.5, hp: 2.6, cash: 330,
    types: ['soldier', 'runner', 'moto', 'shield', 'medic', 'apc', 'ghost', 'tank'], ground: '#8a7560', road: '#4f4a52', deco: 'derrick' },
  { name: 'Джунгли', paths: [P.nw, P.west_a, P.sw], waves: 10, size: 2.9, hp: 3.2, cash: 370,
    types: ['soldier', 'runner', 'moto', 'shield', 'medic', 'apc', 'tank', 'heli', 'commander', 'drone', 'ghost', 'juggernaut'], ground: '#3f7347', road: '#9c7a52', deco: 'palm' },
  { name: 'Столица, ночь', paths: [P.nw, P.west_b, P.sw], waves: 11, size: 2.5, hp: 3.1, cash: 420, boss: true,
    types: ['soldier', 'runner', 'moto', 'shield', 'medic', 'apc', 'ghost', 'tank', 'heli', 'drone', 'commander', 'shieldgen', 'juggernaut', 'matryoshka'], ground: '#4a4d66', road: '#2d2c3d', deco: 'building', night: true },
];

// air — может ли турель бить по вертолётам. Это главный выбор: огнемёт и гаубица только по земле.
SS.TURRETS = {
  mg:     { name: 'Пулемёт',   cost: 60,  dmg: 4,  cd: 0.22, range: 170, icon: '🔫', air: true,  note: 'один враг, бьёт и по воздуху' },
  flame:  { name: 'Огнемёт',   cost: 110, dmg: 5,  cd: 0.16, range: 130, icon: '🔥', air: false, note: 'конус огня, только по земле' },
  rocket: { name: 'Ракетница', cost: 140, dmg: 34, cd: 1.6,  range: 260, blast: 55, icon: '🚀', air: true,  note: 'взрыв по площади, бьёт и по воздуху' },
  tesla:  { name: 'Тесла',     cost: 190, dmg: 20, cd: 0.95, range: 180, chain: 4, icon: '⚡', air: true,  note: 'молния по цепочке, бьёт по воздуху и видит невидимок', detect: true },
  cannon: { name: 'Гаубица',   cost: 250, dmg: 85, cd: 3.2,  range: 350, blast: 80, icon: '💣', air: false, note: 'тяжёлый взрыв, только по земле' },
};

// Специализации на 3 уровне: выбор из двух, вторая ветка закрывается.
SS.SPECS = {
  mg: [
    { id: 'gat',   name: 'Скорострел', icon: '⏩', desc: 'Стреляет вдвое чаще',                    mod: { rate: 2, dmg: 0.8 } },
    { id: 'snipe', name: 'Снайпер',    icon: '🎯', desc: 'Дальность ×1,6, урон ×3, пробивает броню', mod: { range: 1.6, dmg: 3, cd: 1.8, pierce: 1 } },
  ],
  flame: [
    { id: 'napalm', name: 'Напалм', icon: '☄', desc: 'Поджигает: 8 урона в секунду 4 с',   mod: { burn: 8 } },
    { id: 'dragon', name: 'Дракон', icon: '🐲', desc: 'Дальность ×1,4, урон ×1,5',          mod: { range: 1.4, dmg: 1.5 } },
  ],
  rocket: [
    { id: 'cluster', name: 'Кассетные',      icon: '✺', desc: '+4 малых взрыва вокруг цели',          mod: { cluster: 4 } },
    { id: 'heavy',   name: 'Тяжёлая ракета', icon: '☢', desc: 'Урон ×2, взрыв ×1,5, стреляет реже',   mod: { dmg: 2, blast: 1.5, cd: 1.5 } },
  ],
  tesla: [
    { id: 'chain', name: 'Цепная молния', icon: '⛓', desc: '+5 целей в цепочке',                       mod: { chain: 5 } },
    { id: 'stun',  name: 'Шок',           icon: '💫', desc: 'Оглушает: враги почти стоят 1,2 с',        mod: { stun: 1.2 } },
  ],
  cannon: [
    { id: 'ap', name: 'Бронебойная', icon: '➹', desc: 'Урон ×2, игнорирует броню', mod: { dmg: 2, pierce: 1 } },
    { id: 'he', name: 'Фугас',       icon: '✹', desc: 'Взрыв ×1,7, урон ×1,3',     mod: { blast: 1.7, dmg: 1.3 } },
  ],
};
SS.specCost = (type) => Math.round(SS.TURRETS[type].cost * 1.1);

// Итоговые числа турели с учётом уровня, наград маршала и специализации.
SS.turretStats = (type, lvl, meta, specId) => {
  const d = SS.TURRETS[type];
  const spec = specId && SS.SPECS[type].find((s) => s.id === specId);
  const m = (spec && spec.mod) || {};
  const dmg = d.dmg * Math.pow(1.65, lvl - 1) * meta.turretDmg * (m.dmg || 1);
  const cd = d.cd * (1 - 0.08 * (lvl - 1)) / (m.rate || 1) * (m.cd || 1);
  return {
    dmg, cd,
    range: d.range * (1 + 0.1 * (lvl - 1)) * meta.turretRange * (m.range || 1),
    blast: d.blast ? d.blast * (m.blast || 1) : 0,
    chain: d.chain ? d.chain + lvl - 1 + (m.chain || 0) : 0,
    burn: m.burn || 0, stun: m.stun || 0, pierce: !!m.pierce, cluster: m.cluster || 0,
    dps: dmg / cd,
  };
};
SS.upgradeCost = (type, lvl) => Math.round(SS.TURRETS[type].cost * 0.8 * lvl);

// x, y — клетка на поле дерева. stat/label/fmt — что показать в подсказке («было → стало»).
SS.SKILLS = [
  { id: 'dmg',    x: 0,  y: 0,  icon: '💥', name: 'Личный миномёт',  max: 5, cost: 10, grow: 1.6, desc: '+4 урона миномёта под курсором', stat: 'damage', label: 'Урон миномёта', fmt: 'n' },
  { id: 'cd',     x: 1,  y: 0,  icon: '↻',  name: 'Заряжающий',      max: 5, cost: 16, grow: 1.6, desc: 'Миномёт стреляет быстрее', from: 'dmg', stat: 'cooldown', label: 'Перезарядка', fmt: 's' },
  { id: 'radius', x: 2,  y: 0,  icon: '◎',  name: 'Крупный калибр',  max: 4, cost: 30, grow: 1.7, desc: 'Больше радиус взрыва миномёта', from: 'cd', stat: 'radius', label: 'Радиус взрыва', fmt: 'n' },
  { id: 'hp',     x: 0,  y: 1,  icon: '♥',  name: 'Толстые стены',   max: 6, cost: 10, grow: 1.6, desc: 'Бункер выдерживает больше', from: 'dmg', stat: 'maxHp', label: 'Прочность бункера', fmt: 'n' },
  { id: 'regen',  x: 1,  y: 1,  icon: '🔧', name: 'Прорабы',         max: 3, cost: 40, grow: 2,   desc: 'Бункер чинится сам', from: 'hp', stat: 'regen', label: 'Ремонт', fmt: 'ps' },
  { id: 'guards', x: 0,  y: 2,  icon: '💂', name: 'Гвардия',         max: 4, cost: 25, grow: 1.7, desc: 'Гвардейцы у бункера стреляют по врагам', from: 'hp', stat: 'guards', label: 'Гвардейцев', fmt: 'n' },
  { id: 'tank',   x: 1,  y: 2,  icon: '🚜', name: 'Танк «Пончик»',   max: 1, cost: 150, grow: 1,  desc: 'Личный танк маршала охраняет вход', from: 'guards', stat: 'tank', label: 'Личный танк', fmt: 'b' },
  { id: 'brig',   x: 1,  y: 3,  icon: '🛡', name: 'Танковая бригада', max: 3, cost: 120, grow: 1.9, desc: 'Больше встречных танков, перезарядка короче', from: 'tank', stat: 'tankN', label: 'Встречных танков', fmt: 'n' },
  { id: 'cash',   x: -1, y: 0,  icon: '$',  name: 'Казна',           max: 5, cost: 14, grow: 1.6, desc: 'Больше денег в начале боя', from: 'dmg', stat: 'cash', label: 'Стартовые деньги', fmt: '+n' },
  { id: 'bounty', x: -2, y: 0,  icon: '💰', name: 'Трофеи',          max: 4, cost: 35, grow: 1.7, desc: 'Больше денег за врагов', from: 'cash', stat: 'bounty', label: 'Деньги за врагов', fmt: 'pct' },
  { id: 'tdmg',   x: -1, y: -1, icon: '➶',  name: 'Оружейный завод', max: 6, cost: 20, grow: 1.6, desc: 'Все турели бьют сильнее', from: 'cash', stat: 'turretDmg', label: 'Урон турелей', fmt: 'pct' },
  { id: 'trange', x: -2, y: -1, icon: '🔭', name: 'Оптика',          max: 3, cost: 45, grow: 1.8, desc: 'Все турели бьют дальше', from: 'tdmg', stat: 'turretRange', label: 'Дальность турелей', fmt: 'pct' },
  { id: 'air',    x: 0,  y: -1, icon: '✈',  name: 'ВВС',             max: 4, cost: 30, grow: 1.7, desc: 'Авиаудар сильнее и вылетает чаще', from: 'dmg', stat: 'airPower', label: 'Сила авиаудара', fmt: 'pct' },
  { id: 'nuke',   x: 1,  y: -1, icon: '☢',  name: 'Центрифуги',      max: 4, cost: 50, grow: 1.7, desc: 'Ядерка копится быстрее', from: 'air', stat: 'nukeRate', label: 'Скорость заряда', fmt: 'pct' },
  { id: 'nukep',  x: 2,  y: -1, icon: '☠',  name: 'Толстяк',         max: 3, cost: 90, grow: 1.8, desc: 'Ядерка сильнее бьёт по боссу', from: 'nuke', stat: 'nukePow', label: 'Сила ядерки', fmt: 'pct' },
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
    tankN: 3 + n('brig'),
    tankCd: 45 - 4 * n('brig'),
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

SS.fmtStat = (fmt, v) => {
  if (fmt === 's') return v.toFixed(2).replace(/0$/, '').replace('.', ',') + ' с';
  if (fmt === 'ps') return v + '/с';
  if (fmt === 'pct') return Math.round(v * 100) + '%';
  if (fmt === 'b') return v ? 'есть' : 'нет';
  if (fmt === '+n') return '+' + v;
  return String(Math.round(v * 10) / 10).replace('.', ',');
};
// «было → стало» для подсказки на дереве наград.
SS.skillPreview = (s, lv) => {
  const now = SS.computeStats(lv)[s.stat];
  const next = SS.computeStats({ ...lv, [s.id]: (lv[s.id] || 0) + 1 })[s.stat];
  return { label: s.label, from: SS.fmtStat(s.fmt, now), to: SS.fmtStat(s.fmt, next) };
};

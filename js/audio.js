// 8-битный звук на WebAudio: два pulse-канала, треугольный бас и «приставочный» шум.
// Вся музыка своя, записана нотами ниже.
(() => {
  let ctx, master, musicBus, sfxBus, noiseBuf, waves;
  let muted = false, track = null, pending = 'title';
  const last = {};

  // ---------- ноты ----------
  const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const freq = (n) => {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    return 440 * Math.pow(2, (NAMES[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
  };
  // "A4:3 -:1" — нота и длина в шестнадцатых; | разделяет такты только для глаза.
  const parse = (s) => s.split(/[\s|]+/).filter(Boolean).map((tok) => {
    const [n, len] = tok.split(':');
    return { f: n === '-' ? 0 : freq(n), len: +len };
  });
  const CHORDS = {
    Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], E: ['E', 'G#', 'B'], Dm: ['D', 'F', 'A'],
    Em: ['E', 'G', 'B'], C: ['C', 'E', 'G'], D: ['D', 'F#', 'A'], B: ['B', 'D#', 'F#'], 'A#': ['A#', 'D', 'F'], A: ['A', 'C#', 'E'],
  };

  const SONGS = {
    title: {
      bpm: 132, chords: 'Am Am F G Am F Dm E', drums: 'k.h.s.h.k.k.s.hs',
      // фанфара один раз, потом марш по кругу
      intro: 'E4:2 E4:1 E4:1 A4:4 E4:2 A4:2 C5:4 | C5:2 B4:1 C5:1 E5:6 D5:2 E5:4',
      introChords: 'Am E',
      lead: 'A4:3 C5:1 E5:4 D5:2 C5:2 B4:2 C5:2 | A4:6 E4:2 A4:2 B4:2 C5:4 | A4:3 C5:1 F5:4 E5:2 D5:2 C5:2 A4:2 | B4:4 D5:4 G5:6 -:2 |' +
            'E5:3 E5:1 E5:2 D5:2 C5:4 A4:4 | F5:3 E5:1 D5:2 C5:2 D5:4 F5:4 | D5:2 F5:2 A5:4 G#5:2 F5:2 E5:4 | E5:2 G#4:2 B4:2 D5:2 C5:2 B4:2 E5:4',
    },
    battle: {
      bpm: 150, chords: 'Em Em C D Em G Am B', drums: 'k.hks.h.k.hks.hh',
      lead: 'E5:2 E5:2 -:2 G5:2 F#5:2 E5:2 D5:2 B4:2 | E5:4 B4:2 E5:2 G5:4 A5:2 G5:2 | E5:2 -:2 E5:2 G5:2 C6:4 B5:2 G5:2 | A5:6 F#5:2 D5:4 F#5:4 |' +
            'B5:2 G5:2 E5:2 G5:2 B5:4 A5:2 G5:2 | D6:4 B5:4 G5:4 B5:4 | C6:2 B5:2 A5:4 E5:2 A5:2 C6:4 | B5:4 A5:2 F#5:2 D#5:4 B4:4',
    },
    boss: {
      bpm: 168, chords: 'Dm Dm A# A', drums: 'k.kks.k.k.kks.ss',
      lead: 'D4:2 D4:2 F4:2 D4:2 A4:2 D4:2 G#4:2 A4:2 | D4:2 D4:2 F4:2 A4:2 D5:4 C5:2 A4:2 |' +
            'A#4:2 A#4:2 D5:2 F5:2 A#5:4 A5:2 F5:2 | E5:4 C#5:4 A4:4 C#5:2 E5:2',
    },
    win:  { bpm: 140, once: true, chords: 'C C', lead: 'C5:2 E5:2 G5:2 C6:4 G5:2 C6:4 | E6:4 D6:2 E6:10' },
    lose: { bpm: 100, once: true, chords: 'Am E', lead: 'A4:4 G#4:4 G4:4 F#4:4 | F4:4 E4:12' },
  };

  // Разворачиваем песню в четыре канала по шестнадцатым.
  function compile(def) {
    const part = (chords, melody, drums) => {
      const steps = [];
      const list = chords.split(' ');
      for (let i = 0; i < list.length * 16; i++) steps.push({});
      let at = 0;
      for (const n of parse(melody)) {
        if (n.f) steps[at].lead = n;
        at += n.len;
      }
      list.forEach((name, bar) => {
        const c = CHORDS[name];
        for (let i = 0; i < 16; i++) {
          const s = steps[bar * 16 + i];
          // бас «ум-па»: основной тон и квинта, скачки по октавам
          if (i % 2 === 0) s.bass = freq((i % 8 === 4 ? c[2] : c[0]) + (i % 4 === 2 ? 3 : 2));
          // быстрое арпеджио — то самое приставочное «тарахтение»
          s.arp = freq(c[i % 3] + 4);
          if (drums && drums[i] !== '.') s.drum = drums[i];
        }
      });
      return steps;
    };
    const loop = part(def.chords, def.lead, def.drums);
    const intro = def.intro ? part(def.introChords, def.intro, 'k..ks...k.k.s.ss') : [];
    return { steps: intro.concat(loop), back: intro.length, step: 15 / def.bpm, once: def.once };
  }

  // ---------- синтез ----------
  function pulse(duty) {
    const re = new Float32Array(32), im = new Float32Array(32);
    for (let n = 1; n < 32; n++) {
      re[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
      im[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
    }
    return ctx.createPeriodicWave(re, im);
  }

  function env(out, vol, at, dur, hold = 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    if (hold) g.gain.setValueAtTime(vol * 0.8, at + dur * hold);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    g.connect(out);
    return g;
  }
  function tone(out, wave, f1, f2, dur, vol, at = ctx.currentTime, hold = 0) {
    const o = ctx.createOscillator();
    if (wave === 'triangle' || wave === 'sine') o.type = wave;
    else o.setPeriodicWave(waves[wave]);
    o.frequency.setValueAtTime(f1, at);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, at + dur);
    o.connect(env(out, vol, at, dur, hold));
    o.start(at); o.stop(at + dur);
  }
  // rate понижает «частоту» шума: чем меньше, тем грубее и ниже.
  function noise(out, rate, dur, vol, at = ctx.currentTime) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.playbackRate.value = rate;
    s.connect(env(out, vol, at, dur));
    s.start(at, Math.random()); s.stop(at + dur);
  }

  function schedule() {
    if (!track || ctx.state !== 'running') return;
    if (track.next < ctx.currentTime) track.next = ctx.currentTime + 0.02;
    while (track.next < ctx.currentTime + 0.2) {
      if (track.i >= track.steps.length) {
        if (track.once) { track = null; return; }
        track.i = track.back;
      }
      const s = track.steps[track.i++], at = track.next, out = track.out, len = track.step;
      if (s.lead) {
        const d = s.lead.len * len * 0.92;
        tone(out, 'p25', s.lead.f, s.lead.f, d, 0.16, at, 0.7);
        tone(out, 'p12', s.lead.f * 1.006, s.lead.f * 1.006, d, 0.05, at + len * 1.5, 0.6); // эхо
      }
      if (s.bass) tone(out, 'triangle', s.bass, s.bass, len * 1.7, 0.36, at, 0.8);
      if (s.arp) tone(out, 'p12', s.arp, s.arp, len * 0.7, 0.045, at);
      if (s.drum === 'k') { tone(out, 'triangle', 170, 40, 0.11, 0.55, at); noise(out, 0.25, 0.03, 0.12, at); }
      if (s.drum === 's') noise(out, 0.8, 0.12, 0.22, at);
      if (s.drum === 'h') noise(out, 2.5, 0.03, 0.09, at);
      track.next += len;
    }
  }

  function play(name) {
    pending = name;
    if (!ctx || (track && track.name === name)) return;
    if (track) track.out.disconnect();
    track = null;
    if (!name) return;
    const out = ctx.createGain();
    out.connect(musicBus);
    track = { ...compile(SONGS[name]), name, out, i: 0, next: ctx.currentTime + 0.05 };
    schedule();
  }

  function init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.75; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    waves = { p12: pulse(0.125), p25: pulse(0.25), p50: pulse(0.5) };
    // Шум, удерживающий значение по 8 отсчётов, хрустит как на старой приставке.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) {
      if (i % 8 === 0) v = Math.random() < 0.5 ? -0.8 : 0.8;
      d[i] = v;
    }
    setInterval(schedule, 40);
    const first = pending;
    play(first);
  }

  // ---------- эффекты ----------
  const t = (wave, f1, f2, dur, vol, at) => tone(sfxBus, wave, f1, f2, dur, vol, at);
  const n = (rate, dur, vol, at) => noise(sfxBus, rate, dur, vol, at);
  const later = (s) => ctx.currentTime + s;

  const SOUNDS = {
    gun:     [0.07, () => n(1.6, 0.05, 0.13)],
    thump:   [0.1,  () => t('p50', 220, 55, 0.14, 0.18)],
    boom:    [0.07, () => { n(0.3, 0.4, 0.42); t('triangle', 130, 30, 0.3, 0.45); }],
    bigboom: [0.1,  () => { n(0.18, 0.9, 0.55); t('triangle', 100, 22, 0.7, 0.6); }],
    cannon:  [0.1,  () => { n(0.45, 0.22, 0.35); t('p50', 140, 35, 0.22, 0.2); }],
    rocket:  [0.1,  () => { n(0.9, 0.28, 0.12); t('p12', 200, 900, 0.22, 0.07); }],
    flame:   [0.17, () => n(0.55, 0.2, 0.1)],
    zap:     [0.1,  () => { t('p25', 1800, 120, 0.13, 0.12); t('p12', 2400, 300, 0.1, 0.08, later(0.04)); }],
    yell:    [0.18, () => t('p25', 700 + Math.random() * 400, 180, 0.16, 0.06)],
    hurt:    [0.25, () => t('p50', 180, 60, 0.12, 0.1)],
    build:   [0.05, () => [0, 0.08, 0.16].forEach((d, i) => t('p25', 220 + i * 90, 220 + i * 90, 0.06, 0.12, later(d)))],
    buy:     [0.02, () => { t('p50', 988, 988, 0.08, 0.1); t('p50', 1319, 1319, 0.25, 0.1, later(0.07)); }],
    horn:    [1,    () => [330, 330, 440].forEach((f, i) => t('p25', f, f, 0.14, 0.16, later(i * 0.12)))],
    siren:   [1,    () => [0, 0.55, 1.1, 1.65].forEach((d) => { t('p50', 420, 880, 0.3, 0.1, later(d)); t('p50', 880, 420, 0.25, 0.1, later(d + 0.3)); })],
    plane:   [1,    () => { t('p50', 130, 60, 1.6, 0.14); n(0.2, 1.6, 0.2); }],
    nuke:    [1,    () => { n(2, 0.3, 0.7); n(0.1, 3, 0.9); t('triangle', 90, 16, 2.8, 0.9); t('p50', 55, 18, 2.2, 0.18, later(0.3)); }],
    engine:  [1,    () => { n(0.12, 1.4, 0.35); t('p50', 70, 45, 1.3, 0.2); t('triangle', 55, 40, 1.2, 0.3); }],
    start:   [1,    () => { n(0.15, 1.1, 0.7); t('triangle', 160, 25, 1, 0.8); [262, 392, 523, 784, 1047].forEach((f, i) => t('p25', f, f, 0.09, 0.12, later(i * 0.05))); }],
  };

  SS.audio = {
    init,
    play,
    get muted() { return muted; },
    get playing() { return track && track.name; },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.6;
    },
    compileAll: () => Object.fromEntries(Object.entries(SONGS).map(([k, v]) => [k, compile(v)])),
  };
  SS.sfx = (name) => {
    if (!ctx || muted || SS.quiet || ctx.state !== 'running') return;
    const snd = SOUNDS[name];
    if (!snd) return;
    const [gap, run] = snd;
    if (ctx.currentTime - (last[name] || 0) < gap) return;
    last[name] = ctx.currentTime;
    run();
  };
})();

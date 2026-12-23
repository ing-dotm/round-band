// 연습곡: 음원 파일 없이 바로 틀어볼 수 있게 브라우저에서 직접 합성하는 짧은 창작곡들
(function () {
  const SR = 32000, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);

  const ks = {}; let IR = null;
  // 곡을 짧은 구간으로 잘라 따로 합성한 뒤 더한다. 한 번에 만들면 음이 쌓여 몹시 느리다.
  function kit(from, to, tail) {
    const c = new OfflineAudioContext(2, (to - from + tail) * SR, SR), out = c.createGain(); out.connect(c.destination);
    const R = rng(7 + from * 100 | 0), noise = c.createBuffer(1, SR * 2, SR), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
    const ir = IR || (IR = c.createBuffer(2, SR * 1.8, SR)); if (!IR.ok) for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); } IR.ok = 1;
    const rev = c.createConvolver(); rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; rev.connect(rg).connect(out);
    const dist = c.createWaveShaper(); dist.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 9)); const cab = c.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3600; const dg = c.createGain(); dg.gain.value = .2; dist.connect(cab).connect(dg).connect(out);
    const bus = (pan = 0, wet = .15, to = out) => { const g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); p.pan.value = pan; w.gain.value = wet; g.connect(p).connect(to); p.connect(w).connect(rev); return g; };
    const B = { dry: bus(0, .03), mid: bus(0, .15), l: bus(-.45, .25), r: bus(.45, .25), hall: bus(0, .7), hl: bus(-.5, .6), hr: bus(.5, .6) };
    const env = (t, a, d, v, to, sus = 0, rel = .08) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (sus) { g.gain.setValueAtTime(v, t + Math.max(a, d - rel)); g.gain.linearRampToValueAtTime(0, t + d + rel); } else g.gain.exponentialRampToValueAtTime(.0008, t + a + d); g.connect(to); return g; };
    const osc = (type, f, t, d, to, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d + .3); return o; };
    const filt = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const nz = (t, d, v, type, f, q, to) => { const s = c.createBufferSource(); s.buffer = noise; s.connect(filt(type, f, q, env(t, .001, d, v, to))); s.start(t, R()); s.stop(t + d + .1); };
    const pluck = (m, bright) => { const k = m + '/' + bright; if (ks[k]) return ks[k]; const n = SR * 1.8 | 0, b = c.createBuffer(1, n, SR), d = b.getChannelData(0), p = SR / hz(m), P = Math.floor(p); let last = 0; for (let i = 0; i < P; i++) { const v = R() * 2 - 1; last = last * (1 - bright) + v * bright; d[i] = last; } const fr = p - P, a = .4985; for (let i = P + 1; i < n; i++) d[i] = a * ((1 - fr) * d[i - P] + fr * d[i - P - 1]) + a * ((1 - fr) * d[i - P] + fr * d[i - P - 1]) * .5 + a * .5 * d[Math.max(0, i - P - 1)]; return ks[k] = b; };
    const vib = (o, t, d, cents = 18, rate = 5.4) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(cents, t + Math.min(.35, d)); l.connect(g).connect(o.detune); l.start(t); l.stop(t + d + .3); };
    const K = {
      kick(t, v = 1, deep = 48) { const g = env(t, .002, .28, .95 * v, B.dry), o = osc('sine', 150, t, .35, g); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(deep, t + .09); nz(t, .015, .4 * v, 'lowpass', 3000, 1, B.dry); },
      snare(t, v = 1) { nz(t, .16, .55 * v, 'highpass', 1500, .7, B.mid); osc('triangle', 195, t, .12, env(t, .001, .1, .4 * v, B.mid)); },
      clap(t, v = 1) { for (const d of [0, .012, .025]) nz(t + d, .1, .35 * v, 'bandpass', 1700, 1.2, B.mid); },
      hat(t, v = 1, open = 0) { nz(t, open ? .22 : .045, .24 * v, 'highpass', 7200, .8, B.r); },
      ride(t, v = 1) { nz(t, .35, .1 * v, 'highpass', 6500, 1, B.r); osc('square', 5100, t, .1, env(t, .001, .12, .012 * v, B.r)); },
      crash(t, v = 1) { nz(t, 1.3, .3 * v, 'highpass', 4200, .5, B.l); },
      tom(t, m, v = 1) { const o = osc('sine', hz(m) * 1.4, t, .4, env(t, .002, .4, .7 * v, B.hall)); o.frequency.exponentialRampToValueAtTime(hz(m), t + .08); nz(t, .03, .2 * v, 'lowpass', 1500, 1, B.mid); },
      bass(t, m, d, v = 1) { const f = filt('lowpass', 700, 2, env(t, .006, d, .42 * v, B.dry, 1, .04)); osc('sawtooth', hz(m), t, d, f); osc('sine', hz(m), t, d, f); },
      upright(t, m, d, v = 1) { const f = filt('lowpass', 900, 1, env(t, .006, .55, .8 * v, B.mid)); osc('triangle', hz(m), t, .6, f); nz(t, .02, .12 * v, 'bandpass', 900, 1, B.mid); },
      sub(t, m, d, v = 1) { const o = osc('sine', hz(m) * 1.8, t, d, env(t, .003, d, .85 * v, B.dry)); o.frequency.exponentialRampToValueAtTime(hz(m), t + .05); },
      egt(t, ms, d, v = 1) { const g = env(t, .004, d, .2 * v, dist, 1, .03); for (const m of ms) { osc('sawtooth', hz(m), t, d, g, -6); osc('sawtooth', hz(m), t, d, g, 7); } },
      solo(t, m, d, v = 1) { const g = env(t, .008, d, .32 * v, dist, 1, .04), o = osc('sawtooth', hz(m), t, d, g); vib(o, t, d, 24); },
      pno(t, m, d, v = 1) { const f = filt('lowpass', 2600 + v * 1800, .5, env(t, .003, Math.max(.5, d * 1.6), .3 * v, m < 60 ? B.l : B.r)); osc('triangle', hz(m), t, d * 1.6 + .4, f); osc('sine', hz(m) * 2.002, t, d, f); osc('sine', hz(m) * 3.01, t, .2, f); },
      ep(t, m, d, v = 1) { const g = env(t, .004, d * 1.4 + .2, .22 * v, B.mid); osc('sine', hz(m), t, d + .6, g); osc('sine', hz(m) * 4, t, .2, env(t, .002, .18, .05 * v, B.mid)); },
      plk(t, m, v = 1, b = .5, to = B.mid, bend = 0) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = .55 * v; s.buffer = pluck(m, b); s.connect(g).connect(to); if (bend) { s.detune.setValueAtTime(-bend, t); s.detune.linearRampToValueAtTime(0, t + .14); } s.start(t); },
      str(t, m, d, v = 1, to = m < 55 ? B.hl : B.hr) { const f = filt('lowpass', 2400 + v * 900, .4, env(t, .07, d, .1 * v, to, 1, .16)); for (const k of [-9, 0, 8]) vib(osc('sawtooth', hz(m), t, d, f, k), t, d, 9); },
      pizz(t, m, v = 1) { const f = filt('lowpass', 1500, 1, env(t, .003, .2, .5 * v, B.hl)); osc('triangle', hz(m), t, .25, f); },
      brs(t, m, d, v = 1, to = B.hall) { const f = filt('lowpass', 500, 1, env(t, .03, d, .17 * v, to, 1, .07)); f.frequency.linearRampToValueAtTime(900 + 2100 * v, t + .08); osc('sawtooth', hz(m), t, d, f, -4); osc('sawtooth', hz(m), t, d, f, 4); },
      sax(t, m, d, v = 1) { const f = filt('bandpass', 1100, .5, env(t, .025, d, .5 * v, B.mid, 1, .05)), o = osc('sawtooth', hz(m), t, d, f); vib(o, t, d, 22); osc('square', hz(m), t, d, f, 3); nz(t, .06, .05, 'bandpass', 2500, 1, B.mid); },
      flt(t, m, d, v = 1, breath = .05) { const g = env(t, .05, d, .2 * v, B.hall, 1, .09), o = osc('sine', hz(m), t, d, g); vib(o, t, d, 20); osc('triangle', hz(m) * 2, t, d, env(t, .05, d, .03 * v, B.hall, 1)); nz(t, d, breath * v, 'bandpass', hz(m) * 2, 3, B.hall); },
      hae(t, m, d, v = 1) { const f = filt('bandpass', 1500, .8, env(t, .05, d, .4 * v, B.hall, 1, .08)), o = osc('sawtooth', hz(m), t, d, f); o.frequency.setValueAtTime(hz(m - 1.2), t); o.frequency.linearRampToValueAtTime(hz(m), t + .12); vib(o, t + .1, d, 45, 5); },
      vox(t, m, d, v = 1, to = B.mid) { const e = env(t, .04, d, .55 * v, to, 1, .07), o = c.createGain(); for (const [f, q, g] of [[720, 7, 1], [1180, 9, .7], [2700, 10, .35]]) { const b = filt('bandpass', f, q, e), k = c.createGain(); k.gain.value = g; o.connect(k).connect(b); } const s = osc('sawtooth', hz(m), t, d, o); vib(s, t, d, 26, 5.6); },
      lead(t, m, d, v = 1) { const f = filt('lowpass', 3800, 1, env(t, .005, d, .12 * v, B.mid, 1, .05)); for (const k of [-12, 0, 12]) osc('sawtooth', hz(m), t, d, f, k); },
      pad(t, m, d, v = 1) { const f = filt('lowpass', 1300, .5, env(t, .15, d, .055 * v, m % 2 ? B.hl : B.hr, 1, .2)); for (const k of [-10, 10]) osc('sawtooth', hz(m), t, d, f, k); },
      timp(t, m, v = 1) { const o = osc('sine', hz(m) * 1.15, t, .9, env(t, .003, .9, .8 * v, B.hall)); o.frequency.exponentialRampToValueAtTime(hz(m), t + .06); nz(t, .04, .25 * v, 'lowpass', 700, 1, B.hall); },
      deong(t, v = 1) { const o = osc('sine', 130, t, .4, env(t, .003, .38, .9 * v, B.hall)); o.frequency.exponentialRampToValueAtTime(82, t + .1); nz(t, .03, .3 * v, 'lowpass', 1200, 1, B.mid); },
      deok(t, v = 1) { nz(t, .05, .6 * v, 'bandpass', 2300, 2, B.mid); osc('triangle', 520, t, .08, env(t, .001, .06, .35 * v, B.mid)); }
    };
    const r = { c, B }; for (const n in K) r[n] = (t, ...a) => { if (t >= from && t < to) K[n](t - from, ...a); };
    return r;
  }

  // 가락 만들기: 박마다 화음 음에 붙고 사이는 음계로 잇는다. 4마디 동기를 되풀이한다.
  function tune(seed, scale, chords, rhythm, lo, hi) {
    const r = rng(seed), pool = []; for (let m = lo; m <= hi; m++) if (scale.includes(m % 12)) pool.push(m);
    let i = pool.length >> 1; const motif = rhythm.map(p => p.map(() => Math.round((r() - .5) * 4.4)));
    return chords.map((ch, b) => { const k = b % rhythm.length; return rhythm[k].map(([at, d], n) => { i = Math.max(0, Math.min(pool.length - 1, i + motif[k][n] + (i > pool.length * .8 ? -1 : i < pool.length * .2 ? 1 : 0))); let m = pool[i]; if (at % 1 === 0 && d >= .5) { let bd = 99, bm = m; for (const q of pool) if (ch.some(x => x % 12 === q % 12) && Math.abs(q - m) < bd) { bd = Math.abs(q - m); bm = q; } m = bm; i = pool.indexOf(m); } return [at, d, m]; }); });
  }
  const maj = [0, 2, 4, 5, 7, 9, 11], tr = (s, k) => s.map(x => (x + k) % 12), rep = (a, n) => Array.from({ length: n }, (_, i) => a[i % a.length]);
  const tri = (r, q = 'M') => ({ M: [r, r + 4, r + 7], m: [r, r + 3, r + 7], 7: [r, r + 4, r + 10], M7: [r, r + 4, r + 7, r + 11], m7: [r, r + 3, r + 7, r + 10], 5: [r, r + 7, r + 12] })[q];
  const up = (m, lo) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };

  const rockBar = (k, t, b, ch, i, mel, hard) => {
    [0, 1.5, 2, 3.5].forEach(x => k.kick(t + x * b)); if (hard) for (let x = 0; x < 4; x += .25) if (x % 1) k.kick(t + x * b, .55);
    k.snare(t + b); k.snare(t + 3 * b); for (let x = 0; x < 4; x += .5) k.hat(t + x * b, x % 1 ? .7 : 1); if (i % 4 === 0) k.crash(t);
    const r = up(ch[0], 38); for (let x = 0; x < 4; x += .5) k.bass(t + x * b, up(ch[0], 28), b * .45);
    if (hard) for (let x = 0; x < 4; x += .25) k.egt(t + x * b, [r, r + 7], b * (x % 1 === 0 ? .22 : .12), x % 1 === 0 ? 1 : .6); else[[0, 1.4], [1.5, .9], [2.5, 1.4]].forEach(([x, d]) => k.egt(t + x * b, [r, r + 7, r + 12], b * d));
    if (i % 4 === 3)[3, 3.25, 3.5, 3.75].forEach((x, n) => k.tom(t + x * b, 50 - n * 3));
    if (mel) for (const [at, d, m] of mel) hard ? k.solo(t + at * b, m, d * b * .95) : k.vox(t + at * b, m, d * b * .95);
  };
  const orchBar = (k, t, b, ch, i, mel, big) => {
    const n = 4; for (const m of ch) { k.str(t, up(m, 48), b * n, .9); if (big) k.str(t, up(m, 60), b * n, .6); } k.str(t, up(ch[0], 36), b * n, 1.2);
    for (let x = 0; x < n; x += .5) k.str(t + x * b, up(ch[(x * 2) % ch.length], 60), b * .35, .5);
    for (const [at, d, m] of mel) { k.str(t + at * b, m, d * b, 1.5); if (big) k.str(t + at * b, m + 12, d * b, .9); if (i % 8 > 3) k.flt(t + at * b, m + 12, d * b, .7); }
    if (big) { ch.forEach(m => k.brs(t, up(m, 53), b * 1.7, .8)); ch.forEach(m => k.brs(t + 2 * b, up(m, 53), b * 1.7, .65)); k.timp(t, up(ch[0], 40)); k.timp(t + 2 * b, up(ch[0], 40), .7); if (i % 4 === 3)[3, 3.25, 3.5, 3.75].forEach(x => k.timp(t + x * b, up(ch[0], 40), .6)); if (i % 4 === 0) k.crash(t, .7); }
  };

  const R1 = [[[0, 1], [1, .5], [1.5, 1], [2.5, .5], [3, 1]], [[0, 1.5], [1.5, .5], [2, 2]], [[0, 1], [1, .5], [1.5, 1], [2.5, .5], [3, .5], [3.5, .5]], [[0, 3]]];
  const Rf = [[[0, .5], [.5, .5], [1, .5], [1.5, .5], [2, 1], [3, .5], [3.5, .5]], [[0, .5], [.75, .25], [1, 1], [2, .5], [2.5, .5], [3, 1]], [[0, .5], [.5, .5], [1, 1], [2, .5], [2.5, .5], [3, .5], [3.5, .5]], [[0, 1], [1, 2.5]]];

  const LIST = [
    { id: 'medley', name: '커튼을 바꿔라', sub: '록에서 오케스트라로', bpm: 132, bars: 28, build(k, b) {
      const C = [tri(57, 'm'), tri(53), tri(60), tri(55)], s = tr(maj, 0), M = tune(11, s, rep(C, 28), R1, 62, 79), segs = [];
      for (let i = 0; i < 28; i++) { const o = i >= 10 && i < 20, t = i * 4 * b; o ? orchBar(k, t, b, C[i % 4], i, M[i], i > 13) : rockBar(k, t, b, C[i % 4], i, i > 1 ? M[i] : null); }
      return [['rock', 0], ['orchestra', 40 * b], ['rock', 80 * b]]; } },
    { id: 'rock', name: '옥상 공연', genre: 'rock', bpm: 144, bars: 20, build(k, b) { const C = [tri(52, '5'), tri(60, '5'), tri(55, '5'), tri(50, '5')], M = tune(5, tr(maj, 7), rep(C, 20), R1, 62, 79); for (let i = 0; i < 20; i++) rockBar(k, i * 4 * b, b, C[i % 4], i, i > 3 ? M[i] : null); } },
    { id: 'orch', name: '아침의 행진', genre: 'orchestra', bpm: 104, bars: 16, build(k, b) { const C = [tri(60), tri(55), tri(57, 'm'), tri(53), tri(60), tri(53), tri(55), tri(60)], M = tune(23, tr(maj, 0), rep(C, 16), R1, 64, 81); for (let i = 0; i < 16; i++) orchBar(k, i * 4 * b, b, C[i % 8], i, M[i], i > 5); } },
    { id: 'jazz', name: '늦은 골목', genre: 'jazz', bpm: 128, bars: 20, build(k, b) {
      const C = [tri(50, 'm7'), tri(55, '7'), tri(48, 'M7'), tri(57, 'm7')], sw = x => x % 1 === .5 ? x + .16 : x, M = tune(31, tr(maj, 0), rep(C, 20), Rf, 60, 79);
      for (let i = 0; i < 20; i++) { const t = i * 4 * b, ch = C[i % 4], nx = C[(i + 1) % 4]; [0, 1, 1.5, 2, 3, 3.5].forEach(x => k.ride(t + sw(x) * b)); k.hat(t + b, .7); k.hat(t + 3 * b, .7); if (i % 2) k.snare(t + sw(2.5) * b, .3); k.kick(t, .4); const r = up(ch[0], 36);[r, r + (ch[1] - ch[0]), r + 7, up(nx[0], 36) + (i % 2 ? 1 : -1)].forEach((m, x) => k.upright(t + x * b, m, b)); [i % 2 ? .5 : 1, 2.5].forEach(x => ch.slice(1).forEach(m => k.pno(t + sw(x) * b, up(m, 58), b * .35, .55))); for (const [at, d, m] of M[i]) i % 8 < 4 ? k.sax(t + sw(at) * b, m - 5 < 58 ? m : m, d * b * .9) : k.brs(t + sw(at) * b, m, d * b * .8, 1, k.B.mid); } } },
    { id: 'edm', name: '새벽 두 시', genre: 'edm', bpm: 126, bars: 20, build(k, b) {
      const C = [tri(57, 'm'), tri(53), tri(60), tri(55)], M = tune(41, [9, 0, 2, 4, 7], rep(C, 20), Rf, 69, 86);
      for (let i = 0; i < 20; i++) { const t = i * 4 * b, ch = C[i % 4], br = i >= 8 && i < 12; for (let x = 0; x < 4; x++) { if (!br) { k.kick(t + x * b, 1.05); k.hat(t + (x + .5) * b, 1, 1); } if (!br) k.bass(t + (x + .5) * b, up(ch[0], 33), b * .35, 1.1); } if (!br) { k.clap(t + b); k.clap(t + 3 * b); } if (i === 11) for (let x = 0; x < 4; x += .25) k.snare(t + x * b, .2 + x * .15); ch.forEach(m => { k.pad(t, up(m, 57), 4 * b, br ? 1.6 : .8); if (!br && i > 3)[0, .75, 1.5, 2.5, 3.25].forEach(x => k.lead(t + x * b, up(m, 60), b * .3, .7)); }); if (i > 3) for (const [at, d, m] of M[i]) k.lead(t + at * b, m, d * b * .7, 1.1); } } },
    { id: 'hiphop', name: '골목 대장', genre: 'hiphop', bpm: 88, bars: 14, build(k, b) {
      const C = [tri(50, 'm7'), tri(58, 'M7'), tri(55, 'm7'), tri(57, 'm7')], r = rng(3);
      for (let i = 0; i < 14; i++) { const t = i * 4 * b, ch = C[i % 4], rt = up(ch[0], 31);[0, .75, 2.5].forEach(x => { k.kick(t + x * b, 1.1, 42); k.sub(t + x * b, rt, b * .9, .7); }); k.snare(t + b, 1.1); k.clap(t + 3 * b, 1.1); k.snare(t + 3 * b, .8); for (let x = 0; x < 4; x += .5) k.hat(t + (x % 1 ? x + .06 : x) * b); if (i % 2)[3.5, 3.625, 3.75, 3.875].forEach(x => k.hat(t + x * b, .6)); [0, 1.5, 2.75].forEach(x => ch.forEach(m => k.ep(t + x * b, up(m, 57), b * .8))); if (i > 1) for (let x = 0; x < 3.6; x += .25) if (r() > .28) k.vox(t + x * b, 50 + (r() * 5 | 0), b * .16, .9); } } },
    { id: 'pop', name: '사이다 한 병', genre: 'pop', bpm: 118, bars: 18, build(k, b) {
      const C = [tri(53), tri(55), tri(52, 'm'), tri(57, 'm')], M = tune(52, tr(maj, 0), rep(C, 18), Rf, 64, 79);
      for (let i = 0; i < 18; i++) { const t = i * 4 * b, ch = C[i % 4], r = up(ch[0], 36);[0, 1.5, 2, 3].forEach(x => k.kick(t + x * b)); k.clap(t + b); k.snare(t + b, .6); k.clap(t + 3 * b); k.snare(t + 3 * b, .6); for (let x = 0; x < 4; x += .25) k.hat(t + x * b, x % .5 ? .4 : .8);[0, .75, 1.5, 2, 2.75, 3.5].forEach((x, n) => k.bass(t + x * b, r + (n % 3 === 2 ? 12 : 0), b * .4)); for (let x = 0; x < 4; x += .5) k.plk(t + x * b, up(ch[(x * 2) % 3], 64), .6, .8, k.B.l); ch.forEach(m => k.pad(t, up(m, 60), 4 * b, .9)); if (i > 1) for (const [at, d, m] of M[i]) k.vox(t + at * b, m, d * b * .9); } } },
    { id: 'aco', name: '오후 네 시', genre: 'acoustic', bpm: 84, bars: 13, build(k, b) {
      const C = [tri(60), tri(55), tri(57, 'm'), tri(53)], M = tune(64, tr(maj, 0), rep(C, 13), R1, 60, 76);
      for (let i = 0; i < 13; i++) { const t = i * 4 * b, ch = C[i % 4], v = [up(ch[0], 43), up(ch[0], 52), up(ch[1], 55), up(ch[2], 59), up(ch[0], 64)];[0, 2, 3, 4, 3, 2, 4, 3].forEach((n, x) => k.plk(t + x * .5 * b, v[n], x ? .75 : 1.1, .6, k.B.l)); if (i > 3) { ch.forEach(m => k.pno(t, up(m, 60), b * 2, .45)); k.pno(t + 2 * b, up(ch[0], 48), b * 2, .5); } if (i > 6) k.str(t, up(ch[2], 48), 4 * b, 1); if (i > 0) for (const [at, d, m] of M[i]) k.vox(t + at * b, m, d * b * .95, .8, k.B.hall); } } },
    { id: 'funk', name: '반짝 바지', genre: 'funk', bpm: 110, bars: 16, build(k, b) {
      const C = [tri(52, 'm7'), tri(52, 'm7'), tri(57, '7'), tri(57, '7')], M = tune(77, tr(maj, 7), rep(C, 16), Rf, 60, 76);
      for (let i = 0; i < 16; i++) { const t = i * 4 * b, ch = C[i % 4], r = up(ch[0], 33);[0, 1.75, 2, 2.75].forEach(x => k.kick(t + x * b)); k.snare(t + b); k.snare(t + 3 * b); for (let x = 0; x < 4; x += .25) k.hat(t + x * b, x % .5 ? .5 : .9, x === 3.5 ? 1 : 0);[[0, 0], [.75, 0], [1, 12], [1.75, 10], [2, 0], [2.5, 7], [3, 10], [3.5, 12]].forEach(([x, m]) => k.bass(t + x * b, r + m, b * .22, 1.2)); [.25, .5, 1.25, 1.75, 2.25, 2.5, 3.25, 3.75].forEach(x => ch.slice(1).forEach(m => k.plk(t + x * b, up(m, 62), .4, .95, k.B.l))); if (i % 2)[0, .5, 2.75].forEach(x => ch.forEach(m => k.brs(t + x * b, up(m, 62), b * .22, 1.1, k.B.mid))); if (i > 3) for (const [at, d, m] of M[i]) i % 8 < 4 ? k.vox(t + at * b, m, d * b * .8) : k.sax(t + at * b, m, d * b * .8); } } },
    { id: 'metal', name: '강철 만두', genre: 'metal', bpm: 168, bars: 20, build(k, b) { const C = [tri(52, '5'), tri(52, '5'), tri(53, '5'), tri(55, '5')], M = tune(91, tr(maj, 0), rep(C, 20), Rf, 64, 86); for (let i = 0; i < 20; i++) rockBar(k, i * 4 * b, b, C[i % 4], i, i > 3 ? M[i] : null, 1); } },
    { id: 'gugak', name: '달맞이 장단', genre: 'gugak', bpm: 66, bars: 11, build(k, b) {
      const S = [2, 4, 7, 9, 0], C = [[50, 57], [55, 62], [57, 64], [50, 57]], e = b / 3, M = tune(17, S, rep(C, 11), [[[0, 1], [1, .67], [1.67, .33], [2, 1], [3, 1]], [[0, .67], [.67, .33], [1, 1], [2, 2]], [[0, 1], [1, 1], [2, .67], [2.67, .33], [3, 1]], [[0, 3]]], 62, 81), r = rng(9);
      for (let i = 0; i < 11; i++) { const t = i * 4 * b, ch = C[i % 4]; k.deong(t); k.deok(t, .8);[2, 5, 8, 11].forEach(x => k.deok(t + x * e, .55)); k.deok(t + 3 * e, .9); k.deong(t + 6 * e, .8); k.deok(t + 7 * e, .4); k.deok(t + 9 * e, .9); for (let x = 0; x < 12; x++) if (x % 3 === 0 || r() > .5) k.plk(t + x * e, up(S[(x * 2 + i) % 5], x % 3 ? 62 : 50), x % 3 ? .7 : 1.1, .7, k.B.l, x % 3 ? 0 : 90); for (const [at, d, m] of M[i]) { if (i > 1 && i % 8 < 5) k.hae(t + at * b, m, d * b * .95); if (i % 8 > 3) k.flt(t + at * b, m, d * b * .95, 1.2, .12); } } } }
  ];

  async function render(s) {
    const b = 60 / s.bpm, dur = s.bars * 4 * b + 2.2, CH = 3, n = Math.ceil(dur / CH), L = new Float32Array(dur * SR | 0), Rr = new Float32Array(L.length); let segs, next = 0;
    const work = async () => { while (next < n) { const i = next++, k = kit(i * CH, i * CH + CH, 4.6); segs = s.build(k, b); const o = await k.c.startRendering(), at = i * CH * SR; [L, Rr].forEach((d, c) => { const x = o.getChannelData(c); for (let j = 0, m = Math.min(x.length, d.length - at); j < m; j++) d[at + j] += x[j]; }); } };
    await Promise.all([work(), work(), work(), work()]);
    let e = 0; for (const v of L) e += v * v; const g = .17 / (Math.sqrt(e / L.length) || 1);
    const buf = new AudioBuffer({ length: L.length, numberOfChannels: 2, sampleRate: SR }); [L, Rr].forEach((d, c) => { for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g); buf.copyToChannel(d, c); });
    return { buf, segs: segs || [[s.genre, 0]] };
  }
  self.DEMOS = { LIST, render };
})();

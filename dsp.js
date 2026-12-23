// 소리 분석: 박자, 타점(킥/스네어/하이햇/베이스/중음/고음), 음량, 음높이.
// 페이지에서는 라이브러리로, 워커 안에서는 곡 전체 분석기로 동작한다. 입력은 항상 16kHz 모노.
(function (root) {
  const SR = 16000, N = 1024, HOP = 256, FPS = SR / HOP;
  const GROUPS = { kick: [30, 120], bass: [55, 260], mid: [260, 1100], lead: [1100, 3200], snare: [1500, 5000], hat: [5500, 7900] };
  const NAMES = Object.keys(GROUPS);
  const GAP = { kick: .16, bass: .14, mid: .11, lead: .11, snare: .17, hat: .08 };
  const SPEC = 20;

  function makeFFT(n) {
    const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; }
    const re = new Float32Array(n), im = new Float32Array(n), mag = new Float32Array(n / 2 + 1);
    return function (x, off, win) {
      const w = win.length;
      for (let i = 0; i < n; i++) { const j = rev[i]; re[i] = j < w ? (x[off + j] || 0) * win[j] : 0; im[i] = 0; }
      for (let s = 2; s <= n; s <<= 1) {
        const h = s >> 1, st = n / s;
        for (let i = 0; i < n; i += s) for (let j = 0, k = 0; j < h; j++, k += st) {
          const a = i + j, b = a + h, tr = re[b] * cos[k] + im[b] * sin[k], ti = im[b] * cos[k] - re[b] * sin[k];
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        }
      }
      for (let i = 0; i <= n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
      return mag;
    };
  }
  const hann = n => Float32Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n));
  const bin = f => Math.round(f * N / SR);

  // 한 프레임씩 특징을 뽑는다. 곡 분석과 마이크 듣기가 같이 쓴다.
  function framer() {
    const fft = makeFFT(N), win = hann(N), H = N / 2 + 1;
    const hist = [new Float32Array(H), new Float32Array(H), new Float32Array(H)]; let hi = 0;
    const edges = Array.from({ length: SPEC + 1 }, (_, i) => Math.max(i + 1, bin(45 * Math.pow(7800 / 45, i / SPEC))));
    return function (x, off) {
      const mag = fft(x, off, win), old = hist[(hi + 1) % 3], cur = hist[hi % 3], out = { flux: {}, lv: {}, spec: new Float32Array(SPEC) };
      hi++;
      for (let i = 0; i < H; i++) mag[i] /= N / 4;
      let all = 0; const lg = new Float32Array(H);
      for (let i = 1; i < H; i++) lg[i] = Math.log(1 + 400 * mag[i]);
      for (const g of NAMES) {
        const a = Math.max(1, bin(GROUPS[g][0])), b = bin(GROUPS[g][1]); let f = 0, e = 0;
        for (let i = a; i <= b; i++) { const d = lg[i] - old[i]; if (d > 0) f += d; e += mag[i] * mag[i]; }
        out.flux[g] = f / (b - a + 1); out.lv[g] = Math.sqrt(e); all += out.flux[g];
      }
      out.env = all;
      cur.set(lg);
      let e = 0; for (let i = 2; i < H; i++) e += mag[i] * mag[i]; out.lv.all = Math.sqrt(e);
      const pk = (lo, hi2) => { let m = 0, k = 0; for (let i = bin(lo); i <= bin(hi2); i++) { const v = mag[i] + .5 * mag[Math.min(H - 1, 2 * i)]; if (v > m) { m = v; k = i; } } return k * SR / N; };
      out.pl = Math.max(0, Math.min(1, Math.log2(pk(250, 2000) / 250 + 1e-9) / 3));
      out.pb = Math.max(0, Math.min(1, Math.log2(pk(45, 260) / 45 + 1e-9) / 2.5));
      for (let s = 0; s < SPEC; s++) { let m = 0; for (let i = edges[s]; i <= Math.max(edges[s], edges[s + 1] - 1); i++) m = Math.max(m, mag[i]); out.spec[s] = Math.log(1 + 120 * m * (1 + s * .25)); }
      return out;
    };
  }
  const pct = (a, p) => { const step = Math.max(1, a.length / 4000 | 0), b = []; for (let i = 0; i < a.length; i += step) b.push(a[i]); b.sort((x, y) => x - y); return b[Math.min(b.length - 1, b.length * p | 0)] || 0; };

  function peaks(f, g) {
    const n = f.length, W = 28, ev = [], pre = new Float64Array(n + 1), top = pct(f, .985) || 1e-6;
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + f[i];
    let last = -9;
    for (let i = 1; i < n - 1; i++) {
      const a = Math.max(0, i - W), b = Math.min(n, i + W), mean = (pre[b] - pre[a]) / (b - a);
      if (f[i] < mean * 1.45 + top * .1 || f[i] < f[i - 1] || f[i] <= f[i + 1]) continue;
      const t = (i * HOP + N * .55) / SR, v = Math.min(1, f[i] / top);
      if (t - last < GAP[g]) { const e = ev[ev.length - 1]; if (e && v > e.v * 1.5) { e.t = t; e.v = v; last = t; } continue; }
      ev.push({ t, v }); last = t;
    }
    return ev;
  }

  function beatTrack(env) {
    const n = env.length; if (n < 200) return { bpm: 100, beats: [] };
    const e = new Float32Array(n); let m = 0, s = 0;
    for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - 20); j < Math.min(n, i + 20); j++) { a += env[j]; c++; } e[i] = Math.max(0, env[i] - a / c); }
    for (const v of e) m += v; m /= n; for (const v of e) s += (v - m) ** 2; s = Math.sqrt(s / n) || 1;
    let best = 0, lag = 36; const L = [];
    for (let l = 18; l <= 78; l++) { let a = 0; for (let i = l; i < n; i++) a += e[i] * e[i - l]; L[l] = a / (n - l); }
    for (let l = 19; l <= 77; l++) { const w = Math.exp(-.5 * (Math.log2(l / (FPS * 60 / 112)) / .75) ** 2), v = (L[l] + .5 * (L[Math.min(78, 2 * l)] || 0)) * w; if (v > best) { best = v; lag = l; } }
    const a = L[lag - 1], b = L[lag], c = L[lag + 1], d = a - 2 * b + c, fl = lag + (d ? Math.max(-.5, Math.min(.5, .5 * (a - c) / d)) : 0);
    const C = new Float32Array(n), P = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      let bv = 0, bp = -1;
      for (let j = Math.round(i - 1.8 * fl); j <= Math.round(i - .55 * fl); j++) { if (j < 0) continue; const v = C[j] - 60 * Math.log((i - j) / fl) ** 2; if (v > bv) { bv = v; bp = j; } }
      C[i] = e[i] / s + bv; P[i] = bp;
    }
    let i = n - 1, bv = -1; for (let j = Math.max(0, n - 78); j < n; j++) if (C[j] > bv) { bv = C[j]; i = j; }
    const beats = []; while (i >= 0) { beats.push((i * HOP + N * .55) / SR); i = P[i]; }
    return { bpm: 60 * FPS / fl, beats: beats.reverse() };
  }

  function analyze(x, progress) {
    const n = Math.max(2, Math.floor((x.length - N) / HOP) + 1), fr = framer(), F = {}, V = {}, q = {};
    for (const g of NAMES) F[g] = new Float32Array(n);
    for (const g of [...NAMES, 'all']) V[g] = new Float32Array(n);
    const env = new Float32Array(n), pl = new Uint8Array(n), pb = new Uint8Array(n), sp = new Float32Array(n * SPEC);
    for (let i = 0; i < n; i++) {
      const o = fr(x, i * HOP);
      for (const g of NAMES) { F[g][i] = o.flux[g]; V[g][i] = o.lv[g]; }
      V.all[i] = o.lv.all; env[i] = o.env; pl[i] = o.pl * 255; pb[i] = o.pb * 255; sp.set(o.spec, i * SPEC);
      if (progress && i % 2000 === 0) progress(i / n);
    }
    const ev = {}; for (const g of NAMES) ev[g] = peaks(F[g], g);
    for (const g in V) { const top = Math.max(pct(V[g], .97), pct(V.all, .97) * .04, 1e-5); q[g] = Uint8Array.from(V[g], v => Math.min(255, 255 * Math.pow(v / top, .7))); }
    const st = pct(sp, .97) || 1, spec = Uint8Array.from(sp, v => Math.min(255, 235 * v / st));
    const b = beatTrack(env);
    return { n, lv: q, pl, pb, spec, ev, bpm: b.bpm, beats: b.beats, dur: x.length / SR };
  }

  // 시간 t에 대한 조회. 곡 전체 분석 결과와 마이크 분석이 같은 모양을 갖는다.
  class Track {
    constructor(a) { Object.assign(this, a); this.cap = a.cap || 0; }
    idx(t) { let i = Math.round((t * SR - N * .5) / HOP); i = Math.max(0, Math.min(this.n - 1, i)); return this.cap ? i % this.cap : i; }
    level(g, t) { return this.lv[g][this.idx(t)] / 255; }
    pitch(t) { return this.pl[this.idx(t)] / 255; }
    low(t) { return this.pb[this.idx(t)] / 255; }
    band(s, t) { return this.spec[this.idx(t) * SPEC + s] / 255; }
    find(l, t) { let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m].t <= t) a = m + 1; else b = m; } return a - 1; }
    // since: 마지막 타점 뒤 흐른 시간, until: 다음 타점까지 남은 시간, k: 몇 번째 타점인지
    hit(g, t) { const l = this.ev[g], k = this.find(l, t), a = l[k], b = l[k + 1]; return { since: a ? t - a.t : 9, until: b ? b.t - t : 9, v: a ? a.v : 0, nv: b ? b.v : 0, k: k + (this.shift && this.shift[g] || 0), t: a ? a.t : 0 }; }
    beat(t) {
      const b = this.beats; let lo = 0, hi = b.length; while (lo < hi) { const m = lo + hi >> 1; if (b[m] <= t) lo = m + 1; else hi = m; }
      const per = 60 / (this.bpm || 100), i = lo - 1;
      if (i < 0) { const a = (t - (b[0] || 0)) / per; return a; }
      if (i >= b.length - 1) return i + (t - b[i]) / per;
      return i + (t - b[i]) / (b[i + 1] - b[i]);
    }
  }

  // 마이크용: 샘플이 들어오는 대로 분석을 이어 붙인다.
  class Live extends Track {
    constructor() {
      const cap = 2048, lv = {}, ev = {}; for (const g of [...NAMES, 'all']) lv[g] = new Uint8Array(cap); for (const g of NAMES) ev[g] = [];
      super({ n: 1, cap, lv, ev, pl: new Uint8Array(cap), pb: new Uint8Array(cap), spec: new Uint8Array(cap * SPEC), bpm: 100, beats: [], dur: Infinity });
      this.live = true; this.shift = {}; this.fr = framer(); this.buf = new Float32Array(SR * 12); this.w = 0; this.done = 0; this.top = {}; this.mean = {}; this.prev = {}; this.env = new Float32Array(600); this.stop = 1e-3; this.count = 0;
      this.lin = new Float32Array(N);
    }
    get now() { return this.w / SR; }
    push(s) {
      const B = this.buf.length; for (let i = 0; i < s.length; i++) this.buf[(this.w + i) % B] = s[i]; this.w += s.length;
      while (this.done + N <= this.w) {
        for (let i = 0; i < N; i++) this.lin[i] = this.buf[(this.done + i) % B];
        const o = this.fr(this.lin, 0), i = this.count % this.cap, t = (this.done + N * .8) / SR;
        const quiet = o.lv.all < .0025;
        for (const g of [...NAMES, 'all']) { this.top[g] = Math.max((this.top[g] || .004) * .9994, o.lv[g], .003); this.lv[g][i] = quiet ? 0 : Math.min(255, 255 * Math.pow(o.lv[g] / this.top[g], .8)); }
        for (const g of NAMES) {
          const f = o.flux[g], m = this.mean[g] ?? f, l = this.ev[g], key = g + 'T'; this.top[key] = Math.max((this.top[key] || .3) * .9992, f);
          if (!quiet && f > m * 1.6 + this.top[key] * .14 && f > (this.prev[g] || 0) && (!l.length || t - l[l.length - 1].t > GAP[g] * 1.15)) { l.push({ t, v: Math.min(1, f / this.top[key]) }); if (l.length > 300) { l.splice(0, 100); this.shift[g] = (this.shift[g] || 0) + 100; } }
          this.mean[g] = m * .96 + f * .04; this.prev[g] = f;
        }
        this.pl[i] = o.pl * 255; this.pb[i] = o.pb * 255; for (const v of o.spec) this.stop = Math.max(this.stop, v); this.stop *= .9998;
        for (let s2 = 0; s2 < SPEC; s2++) this.spec[i * SPEC + s2] = quiet ? 0 : Math.min(255, 235 * o.spec[s2] / this.stop);
        this.env.copyWithin(0, 1); this.env[599] = quiet ? 0 : o.env;
        this.done += HOP; this.count++; this.n = this.count;
        if (this.count > 260 && this.count % 90 === 0) {
          const b = beatTrack(this.env), off = this.done / SR - 600 / FPS, bb = b.beats.map(v => v + off).filter(v => v > 0), p = 60 / b.bpm;
          if (bb.length > 2) { this.bpm = b.bpm; let l = bb[bb.length - 1]; for (let k = 0; k < 8; k++) bb.push(l += p); const base = Math.round(this.beatBase(bb[0], p)); this.base = base; this.beats = bb; }
        }
      }
    }
    beatBase(t) { return this.beats.length ? super.beat(t) + (this.base || 0) : 0; }
    beat(t) { return super.beat(t) + (this.base || 0); }
    recent(sec) { const n = Math.min(this.w, sec * SR | 0), B = this.buf.length, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = this.buf[(this.w - n + i) % B]; return o; }
  }

  root.DSP = { SR, SPEC, FPS, makeFFT, hann, analyze, Track, Live };
  if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage) {
    self.onmessage = e => { const r = analyze(e.data, p => self.postMessage({ p })); self.postMessage({ r }); };
  }
})(typeof self !== 'undefined' ? self : globalThis);

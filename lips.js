// 립싱크: 가사 시간표(LRCLIB, 키 불필요)가 있으면 음절마다 모음에 맞는 입 모양을,
// 없으면 노랫소리에서 목소리만 추려 입을 움직인다. 가사 글자는 화면에 내보내거나 저장하지 않는다.
(function () {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // [벌림 0~1, 너비 -1(오므림)~1(옆으로)]
  const V = { a: [1, .2], ae: [.68, .55], eo: [.82, -.1], o: [.62, -.8], u: [.42, -1], eu: [.34, .5], i: [.38, 1], x: [.6, 0] };
  const JUNG = ['a', 'ae', 'a', 'ae', 'eo', 'ae', 'eo', 'ae', 'o', 'a', 'ae', 'ae', 'o', 'u', 'eo', 'ae', 'i', 'u', 'eu', 'i', 'i'];
  const KANA = { a: 'あかさたなはまやらわがざだばぱぁゃゎ', i: 'いきしちにひみりぎじぢびぴぃ', u: 'うくすつぬふむゆるぐずづぶぷぅゅ', ae: 'えけせてねへめれげぜでべぺぇ', o: 'おこそとのほもよろをごぞどぼぽぉょ' };
  function sounds(w) {
    const out = []; w = w.toLowerCase();
    for (const m of w.matchAll(/[가-힣]|[ぁ-ゖ]|[ァ-ヶ]|[ーっッ]|[一-龥]|[a-zà-ÿ']+/g)) {
      const s = m[0], c = s.charCodeAt(0);
      if (c >= 0xac00 && c <= 0xd7a3) { const n = c - 0xac00; out.push([V[JUNG[(n / 28 | 0) % 21]], [6, 7, 8, 17].includes(n / 588 | 0)]); }
      else if (/[ーっッ]/.test(s)) continue;
      else if (c >= 0x3041 && c <= 0x30f6) { const h = String.fromCharCode(c > 0x30a0 ? c - 96 : c), k = Object.keys(KANA).find(k => KANA[k].includes(h)); if (/[ぁぃぅぇぉゃゅょゎ]/.test(h) && out.length) out[out.length - 1][0] = V[k || 'x']; else out.push([V[k || 'x'], /[まみむめもばびぶべぼぱぴぷぺぽ]/.test(h)]); }
      else if (c >= 0x4e00) out.push([V.x, false], [V.a, false]);
      else { const t = s.length > 2 ? s.replace(/e$/, '') : s, g = [...t.matchAll(/([^aeiouy]*)(a[iy]?|e[aeiy]?|i[e]?|o[aouwiy]?|u[ei]?|y)/g)]; if (!g.length) out.push([V.x, false]); for (const [, k, v] of g) out.push([V[/^(ee|ea|ie|i|y|ey|ei)$/.test(v) ? 'i' : /^(oo|ou|ow|u|ue|ui)$/.test(v) ? 'u' : v[0] === 'o' ? 'o' : v[0] === 'e' ? 'ae' : 'a'], /[mbp]$/.test(k)]); }
    }
    return out;
  }
  // 단어를 시작~끝 시간 안에 음절로 나눈다. 마지막 음절은 길게 끈다
  function spread(out, words, end) {
    words.forEach(([text, t], i) => {
      const s = sounds(text); if (!s.length) return; const e = Math.max(t + .08, i + 1 < words.length ? words[i + 1][1] : end), step = Math.min((e - t) / s.length, .34);
      s.forEach(([v, lip], k) => out.push({ t: t + k * step, e: k === s.length - 1 ? Math.min(e, t + k * step + 2.6) : t + (k + 1) * step, v, lip }));
    });
  }
  function parse(d) {
    const out = [];
    if (d.lyricsfile && /\n {2}words:/.test(d.lyricsfile)) {
      for (const b of d.lyricsfile.split(/\n- text: /).slice(1)) {
        const end = +(b.match(/\n {2}end_ms: (\d+)/) || [])[1] / 1000, st = +(b.match(/\n {2}start_ms: (\d+)/) || [])[1] / 1000, w = [...b.matchAll(/\n {2}- text: (.*)\n {4}start_ms: (\d+)/g)].map(m => [m[1], m[2] / 1000]);
        if (w.length) spread(out, w, end || w[w.length - 1][1] + .5); else if (st >= 0) line(out, b.split('\n')[0], st, end || st + 4);
      }
    }
    if (!out.length && d.syncedLyrics) { const l = [...d.syncedLyrics.matchAll(/\[(\d+):([\d.]+)\] ?(.*)/g)].map(m => [m[1] * 60 + +m[2], m[3]]); l.forEach(([t, x], i) => line(out, x, t, l[i + 1]?.[0] ?? t + 4)); }
    return out.sort((a, b) => a.t - b.t);
  }
  function line(out, x, t, e) { const w = x.split(/\s+/).filter(Boolean), n = w.map(v => sounds(v).length), all = n.reduce((a, b) => a + b, 0); if (!all) return; const step = Math.min((e - t) * .92 / all, .36); let k = 0; spread(out, w.map((v, i) => { const r = [v, t + k * step]; k += n[i]; return r; }), Math.min(e, t + all * step + .25)); }

  const memo = {};
  function lyrics(title, artist, sec) {
    if (!title || !artist) return Promise.resolve(null); const key = title + '|' + artist + '|' + Math.round(sec);
    return memo[key] ||= (async () => {
      const T = title.replace(/\s*[\[(](feat|with|prod)[^\])]*[\])]/i, ''), q = o => 'https://lrclib.net/api/' + o, one = async u => { const r = await fetch(u); return r.ok ? r.json() : null; }, good = d => d && Math.abs(d.duration - sec) < 3.5 && (d.syncedLyrics || d.lyricsfile);
      let d = await one(q('get?' + new URLSearchParams({ track_name: T, artist_name: artist, duration: Math.round(sec) }))).catch(() => null);
      if (!good(d)) { const l = await one(q('search?' + new URLSearchParams({ track_name: T, artist_name: artist }))).catch(() => null) || []; d = l.filter(good).sort((a, b) => !!b.hasWordSync - !!a.hasWordSync || Math.abs(a.duration - sec) - Math.abs(b.duration - sec))[0]; }
      const s = d && parse(d); return s && s.length > 5 ? { s, sec: d.duration, word: !!d.hasWordSync } : null;
    })().catch(() => null);
  }
  // 시간 t의 입 모양 [벌림, 너비]
  function shape(L, t) {
    const l = L.s; let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m].t <= t) a = m + 1; else b = m; } const s = l[a - 1], n = l[a]; if (!s || t > s.e + .12) return [0, 0];
    const u = t - s.t, left = s.e - t, up = clamp(u / (s.lip ? .11 : .06) - (s.lip ? .45 : 0) + (s.lip ? 0 : .35)), tail = n && n.t - s.e < .05 ? clamp(.45 + left / .09 * .55) : clamp((left + .1) / .16); return [s.v[0] * Math.min(up, tail), s.v[1]];
  }

  // 목소리 추리기: 노래는 대개 가운데에 있으므로 좌우 차이를 빼고, 짧은 타악 소리를 눌러 음절 크기를 얻는다
  const N = 1024, HOP = 256, lo = 200 * N / 16000 | 0, hi = 3600 * N / 16000 | 0;
  async function voiceEnv(L, R) {
    const fft = DSP.makeFFT(N), win = DSP.hann(N), n = Math.max(1, ((L.length - N) / HOP | 0) + 1), e = new Float32Array(n), M = new Float32Array(L.length), S = R && new Float32Array(L.length); for (let i = 0; i < L.length; i++) { M[i] = R ? (L[i] + R[i]) / 2 : L[i]; if (R) S[i] = (L[i] - R[i]) / 2; }
    const H = [0, 1, 2, 3].map(() => new Float32Array(hi + 1));
    for (let i = 0; i < n; i++) {
      const c = H[i & 3]; c.set(fft(M, i * HOP, win).subarray(0, hi + 1)); if (R) { const s = fft(S, i * HOP, win); for (let k = lo; k <= hi; k++) c[k] = Math.max(0, c[k] - 1.2 * s[k]); }
      let v = 0; for (let k = lo; k <= hi; k++) { const q = Math.min(c[k], H[(i + 3) & 3][k] * 1.6, H[(i + 1) & 3][k] * 2.6 + 1e-9); v += q * q; } e[Math.max(0, i - 1)] = Math.sqrt(v);
      if (i % 700 === 699) await new Promise(r => setTimeout(r));
    }
    return e;
  }
  // 크기를 음절 단위의 벌림으로: 절대 크기와 앞뒤 0.4초 안의 굴곡을 섞는다
  function mouth(e, gate) {
    const n = e.length, st = [...e].sort((a, b) => a - b), top = st[n * .93 | 0] || 1e-6, o = new Float32Array(n), W = 24;
    for (let i = 0; i < n; i++) { let a = 1e9, b = 0; for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k++) { if (e[k] < a) a = e[k]; if (e[k] > b) b = e[k]; } const abs = clamp(e[i] / top), rel = b > 0 ? (e[i] - a) / (b - a + top * .08) : 0; o[i] = clamp((abs * .5 + rel * .65) * clamp(abs * 5 - .4)) * (gate ? gate(i / DSP.FPS) : 1); }
    return o;
  }
  // 소리 조각의 '노래하는 목소리' 점수와, 그것을 시간별 여닫이로 바꾸는 함수. 기준값은 보컬이 분리된 곡 35토막으로 맞췄다
  const sung = s => s[24] + s[25] + s[26] + s[31] + s[233] + s[249] + s[250] + s[0] * .6;
  const LO = .008;
  function gate(p, dt, reach = 2) { const q = [...p].sort((a, b) => a - b)[p.length * .85 | 0] || 0, top = Math.min(.02, Math.max(q * .6, LO * 2)), g = p.map(v => clamp((v - LO) / (top - LO))), m = g.map((_, i) => Math.max(...g.slice(Math.max(0, i - reach), i + reach + 1))); return t => { const i = (t - .49) / dt, a = clamp(Math.floor(i), 0, m.length - 1), b = Math.min(m.length - 1, a + 1); return m[a] + (m[b] - m[a]) * clamp(i - a); }; }
  self.LIPS = { sung, gate, open: v => clamp((v - LO) / .012), lyrics, parse, shape, sounds, voiceEnv, mouth };
})();

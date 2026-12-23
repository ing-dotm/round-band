// 전곡 재생: 유튜브·애플뮤직은 소리 데이터를 주지 않으므로 소리는 그쪽 플레이어가 내고,
// 캐릭터는 미리듣기에서 분석한 박자와 타점을 마디 단위로 되풀이해 재생 위치에 맞춰 연주한다.
(function () {
  // grid: 노래의 박자 눈금(시각 t에 b번째 박, 간격 per). 미리듣기의 박들을 이 눈금 위에 얹어 되풀이한다
  class Loop extends DSP.Track {
    constructor(tr) {
      super(tr); this.src = tr; const b = tr.beats.length > 5 ? tr.beats : Array.from({ length: Math.max(6, tr.dur * 2 | 0) }, (_, i) => i * .5), bars = Math.floor((b.length - 3) / 16) * 16 || Math.floor((b.length - 2) / 4) * 4; this.nb = Math.max(1, bars); this.bs = b.slice(1, this.nb + 2); this.a = this.bs[0]; this.len = this.bs[this.nb] - this.a; this.base = this.len / this.nb; this.grid = { t: 0, b: 0, per: this.base }; this.taps = [];
      this.per = {}; for (const g in tr.ev) this.per[g] = tr.find(tr.ev[g], this.a + this.len) - tr.find(tr.ev[g], this.a);
    }
    beat(t) { const g = this.grid; return g.b + (t - g.t) / g.per; }
    map(t) { const f = this.beat(t), n = Math.floor(f / this.nb), k = f - n * this.nb, i = Math.min(this.nb - 1, k | 0); return [this.bs[i] + (this.bs[i + 1] - this.bs[i]) * (k - i), n]; }
    level(g, t) { return this.src.level(g, this.map(t)[0]); }
    pitch(t) { return this.src.pitch(this.map(t)[0]); }
    low(t) { return this.src.low(this.map(t)[0]); }
    band(s, t) { return this.src.band(s, this.map(t)[0]); }
    hit(g, t) { const [p, n] = this.map(t), h = this.src.hit(g, p), r = this.grid.per / this.base; return { ...h, since: h.since * r, until: h.until * r, k: h.k + n * this.per[g] }; }
    // 두 배·절반 빠르기는 같은 박자로 본다
    near(p) { while (p > this.base * 1.42) p /= 2; while (p < this.base * .71) p *= 2; return p; }
    set(t, per, ease = 1) { const f = this.beat(t), d = f - Math.round(f); this.grid = { t, b: f - d * ease, per }; }
    // 사용자가 두드리면 가장 가까운 박을 그 순간으로 옮긴다. 네 번 이상이면 빠르기도 맞춘다
    tap(t) {
      const l = this.taps; if (l.length && (t - l[l.length - 1] > 2 || t < l[l.length - 1])) l.length = 0; l.push(t); if (l.length > 12) l.shift();
      this.set(t, l.length > 3 ? this.near((t - l[0]) / (l.length - 1)) : this.grid.per); return l.length;
    }
    get tempo() { return 60 / this.grid.per; }
    // 귀(마이크)로 들은 박들에 직선을 맞춰 눈금을 따라가게 한다. 박이 고르지 않거나 한 번만 튀면 무시한다
    follow(ts, bpm) {
      const n = ts.length; if (n < 5) return; const p = 60 / bpm, k = [0]; for (let i = 1; i < n; i++) k.push(k[i - 1] + Math.max(1, Math.round((ts[i] - ts[i - 1]) / p)));
      const mk = k.reduce((a, b) => a + b) / n, mt = ts.reduce((a, b) => a + b) / n; let x = 0, y = 0; k.forEach((v, i) => { x += (v - mk) * (ts[i] - mt); y += (v - mk) ** 2; }); const fit = x / y, err = Math.sqrt(k.reduce((a, v, i) => a + (ts[i] - mt - (v - mk) * fit) ** 2, 0) / n); if (!(fit > .2) || err > fit * .12) return;
      const per = fit, t = mt + (k[n - 1] - mk) * fit;
      const f = this.beat(t), d = f - Math.round(f), far = Math.abs(d) > .22 || Math.abs(per / this.grid.per - 1) > .06; if (this.locked && far && (this.odd = (this.odd || 0) + 1) < 3) return; this.odd = 0;
      if (!this.locked || far) this.set(t, per); else this.set(t, this.grid.per + (per - this.grid.per) * .5, .6); this.locked = true;
    }
  }
  const script = (src, ready) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onerror = () => no(Error('플레이어를 불러오지 못했어요. 인터넷 연결을 확인해 주세요')); if (!ready) s.onload = ok; else ready(ok); document.head.append(s); });
  // 플레이어가 띄엄띄엄 알려 주는 위치를 매끄럽게 잇는다
  function clock(read) { let raw = -1, base = 0, t0 = 0, run = false, off = 0; return { run(v) { base = this.time(); t0 = performance.now(); run = v; }, set(t) { base = t; t0 = performance.now(); raw = -1; }, time() { const v = read(); const est = base + (run ? (performance.now() - t0) / 1000 : 0); if (v !== raw) { raw = v; const e = v - est; if (Math.abs(e) > .45 || !run) { base = v; } else base = est + e * .12; t0 = performance.now(); return base; } return est; } }; }

  let api, yt;
  async function youtube(id, on) {
    await (api ||= script('https://www.youtube.com/iframe_api', ok => { window.onYouTubeIframeAPIReady = ok; }).catch(e => { api = null; throw e; }));
    const box = document.getElementById('tv'); box.hidden = false; box.className = ''; yt?.destroy(); const d = document.createElement('div'); box.replaceChildren(d); let p; const ck = clock(() => p?.getCurrentTime?.() || 0);
    await new Promise((ok, no) => { p = yt = new YT.Player(d, { videoId: id, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: { onReady: ok, onError: e => { const m = Error(e.data === 101 || e.data === 150 ? '이 영상은 다른 사이트에서 틀 수 없게 막혀 있어요. 다른 영상으로 해 주세요' : '영상을 열지 못했어요. 링크를 확인해 주세요'); no(m); on('error', m); }, onStateChange: e => { if (e.data === 1) { ck.run(true); on('play'); } if (e.data === 2 || e.data === 3) { ck.run(false); if (e.data === 2) on('pause'); } if (e.data === 0) { ck.run(false); on('end'); } } } }); });
    return { video: true, play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: t => { ck.set(t); p.seekTo(t, true); }, time: () => ck.time(), dur: () => p.getDuration() || 0, volume: v => p.setVolume(v * 100), close() { try { p.destroy(); } catch { } if (yt === p) yt = null; box.hidden = true; } };
  }
  // 스포티파이 공식 임베드: 키 없이 쓰고 재생 위치를 알려 준다. 전곡은 스포티파이에 로그인한 사람만 나온다
  let spApi;
  async function spotify(sg, on) {
    const api = await (spApi ||= new Promise((ok, no) => { window.onSpotifyIframeApiReady = ok; script('https://open.spotify.com/embed/iframe-api/v1').catch(no); setTimeout(() => no(Error('스포티파이 플레이어가 응답하지 않아요. 잠시 뒤 다시 해 주세요')), 15000); }).catch(e => { spApi = null; throw e; }));
    const box = document.getElementById('tv'), d = document.createElement('div'); box.replaceChildren(d); box.className = 'sp'; box.hidden = false;
    let pos = 0, len = 0, was = null, open = true, told = false; const ck = clock(() => pos), c = await new Promise(ok => api.createController(d, { uri: 'spotify:track:' + sg.sp, width: '100%', height: 152 }, ok));
    c.addListener('playback_update', e => {
      if (!open) return; const v = e.data, near = len && pos > len - 2.5; if (v.duration) len = v.duration / 1000; const run = !v.isPaused && !v.isBuffering;
      if (v.isPaused && near && was) { was = false; ck.run(false); pos = 0; return on('end'); }
      if (v.isPaused && was && !told && pos > 28 && pos < 31 && len > 40) { told = true; on('error', Error('30초에서 멈췄다면 플레이어에서 스포티파이에 로그인해 주세요')); }
      pos = v.position / 1000; if (run !== was) { was = run; ck.run(run); on(run ? 'play' : 'pause'); }
      if (run && !told && len && len < 31 && sg.ms > 40000) { told = true; on('error', Error('30초만 나와요. 플레이어에서 스포티파이에 로그인하면 전곡이 나와요')); }
    });
    return { play: () => pos > .3 ? c.resume() : c.play(), pause: () => c.pause(), seek: t => { ck.set(t); c.seek(t); }, time: () => ck.time(), dur: () => len || sg.ms / 1000 || 0, volume() { }, close() { open = false; try { c.destroy(); } catch { } box.replaceChildren(); box.className = ''; box.hidden = true; } };
  }
  // 애플 퍼가기 플레이어: 개발자 토큰 없이 구독자가 로그인해 전곡을 듣는다. 재생 상태를 알려 주지 않아, 플레이어를 누른 순간(초점 이동)을 알아채 시작한다
  function embed(sg, on) {
    const box = document.getElementById('tv'), f = document.createElement('iframe'); f.allow = 'autoplay *; encrypted-media *; fullscreen *; clipboard-write'; f.title = '애플뮤직 플레이어'; f.src = `https://embed.music.apple.com/${CONFIG.country || 'kr'}/song/${sg.id}`; box.replaceChildren(f); box.className = 'am'; box.hidden = false;
    let base = 0, t0 = 0, run = false, timer; const spy = setInterval(() => { if (document.activeElement === f) { f.blur(); window.focus(); on('tap'); } }, 120); const len = sg.ms / 1000 || 240, time = () => base + (run ? (performance.now() - t0) / 1000 : 0), set = (t, r) => { base = t; t0 = performance.now(); run = r; clearTimeout(timer); if (r) timer = setTimeout(() => { base = 0; run = false; on('pause'); }, (len - t) * 1000); };
    return { manual: true, play(wait = 0) { set(time() - wait, true); on('play'); }, pause() { set(time(), false); }, seek(t) { set(t, run); }, time: () => Math.max(0, time()), dur: () => len, volume() { }, close() { clearInterval(spy); clearTimeout(timer); box.replaceChildren(); box.className = ''; box.hidden = true; } };
  }
  let mk;
  async function apple(sg, on) {
    mk ||= (async () => { await script('https://js-cdn.music.apple.com/musickit/v3/musickit.js', ok => document.addEventListener('musickitloaded', ok, { once: true })); return MusicKit.configure({ developerToken: CONFIG.appleToken, app: { name: 'Round Band', build: '1' } }); })().catch(e => { mk = null; throw e; });
    const m = await mk; if (!m.isAuthorized) await m.authorize(); const sf = m.storefrontId || 'kr'; let id = String(sg.id);
    // 검색은 미국·일본 목록이라 사용자 나라의 같은 곡으로 바꾼다
    try { const r = await m.api.music(`/v1/catalog/${sf}/songs`, { 'filter[equivalents]': id }); id = r.data.data[0]?.id || id; } catch { }
    const ck = clock(() => m.currentPlaybackTime || 0); let open = true;
    const st = ({ state: s }) => { if (!open) return; const S = MusicKit.PlaybackStates; if (s === S.playing) { ck.run(true); on('play'); } else if (s === S.paused || s === S.stopped) { ck.run(false); on('pause'); } else if (s === S.completed || s === S.ended) { ck.run(false); on('end'); } else ck.run(false); };
    m.addEventListener('playbackStateDidChange', st); await m.setQueue({ song: id });
    return { play: () => m.play(), pause: () => m.pause(), seek: t => { ck.set(t); return m.seekToTime(t); }, time: () => ck.time(), dur: () => m.currentPlaybackDuration || sg.ms / 1000 || 0, volume: v => { m.volume = v; }, close() { open = false; m.removeEventListener('playbackStateDidChange', st); m.stop(); } };
  }
  self.PLAYERS = { Loop, open: (sg, on) => sg.yt ? youtube(sg.yt, on) : sg.sp ? spotify(sg, on) : sg.full === 'em' ? embed(sg, on) : apple(sg, on), spId: s => (s.match(/(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?track\/|spotify:track:)(\w{22})/) || [])[1], ytId: s => (s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/) || [])[1] };
})();

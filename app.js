{
const $ = i => document.getElementById(i), { clamp, mix, pulse, hash } = CAST, G = SETS.ALL;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ───────── 장르별 단원 구성: [앞줄, 가운데, 뒷줄]. ? 는 노래(목소리)가 들릴 때만 나온다
const LINE = {
  rock: [['eguitar', 'vocal', 'bass'], [], ['keys', 'drums', 'eguitar2']],
  metal: [['eguitar', 'vocal', 'eguitar2'], [], ['bass', 'drums', 'bass2']],
  pop: [['dancer', 'vocal', 'dancer2'], [], ['eguitar', 'keys', 'drums', 'bass']],
  acoustic: [['piano', '?vocal', 'aguitar'], [], ['cello', 'violin', 'aguitar2']],
  jazz: [['piano', '?vocal', 'sax'], [], ['dbass', 'drums', 'trumpet', 'trombone']],
  funk: [['eguitar', '?vocal', 'bass'], [], ['keys', 'drums', 'sax', 'trumpet']],
  hiphop: [['?rapper', '?rapper2', 'dancer'], [], ['bass', 'dj', 'pads']],
  edm: [['dancer', '?vocal', 'dancer2'], [], ['keys', 'dj', 'pads']],
  orchestra: [['violin', 'violin2', 'conductor', 'viola', 'cello'], ['harp', 'flute', '?vocal', 'clarinet', 'dbass'], ['horn', 'trumpet', 'timpani', 'trombone', 'horn2']],
  gugak: [['gayageum', '?pansori', 'janggu'], [], ['haegeum', 'daegeum', 'buk', 'haegeum2']]
};
const GUEST = { violin: [186, 184, 185], sax: [192], trumpet: [182, 180], flute: [191], piano: [148], cello: [188], aguitar: [138], keys: [150, 153] };

// ───────── 소리
let ac, gain, src = null, song = null, songs = [], playing = false, startAt = 0, pos = 0, live = null, mic = null, manual = 'auto', token = 0;
const audio = () => { if (!ac) { ac = new (window.AudioContext || webkitAudioContext)(); gain = ac.createGain(); gain.gain.value = $('vol').value ** 1.5; gain.connect(ac.destination); } try { navigator.audioSession.type = live || ear ? 'play-and-record' : 'playback'; } catch { } ac.resume(); return ac; };
let ext = null, hold = 0, ear = null; const dur = () => ext ? ext.dur() || 1 : song?.buf?.duration || 1;
const now = () => live ? liveT : ext ? playing ? ext.time() : pos : playing ? clamp(ac.currentTime - startAt - (ac.outputLatency || ac.baseLatency || 0), 0, song.buf.duration) : pos;
const say = t => { $('msg').textContent = t; };
function halt() { if (src) { src.onended = null; try { src.stop(); } catch { } src = null; } }
function start(at) {
  if (ext) { audio(); if (ext.manual) hold = 0; if (ext.video && $('desk').className === 'off') screen(true); pos = at; if (Math.abs(ext.time() - at) > .5) ext.seek(at); Promise.resolve(ext.play()).catch(() => say('플레이어의 재생 버튼을 눌러 주세요')); return; }
  halt(); audio(); src = ac.createBufferSource(); src.buffer = song.buf; src.connect(gain); pos = at; startAt = ac.currentTime - at; playing = true; src.start(0, at);
  src.onended = () => { if (playing && !live) next(); }; icon(); describe();
}
function pause() { pos = now(); playing = false; if (ext) ext.pause(); halt(); icon(); }
function leave() { ext?.close(); ext = null; $('tap').hidden = $('scr').hidden = $('ear').hidden = true; $('desk').className = ''; }
// 플레이어 화면 켜고 끄기. 유튜브는 영상을 숨긴 채 소리만 트는 것을 허용하지 않아, 끄면 재생도 멈춘다
function screen(on) {
  $('desk').className = (on ? 'on' : 'off') + (ext?.video ? '' : ' wide'); $('scr').textContent = on ? '화면 끄기' : '화면 켜기'; $('scr').setAttribute('aria-pressed', !on);
  if (!on && ext?.video && playing) { pause(); hold = performance.now() + 7000; say('화면을 다시 켜면 이어서 나와요'); return true; }
}
function icon() { $('play').innerHTML = playing || live ? '<svg viewBox="0 0 26 26"><rect x="3" y="2" width="7" height="22" rx="2"/><rect x="16" y="2" width="7" height="22" rx="2"/></svg>' : '<svg viewBox="0 0 26 26"><path d="M6 3.5v19a1.5 1.5 0 0 0 2.3 1.2l14-9.5a1.5 1.5 0 0 0 0-2.4l-14-9.5A1.5 1.5 0 0 0 6 3.5z"/></svg>'; $('play').setAttribute('aria-label', playing ? '일시정지' : live ? '마이크 끄기' : '재생'); }
function next() { pos = 0; playing = false; halt(); leave(); const i = songs.indexOf(song); open(songs[(i + 1) % songs.length], true); }

const worker = data => new Promise((ok, no) => { let w; const here = () => setTimeout(() => ok(DSP.analyze(data))); try { w = new Worker('dsp.js'); } catch { return here(); } w.onmessage = e => { if (e.data.r) { ok(e.data.r); w.terminate(); } }; w.onerror = () => { w.terminate(); here(); }; w.postMessage(data); });
async function mono(buf) { const o = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000), n = o.createBufferSource(); n.buffer = buf; n.connect(o.destination); n.start(); return (await o.startRendering()).getChannelData(0); }

// ───────── 파일 태그(ID3v2)에서 제목·가수·장르 읽기. 옛 한글 태그(EUC-KR)도 처리
function tags(b) {
  const u = new Uint8Array(b), o = {}; if (u[0] !== 73 || u[1] !== 68 || u[2] !== 51) return o; const v = u[3], ss = i => u[i] << 21 | u[i + 1] << 14 | u[i + 2] << 7 | u[i + 3], end = Math.min(u.length, 10 + ss(6)); let i = 10;
  while (i + 10 < end && v > 2) { const id = String.fromCharCode(...u.subarray(i, i + 4)), n = v === 4 ? ss(i + 4) : u[i + 4] * 2 ** 24 + (u[i + 5] << 16 | u[i + 6] << 8 | u[i + 7]); if (!/^[A-Z0-9]{4}$/.test(id) || n < 1) break; if (['TIT2', 'TPE1', 'TCON'].includes(id) && i + 10 + n <= u.length) { const e = u[i + 10], d = u.subarray(i + 11, i + 10 + n), dec = e === 1 ? 'utf-16' : e === 2 ? 'utf-16be' : e === 3 ? 'utf-8' : d.some(x => x > 127) ? 'euc-kr' : 'latin1'; try { o[id] = new TextDecoder(dec).decode(d).split('\0')[0].trim(); } catch { } } i += 10 + n; }
  return o;
}
const HINT = [['metal', /metal|메탈|^\(?9\)?$/i], ['orchestra', /classic|orchestr|symphon|클래식|교향|관현악|협주곡|^\(?32\)?$/i], ['gugak', /gugak|국악|판소리|민요|산조|아리랑/i], ['jazz', /jazz|blues|재즈|블루스|^\(?8\)?$/i], ['hiphop', /hip.?hop|rap\b|힙합|랩|^\(?(7|15)\)?$/i], ['edm', /edm|electro|house|techno|trance|dubstep|일렉트로|^\(?(18|31|52)\)?$/i], ['funk', /funk|disco|reggae|디스코|레게|^\(?(4|5|16)\)?$/i], ['acoustic', /acoustic|folk|country|ballad|발라드|포크|어쿠스틱|인디|singer|^\(?(2|80)\)?$/i], ['rock', /rock|ロック|alternative|얼터|punk|록\b|락\b|밴드|^\(?17\)?$/i], ['pop', /pop|r&b|soul|ポップ|dance|댄스|아이돌|가요|^\(?(3|13)\)?$/i]];
const hint = t => t && (HINT.find(h => h[1].test(t)) || [])[0];

// ───────── 곡 열기: 먼저 띄엄띄엄 들어 무대를 정하고, 연주하는 동안 끝까지 마저 듣는다
const voice = s => clamp((s[24] + s[25] + s[26] + s[31] + s[233] + s[249] + s[250] + s[0] * .6 - .012) / .05);
function judge(list, sg) { const r = AI.scores(AI.mean(list)); if (sg.hint) r[sg.hint] += 1.1; return r; }
async function open(sg, auto) {
  const my = ++token; hold = 0; if (live) stopMic(); halt(); leave(); if (!sg.full) earOff(); else if (ear) earFresh(); else if (auto && earWanted()) earOn(); playing = false; pos = 0; song = sg; if (manual !== 'auto') { manual = 'auto'; $('pick').value = 'auto'; } $('title').textContent = sg.name; draw_list(); icon();
  try {
    if (!sg.ready) {
      if (sg.demo) { say('연습곡을 만들고 있어요…'); sg.job ||= DEMOS.render(sg.demo); const r = await sg.job; sg.buf = r.buf; sg.segs = r.segs; sg.track = new DSP.Track(await worker(await mono(r.buf))); sg.voice = null; sg.hasVoice = !['jazz', 'edm'].includes(sg.demo.genre); }
      else if (sg.full && !sg.url) { say('비슷한 분위기로 박자를 준비하고 있어요…'); const g = hint(sg.genre) || hint(sg.name) || 'pop', d = DEMOS.LIST.find(d => d.genre === g), r = await DEMOS.render(d); sg.segs = [[g, 0]]; sg.hasVoice = true; sg.track = new DSP.Track(await worker(await mono(r.buf))); sg.guess = true; }
      else {
        say('노래를 여는 중이에요…'); let raw; if (sg.url) { const r = await fetch(sg.url).catch(() => null); if (!r?.ok) throw Error('미리듣기를 받아 오지 못했어요. 잠시 뒤 다시 골라 주세요'); raw = await r.arrayBuffer(); } else raw = await sg.file.arrayBuffer(); const t = sg.url ? {} : tags(raw.slice(0, 400000)); if (t.TIT2) { sg.name = t.TIT2 + (t.TPE1 ? ` – ${t.TPE1}` : ''); if (my === token) $('title').textContent = sg.name; } sg.hint = hint(sg.genre) || hint(t.TCON) || hint(sg.name);
        try { sg.buf = await audio().decodeAudioData(raw); } catch { throw Error('이 파일은 브라우저가 읽지 못해요. MP3나 WAV로 바꿔서 열어 주세요'); }
        if (my !== token) return; say('어떤 악기가 있는지 귀 기울이는 중이에요…'); const x = await mono(sg.buf), job = worker(x), D = x.length - AI.PATCH;
        try { const st = [...Array.from({ length: 12 }, (_, i) => D * (.04 + .92 * i / 11)), ...[2, 7, 12, 17].map(v => Math.min(D, v * 16000))].map(v => Math.max(0, v | 0)), q = await AI.listen(x, st), a = judge(q.slice(0, 12), sg), b = judge(q.slice(12), sg); for (const k in a) a[k] += b[k]; const g = AI.best(a); sg.segs = [[g, 0]]; sg.hasVoice = q.map(voice).sort((a, b) => a - b)[10] > .3; sg.x = x; }
        catch (e) { console.warn(e); sg.segs = [[sg.hint || 'rock', 0]]; sg.hasVoice = true; sg.deaf = true; }
        sg.track = new DSP.Track(await job);
      }
      if (sg.buf && !sg.demo) sing(sg, sg.buf, sg.url ? sg.x : null);
      if (sg.title) LIPS.lyrics(sg.title, sg.artist, sg.ms / 1000).then(l => { if (l) { sg.ly = l; sg.hasVoice = true; } });
      if (sg.full) { sg.track = new PLAYERS.Loop(sg.track); sg.segs = [[sg.segs[0][0], 0]]; sg.x = null; sg.buf = null; }
      sg.ready = true; draw_list();
    }
  } catch (e) { if (my === token) { hold = performance.now() + 7000; say(e.message || '노래를 열지 못했어요'); songs = songs.filter(s => s !== sg); const back = songs.find(s => s.ready); if (back) { song = back; $('title').textContent = back.name; } draw_list(); wave(); } return; }
  if (my !== token) return;
  if (sg.full) {
    say('플레이어를 여는 중이에요…'); $('desk').className = sg.yt ? 'on' : 'on wide'; if (sg.full === 'am') $('desk').className = ''; let e; try { e = await PLAYERS.open(sg, (ev, err) => { if (my !== token || (ext && ext !== e)) return; if (ev === 'tap') return tapped(e || ext); if (ev === 'play') { playing = true; icon(); describe(); if (!e?.manual) relyric(sg, e); } if (ev === 'pause') { pos = e ? e.time() : 0; playing = false; icon(); } if (ev === 'end') next(); if (ev === 'error') { hold = performance.now() + 9000; say(err.message); } }); } catch (x) { if (my === token) { hold = performance.now() + 9000; say(x?.message || '전곡 재생을 시작하지 못했어요'); $('desk').className = ''; $('tv').hidden = true; } return; }
    if (my !== token) return e.close(); ext = e; ext.volume(+$('vol').value); earUI(); $('scr').hidden = sg.full === 'am'; $('scr').textContent = '화면 끄기'; $('scr').setAttribute('aria-pressed', 'false'); wave(); if (ext.manual) { hold = performance.now() + 6e5; say('플레이어에서 노래를 틀면 다 같이 연주를 시작해요'); } else if (auto) { start(0); setTimeout(() => { if (ext === e && !playing) { hold = performance.now() + 6000; say(sg.yt || sg.sp ? '플레이어의 재생 버튼을 눌러 주세요' : '재생 버튼을 한 번 더 눌러 주세요'); } }, 2500); } else describe(); return;
  }
  wave(); if (auto) start(0); describe(); if (sg.x) deep(sg);
}
// 목소리만 추려 입 움직임을 만든다. 먼저 크기로, 이어서 '노래하는 중인지'까지 가려 다시 만든다
async function sing(sg, buf, x) {
  try {
    const o = new OfflineAudioContext(2, Math.ceil(buf.duration * 16000), 16000), n = o.createBufferSource(); n.buffer = buf; n.connect(o.destination); n.start(); const b = await o.startRendering(); sg.env = await LIPS.voiceEnv(b.getChannelData(0), buf.numberOfChannels > 1 ? b.getChannelData(1) : null); if (!sg.vox) sg.vox = LIPS.mouth(sg.env, sg.gate);
    if (!x) return; const p = []; for (let i = 0; i + AI.PATCH <= x.length; i += 4800 * 6) { p.push(...(await AI.listen(x, [0, 1, 2, 3, 4, 5].map(k => i + k * 4800).filter(v => v + AI.PATCH <= x.length))).map(LIPS.sung)); await new Promise(r => setTimeout(r, 15)); } if (p.length > 3) sg.vox = LIPS.mouth(sg.env, LIPS.gate(p, .3));
  } catch (e) { console.warn(e); }
}
// 영상 길이가 음원과 다르면(뮤직비디오 등) 그 길이에 맞는 가사 시간표를 다시 찾는다
function relyric(sg, e) { if (!e || sg.lyFor) return; const d = e.dur(); if (d < 45) return; sg.lyFor = d; if (Math.abs(d - (sg.ly?.sec || sg.ms / 1000)) > 3.5) { sg.ly = null; LIPS.lyrics(sg.title, sg.artist, d).then(l => { sg.ly = l; if (l) sg.hasVoice = true; }); } }
async function deep(sg) {
  const x = sg.x; sg.x = null; const n = Math.max(1, Math.floor(x.length / AI.PATCH)), all = [];
  try { for (let i = 0; i < n; i += 6) { all.push(...await AI.listen(x, Array.from({ length: Math.min(6, n - i) }, (_, k) => (i + k) * AI.PATCH))); await new Promise(r => setTimeout(r, 25)); } } catch { return; }
  const sec = AI.PATCH / 16000, whole = judge(all, sg), main = AI.best(whole), K = AI.GENRES;
  sg.voice = all.map((_, i) => Math.max(...all.slice(Math.max(0, i - 1), i + 2).map(voice))); sg.sec = sec; if (!sg.url) { sg.gate = LIPS.gate(all.map(LIPS.sung), sec, 1); if (sg.env) sg.vox = LIPS.mouth(sg.env, sg.gate); } sg.hasVoice = !!sg.ly || sg.voice.filter(v => v > .35).length > Math.max(4, n * .1);
  // 장르 흐름: 잠깐 흔들리는 것은 무시하고 오래 이어지는 변화만 장면 전환으로 본다(비터비)
  const Z = all.map((_, i) => { const r = AI.scores(AI.mean(all.slice(Math.max(0, i - 4), i + 5))); return K.map(g => r[g] * .75 + whole[g] * .25 + (g === main ? .35 : 0)); }); const cost = 20; let S = Z[0].slice(); const back = [];
  for (let i = 1; i < n; i++) { let b = 0; for (let k = 1; k < K.length; k++) if (S[k] > S[b]) b = k; const f = [], N = S.map((v, k) => { const stay = v >= S[b] - cost; f.push(stay ? k : b); return (stay ? v : S[b] - cost) + Z[i][k]; }); back.push(f); S = N; }
  let k = S.indexOf(Math.max(...S)); const path = [k]; for (let i = n - 2; i >= 0; i--) { k = back[i][k]; path.unshift(k); }
  const segs = []; path.forEach((g, i) => { if (!i || g !== path[i - 1]) segs.push([K[g], i * sec]); }); sg.segs = segs;
  // 게스트: 원래 편성에 없는 악기가 또렷이 들리는 구간
  sg.guests = []; for (const role in GUEST) { const p = all.map(s => Math.max(...GUEST[role].map(i => s[i]))); let on = -1, last = -99; for (let i = 0; i <= n; i++) { const v = i < n ? (p[i] + (p[i - 1] || 0) + (p[i + 1] || 0)) / 3 : 0; if (v > .13) { if (on < 0) on = i; last = i; } else if (on >= 0 && (i - last > 9 || i === n)) { if (last - on >= 3) sg.guests.push([role, Math.max(0, on - 2) * sec, (last + 3) * sec]); on = -1; } } }
  if (sg === song) { wave(); describe(); }
}
const segAt = t => { if (manual !== 'auto') return manual; if (live) return live.genre; const s = song?.segs || [['rock', 0]]; let g = s[0][0]; for (const [k, a] of s) if (t >= a - .4) g = k; return g; };

// ───────── 마이크: 방에서 나오는 노래를 듣고 바로 반응
let liveT = 0;
// 마이크 소리를 16kHz로 줄여 흘려 넣는다
function capture(a, st, push) {
  const n = a.createMediaStreamSource(st), p = a.createScriptProcessor(2048, 1, 1), mute = a.createGain(); mute.gain.value = 0; n.connect(p); p.connect(mute).connect(a.destination); let ph = 0; const R = a.sampleRate / 16000;
  p.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0), o = []; while (ph < d.length) { const w = Math.max(1, Math.round(R)); let v = 0; for (let k = 0; k < w; k++) v += d[Math.min(d.length - 1, (ph | 0) + k)]; o.push(v / w); ph += R; } ph -= d.length; push(o); };
  return { st, p, n };
}
const MICOPT = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };

// ───────── 귀: 전곡은 소리 데이터를 못 받으므로, 스피커에서 나는 노래를 마이크로 들어 시작·박자·타점·목소리를 맞춘다
const earWanted = () => { try { return localStorage.ear !== '0'; } catch { return true; } };
const earFresh = () => { Object.assign(ear, { L: new DSP.Live(), t: 0, ref: .01, heard: 0, quiet: 0, on0: -1, music: 0, sung: 0, good: 0, hot: 0, seen: 0 }); };
const earOK = () => ear && ear.music > .25 && performance.now() - ear.heard < 700 && ear.L.now > 2;
function earUI() { const b = $('ear'); b.hidden = !ext; b.textContent = ear ? '듣기 끄기' : '듣기 켜기'; b.setAttribute('aria-pressed', !!ear); $('tap').hidden = !ext || !!ear; }
async function earOn() {
  if (ear || !navigator.mediaDevices?.getUserMedia) return; const E = ear = {}; earFresh(); const a = audio();
  try { E.st = await navigator.mediaDevices.getUserMedia(MICOPT); } catch (e) { if (ear === E) ear = null; audio(); if (ext) { earUI(); hold = performance.now() + 7000; say('마이크 없이 해 볼게요. 박자가 어긋나면 박자 맞추기를 두드려 주세요'); } return; }
  if (ear !== E) return E.st.getTracks().forEach(t => t.stop());
  E.io = capture(a, E.st, o => {
    if (ear !== E) return; E.L.push(o); E.t0 = performance.now(); let e = 0; for (const v of o) e += v * v; e = Math.sqrt(e / o.length); E.ref = Math.max(E.ref * .9993, e, .01); const ms = performance.now();
    if (e > Math.max(.0025, E.ref * .07)) { if (ms - E.heard > 700) E.on0 = E.L.now - o.length / 16000; E.heard = ms; }
  }); earUI(); earLoop(E);
}
function earOff() { if (!ear) return; const E = ear; ear = null; E.st?.getTracks().forEach(t => t.stop()); E.io?.p.disconnect(); E.io?.n.disconnect(); try { navigator.audioSession.type = 'playback'; } catch { } }
async function earLoop(E) {
  while (ear === E) {
    await new Promise(r => setTimeout(r, 420)); if (ear !== E || !ext) continue; const L = E.L, loud = performance.now() - E.heard < 500, sg = song;
    if (loud && L.now > 1.1) { let q; try { [q] = await AI.listen(L.recent(1), [0]); } catch { q = null; } if (ear !== E || E.L !== L) continue; const m = q ? q[132] + q[137] * .5 : 1; E.music += (Math.min(1, m) - E.music) * .4; E.sung += ((q ? LIPS.open(LIPS.sung(q)) : 1) - E.sung) * .65; E.hot = m > .3 ? E.hot + 1 : 0; } else E.hot = 0;
    if (!ext) continue;
    if (ext.manual) {
      const since = L.now - E.on0;
      // 눌러서 시작한 뒤 첫 소리가 들린 순간을 노래의 처음으로 삼는다
      if (playing && ext.tapAt && E.on0 >= 0 && loud && !ext.fixed && E.hot) { ext.fixed = true; if (performance.now() - ext.tapAt < 12000 && since < 10) ext.seek(since + .05); hold = 0; describe(); }
      if (!playing && E.hot > 1) { if (pos < 1.5) pos = Math.min(since, 6) + .05; ext.fixed = true; hold = 0; ext.seek(pos); ext.play(); }
      if (playing) { if (earOK()) E.good++; else if (E.good > 6 && performance.now() - E.heard > 1500) { ext.pause(); pos = Math.max(0, ext.time() - 1.5); ext.seek(pos); playing = false; E.good = 0; icon(); } }
    }
    if (playing && earOK() && L.beats.length > 6 && L.count !== E.seen && sg.track.follow) { E.seen = L.count; const n = L.now + (performance.now() - E.t0) / 1000, p = ext.time(); sg.track.follow(L.beats.filter(b => b < L.now && b > L.now - 6).map(b => p - (n - b) - .03), L.bpm); }
  }
}
// 플레이어(애플뮤직)를 누른 순간. 귀가 듣고 있으면 멈춤은 귀가 판단한다
function tapped(e) {
  if (!e?.manual) return; const ms = performance.now(); if (!playing) { e.tapAt = ms; e.fixed = false; e.seek(pos); hold = 0; e.play(.9); } else if (!earOK() && ms - (e.tapAt || 0) > 2500) { pause(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && ext?.manual && playing && !earOK() && performance.now() - (ext.tapAt || 0) < 6000) { pause(); pos = 0; ext.seek(0); } });
async function startMic() {
  if (playing) pause(); halt(); leave(); earOff(); ++token;
  if (!navigator.mediaDevices?.getUserMedia) return say('이 화면에서는 마이크를 쓸 수 없어요. 노래 파일을 열어 주세요');
  let st; try { navigator.audioSession.type = 'play-and-record'; } catch { } try { st = await navigator.mediaDevices.getUserMedia(MICOPT); } catch (e) { return say(e.name === 'NotFoundError' ? '마이크를 찾지 못했어요. 노래 파일을 열어 주세요' : '마이크를 쓸 수 없어요. 방금 허용했다면 한 번 더 눌러 보고, 안 되면 노래 파일을 열어 주세요'); }
  const g0 = curG || 'rock'; live = new DSP.Live(); live.genre = g0; live.voice = 0; live.id = Math.random() * 1e6 | 0; liveT = 0; 
  mic = capture(audio(), st, o => live?.push(o)); $('mic').setAttribute('aria-pressed', 'true'); $('mic').textContent = '마이크 끄기'; $('title').textContent = '방에서 나는 노래'; say('스피커로 노래를 틀어 주세요. 듣고 있어요'); icon(); wave(); listenLoop(live);
}
function stopMic() { mic?.st.getTracks().forEach(t => t.stop()); mic?.p.disconnect(); mic?.n.disconnect(); mic = live = null; $('mic').setAttribute('aria-pressed', 'false'); $('mic').textContent = '마이크'; $('title').textContent = song.name; icon(); describe(); wave(); }
async function listenLoop(L) {
  let avg = null, same = 0, cand = null;
  while (live === L) {
    await new Promise(r => setTimeout(r, 1500)); if (live !== L) return; const x = L.recent(3.2); let e = 0; for (const v of x) e += v * v; if (x.length < 32000 || Math.sqrt(e / x.length) < .002) continue;
    let q; try { q = await AI.listen(x, [0, 1, 2].map(i => Math.max(0, (x.length - AI.PATCH) * i / 2 | 0))); } catch { say('악기 알아듣기가 안 돼요. 무대를 직접 골라 주세요'); return; }
    if (live !== L) return; const m = AI.mean(q); L.voice = Math.max(...q.map(voice)); L.vAvg = (L.vAvg ?? L.voice) * .85 + L.voice * .15; avg = avg ? avg.map((v, i) => v * .78 + m[i] * .22) : m;
    if (m[132] < .15) { say('노랫소리가 또렷하지 않아요. 소리를 조금 키워 주세요'); continue; }
    const r = AI.scores(avg), g = AI.best(r); if (g !== L.genre && r[g] > r[L.genre] + .15) { same = cand === g ? same + 1 : 1; cand = g; if (same >= (L.sure ? 3 : 1)) { L.genre = g; same = 0; } } else same = 0; L.sure = true; describe();
  }
}

// ───────── 단원들
let cast = [], W = 1280, H = 720, F = 400, scale = 1, dpr = 1, curG = null, curKey = '', uid = 0;
const cv = $('view'), cx = cv.getContext('2d'), decks = {}; let deck = null, old = null, flip = 1;
const base = k => k.replace(/\d$/, '');
function people(g, t) {
  const v = live ? (live.vAvg ?? 1) > .25 : song ? song.hasVoice !== false && !(g === 'orchestra' && song.demo) : true, rows = LINE[g].map(r => r.filter(k => k[0] !== '?' || v).map(k => k.replace('?', '')));
  if (g === 'hiphop' && !v) rows[0] = ['dancer', 'dancer2'];
  if (!live && song?.guests && !['orchestra', 'gugak'].includes(g)) { const has = rows.flat().map(base); let n = 0; for (const [r, a, b] of song.guests) if (t >= a && t <= b && !has.includes(r) && n < 2) { (H > W ? rows[1] : rows[0]).push(r); has.push(r); n++; } }
  return rows;
}
function place(rows) {
  const tall = H > W * 1.05, y = tall ? [H - 60, H - (H - F) * .4, F + (H - F) * .24] : [H - 32, F + (H - F) * .55, F + (H - F) * .17], full = rows[1].length > 2, sc = tall ? full ? [1.0, .94, .9] : [1.32, 1.12, 1.0] : full ? [1.02, .92, .84] : [1.2, 1.0, .94], out = [];
  rows.forEach((r, i) => { if (!r.length) return; const w = r.map(k => k.startsWith('conductor') ? 1.1 : (CAST.R[base(k)].wide || 1)), sum = w.reduce((a, b) => a + b, 0), u = Math.min(i ? 262 : 258, (W - Math.min(170, W * .15)) / (sum + (full && i === 1 ? .6 : 0))); let x = W / 2 - u * sum / 2 + (full && i === 1 ? u * .3 : 0); r.forEach((k, j) => { x += u * w[j] / 2; out.push({ k, x, y: y[i] + (i === 0 && r.length > 4 && k !== 'conductor' ? -Math.abs(j - (r.length - 1) / 2) * 10 : 0), s: sc[i] * Math.min(1, u / 128) }); x += u * w[j] / 2; }); });
  return out;
}
function cue(force) {
  const t = now(), g = segAt(t), rows = people(g, t), seed = live ? live.id : song ? song.name : '처음', key = g + '|' + seed + '|' + rows.map(r => r.join()).join('/'); if (key === curKey && !force) return;
  const gs = g + '|' + seed, change = gs !== cue.gs; cue.gs = gs; curKey = key; const first = !cast.length, spots = place(rows), keep = new Set(); let d = first ? 0 : 0;
  const fresh = spots.filter(p => !cast.some(c => c.k === p.k && !c.out)).length;
  for (const p of spots) {
    let c = cast.find(c => c.k === p.k && !c.out); keep.add(p.k);
    if (c) { if (change) { c.next = CAST.dress(p.k, g, seed); c.turn = 1; } }
    else { const side = p.x < W / 2 ? -1 : 1; c = { k: p.k, base: base(p.k), id: ++uid, x: first ? p.x : W / 2 + side * (W / 2 + 150), y: p.y, s: p.s, look: CAST.dress(p.k, g, seed), act: 0, step: 0, tilt: 0, head: 0, hx: 0, hy: 0, dip: 0, squash: 0, jump: 0, spin: 1, turn: 0, blink: 0, gx: 0, gy: 0, excite: 0, wave: 0, wait: first ? 0 : (fresh > 2 ? .9 : .1) + d++ * .12 }; c.sig = CAST.R[c.base].sig; c.pluck = c.base === 'dbass' && g === 'jazz'; cast.push(c); }
    if (c.look.nick && cast.some(o => o !== c && !o.out && (o.next || o.look).nick === (c.next || c.look).nick)) { const used = cast.map(o => (o.next || o.look).nick); (c.next || c.look).nick = CAST.NICK.find(n => !used.includes(n)) || (c.next || c.look).nick; }
    c.tx = p.x; c.ty = p.y; c.ts = p.s; if (first || force) { c.x = p.x; c.y = p.y; c.s = p.s; }
  }
  cast.filter(c => !keep.has(c.k) && !c.out).forEach((c, i) => { c.out = 1; c.wait = i * .06; c.tx = c.x < W / 2 ? -170 : W + 170; c.ty = c.y; c.ts = c.s; });
  if (g !== curG) { curG = g; old = deck; deck = backdrop(g); flip = old && !calm.matches ? 0 : 1; document.body.style.setProperty('--dock', G[g].dock); }
  describe();
}
function backdrop(g) { const k = g + cv.width + 'x' + cv.height; if (!decks[k]) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const q = o.getContext('2d'); q.scale(scale, scale); SETS.paint(q, g, W, H, F); const ks = Object.keys(decks); if (ks.length > 4) delete decks[ks[0]]; decks[k] = o; } return decks[k]; }
function describe() { if (!curG || performance.now() < hold) return; const n = cast.filter(c => !c.out).length, by = manual !== 'auto' ? '직접 고름' : live ? '마이크로 듣는 중' : song?.guess ? '박자 버튼으로 맞춰 주세요' : song?.deaf ? '장르를 못 알아들어 임시로 정함' : ''; if (live && !live.sure) return; if (!live && !song?.ready) return; say(`${G[curG].ko} ${n}명${by ? ' · ' + by : ''}`); if (playing || live) return; if (!pos) say(`${G[curG].ko} ${n}명 준비 완료. 재생을 눌러 주세요`); }

// ───────── 매 프레임
const quiet = { since: 9, until: 9, v: 0, nv: 0, k: 0, t: 0 }, still = new DSP.Track({ n: 1, lv: Object.fromEntries('kick bass mid lead snare hat all'.split(' ').map(k => [k, new Uint8Array(1)])), pl: new Uint8Array([120]), pb: new Uint8Array([120]), spec: new Uint8Array(DSP.SPEC), ev: Object.fromEntries('kick bass mid lead snare hat'.split(' ').map(k => [k, []])), bpm: 80, beats: [], dur: 1 });
let sang = 0, prev = 0, idle = 0, bits = [], bubble = null, star = null, starT = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; idle += dt;
  if (live) { liveT += dt; const e = live.now - .04 - liveT; liveT += Math.abs(e) > .3 ? e : e * .08; }
  cue(); if (ear) { ear.t += dt; const e = ear.L.now - .04 - ear.t; ear.t += Math.abs(e) > .3 ? e : e * .08; }
  const on = playing || !!live, E = on && ext && earOK(), T = !on ? still : live || (E ? ear.L : song.track), at = on ? now() : idle, t = E ? ear.t : at, hits = {}; for (const g of ['kick', 'snare', 'hat', 'bass', 'mid', 'lead']) hits[g] = on ? T.hit(g, t) : quiet; hits.all = hits.mid;
  const beat = E ? song.track.beat(at) : T.beat(t), lv = {}; for (const g of ['kick', 'bass', 'mid', 'lead', 'snare', 'hat', 'all']) lv[g] = on ? T.level(g, t) : 0;
  const s = { T, t, beat, H: hits, lv, play: on, kick: on ? pulse(hits.kick, .22) : 0 }, mv = G[curG].move * (calm.matches ? .35 : 1), slow = curG === 'orchestra' || curG === 'gugak' ? .5 : 1;
  // 입: 가사 시간표가 있으면 음절대로, 없으면 추려 낸 목소리대로. 귀로 들을 때는 실제로 노래하는지로 한 번 더 거른다
  let lip = 0, wide = 0;
  if (on) {
    const hear = E || live, i = hear ? 0 : (((song.track.map ? song.track.map(at)[0] : at) * 16000 - 512) / 256 | 0);
    if (hear) { let a = 1, b = 0; const v = T.level('mid', t); for (let k = 0; k < 24; k += 2) { const q = T.level('mid', t - k * .016); a = Math.min(a, q); b = Math.max(b, q); } lip = clamp((v * .5 + (v - a) / (b - a + .08) * .65) * clamp(v * 5 - .4)) * (live ? live.voice : ear.sung); }
    else lip = song.vox ? song.vox[clamp(i, 0, song.vox.length - 1)] : (song.voice ? song.voice[clamp(Math.floor(at / song.sec), 0, song.voice.length - 1)] : 1) * clamp(lv.mid * .75 + pulse(hits.mid, .2) * .55 - .12);
    wide = clamp((T.band(15, t) + T.band(16, t) - T.band(11, t) - T.band(12, t)) * .9, -1, 1);
    if (ext && song.ly) { const [o, w] = LIPS.shape(song.ly, at + .03); if (!E || o > 0) { lip = o * (E ? clamp(.3 + ear.sung) : 1); wide = w; } else lip *= ear.sung > .8 ? .7 : 0; }
  }
  sang += (lip - sang) * Math.min(1, dt * 2); const voc = clamp(sang * 3);
  // 조명받을 사람
  starT -= dt; if (starT < 0) { starT = 2.4; const a = cast.filter(c => !c.out && !c.moving && c.base !== 'dancer' && c.base !== 'conductor'); star = on && a.length ? a.reduce((m, c) => { const q = c.act * (/vocal|rapper|pansori/.test(c.base) ? (voc > .4 ? 1.6 : .2) : c.sig === 'lead' ? 1.15 : .8) + Math.random() * .35; return q > m[0] ? [q, c] : m; }, [0, null])[1] : null; }

  cx.setTransform(scale, 0, 0, scale, 0, 0); flip = Math.min(1, flip + dt / 1.1); const e = 1 - (1 - flip) ** 3;
  if (old && flip < 1) { cx.drawImage(old, 0, 0, W, H); const sh = cv.height * F / H; cx.drawImage(deck, 0, 0, cv.width, sh, 0, (e - 1) * F, W, F); cx.globalAlpha = e; cx.drawImage(deck, 0, sh, cv.width, cv.height - sh, 0, F, W, H - F); cx.globalAlpha = 1; } else { old = null; cx.drawImage(deck, 0, 0, W, H); SETS.live(cx, curG, s, W, H, F); }
  // 조명 줄기
  const bm = G[curG].beam, flash = calm.matches ? .3 : on ? lv.all * .5 + s.kick * .5 : .25;
  for (let i = 0; i < 4; i++) { const x = W * (.14 + i * .24), a = Math.sin(beat * Math.PI / 4 + i * 1.7) * W * .13; cx.globalAlpha = .12 + .2 * flash; const lg = cx.createLinearGradient(0, 0, 0, H * .93); lg.addColorStop(0, bm[i % 2]); lg.addColorStop(1, bm[i % 2] + '00'); cx.fillStyle = lg; cx.beginPath(); cx.moveTo(x - 7, 0); cx.lineTo(x + 7, 0); cx.lineTo(x + a + 85, H * .93); cx.lineTo(x + a - 85, H * .93); cx.fill(); } cx.globalAlpha = 1;

  for (const c of cast) {
    c.wait -= dt; const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy); c.moving = d > 3 && c.wait <= 0; if (c.moving) { const v = Math.min(d, Math.max(230, Math.min(620, d * 1.5)) * (c.out ? 1.15 : 1) * dt); c.x += dx / d * v; c.y += dy / d * v; c.step += dt * 13; }
    c.s = mix(c.s, c.ts, dt * 5); if (c.turn > 0) { const b = c.turn; c.turn = Math.max(0, c.turn - dt * 1.7); if (b > .5 && c.turn <= .5 && c.next) { c.look = c.next; c.next = null; puff(c.x, c.y - 90 * c.s, c.look.top); } c.spin = Math.max(.08, Math.abs(Math.cos((1 - c.turn) * Math.PI))); } else c.spin = 1;
    const l = c.look.persona, sing = /vocal|rapper|pansori/.test(c.base), want = !on || c.moving ? 0 : c.base === 'conductor' ? clamp(lv.all * 1.5) : c.base === 'dancer' ? clamp(lv.all * 1.7) : clamp((lv[c.sig] - .1) / .32); c.act = mix(c.act, want, 1 - Math.exp(-dt * (want > c.act ? 14 : 5)));
    const mw = sing && on ? lip * (c.k.endsWith('2') ? (Math.floor(beat / 8) % 2 ? 1 : .15) : 1) : 0; c.mouthV = mix(c.mouthV || 0, mw, 1 - Math.exp(-dt * 30)); c.mouthW = mix(c.mouthW || 0, wide, 1 - Math.exp(-dt * 22)); if (sing) c.act = Math.max(c.act * .5, c.mouthV);
    c.excite = Math.max(0, c.excite - dt * .55); const go = on ? .35 + .65 * clamp(lv.all * 1.4) : .28, B = beat * slow + (sing ? 0 : 0), sw = Math.sin(B * Math.PI + (c.id % 2 && curG !== 'metal' ? 0 : .5)), dn = .5 + .5 * Math.cos(B * TAU);
    c.dip = dn * 6 * l.bob * mv * go; c.squash = dn * l.bob * mv * go; c.tilt = sw * .07 * l.sway * mv * go; c.head = sw * .06 * l.sway * go * Math.min(mv, 1.2) + (c.excite > .5 ? Math.sin(ms / 70) * .06 : 0); c.hx = sw * 3 * l.sway * go; c.hy = dn * (curG === 'metal' ? 13 : 3.5) * go * l.bob; c.wave = sw; c.jump = c.excite > 0 ? Math.abs(Math.sin(c.excite * 7.6)) * 26 * c.excite : curG !== 'orchestra' && c.base === 'dancer' && on ? Math.abs(sw) * 9 * go : 0;
    c.blink = c.blink > 0 ? c.blink - dt : Math.random() < dt * .3 ? .13 : 0; const look = star && star !== c && Math.floor(t / 5 + c.id) % 3 === 0 ? star : null; c.gx = mix(c.gx, look ? clamp((look.x - c.x) / 200, -1, 1) : Math.sin(idle * .6 + c.id * 3) * .45, dt * 4); c.gy = mix(c.gy, look ? clamp((look.y - c.y) / 200, -.8, .8) : Math.sin(idle * .43 + c.id) * .25, dt * 4);
    if (c.mouthV > .5 && !calm.matches && Math.random() < dt * 2.4) note(c);
  }
  cast = cast.filter(c => !(c.out && (c.x < -150 || c.x > W + 150)));
  if (star && !cast.includes(star)) star = null;
  if (star && on) { cx.globalAlpha = .2; cx.fillStyle = '#fff8dc'; const x = star.x, y = star.y; cx.beginPath(); cx.moveTo(x - 12, 0); cx.lineTo(x + 12, 0); cx.lineTo(x + 100 * star.s, y); cx.lineTo(x - 100 * star.s, y); cx.fill(); cx.globalAlpha = .34; cx.beginPath(); cx.ellipse(x, y, 100 * star.s, 20 * star.s, 0, 0, TAU); cx.fill(); cx.globalAlpha = 1; }
  for (const c of cast.slice().sort((a, b) => a.y - b.y || a.id - b.id)) { cx.save(); cx.translate(c.x, c.y); cx.scale(c.s, c.s); CAST.draw(cx, c, s); cx.restore(); }
  // 음표와 먼지
  bits = bits.filter(b => (b.life -= dt) > 0); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; cx.globalAlpha = clamp(b.life * 1.6); cx.fillStyle = b.col; if (b.note) { cx.save(); cx.translate(b.x, b.y); cx.rotate(Math.sin(b.life * 4) * .25); cx.lineWidth = 4; cx.strokeStyle = CAST.INK; cx.beginPath(); cx.ellipse(-6, 10, 8, 6, -.3, 0, TAU); cx.stroke(); cx.fill(); cx.beginPath(); cx.moveTo(1, 9); cx.lineTo(1, -16); cx.quadraticCurveTo(8, -10, 13, -4); cx.stroke(); cx.restore(); } else { cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); } } cx.globalAlpha = 1;
  SETS.curtains(cx, curG, W, H, Math.sin(idle * .7) * 3);
  if (bubble) { bubble.life -= dt; const c = bubble.c; if (bubble.life <= 0 || !cast.includes(c) || c.out) bubble = null; else talk(c, clamp(bubble.life * 4)); }
  if (on || live) seekbar(at);
}
const TAU = Math.PI * 2;
function puff(x, y, col) { if (calm.matches) return; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; bits.push({ x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 110, r: 9 + i % 3 * 4, life: .5, col: i % 2 ? '#fff' : col }); } }
function note(c) { if (bits.length < 50) bits.push({ note: 1, x: c.x + 40 * c.s, y: c.y - 170 * c.s, vx: 20 + Math.random() * 50, vy: -60 - Math.random() * 40, life: 1.5, col: ['#fff', '#ffd23f', '#ff8d7a', '#7fe0dc'][Math.random() * 4 | 0] }); }
function talk(c, a) {
  const l = c.look, r = CAST.R[c.base], top = `${l.nick} · ${r.ko}`, mid = l.persona.ko, k = Math.max(1, .8 / scale * dpr); cx.save(); cx.globalAlpha = a; cx.font = '24px Jua, sans-serif'; const w1 = cx.measureText(top).width; cx.font = '18px "Gowun Dodum", sans-serif'; const w = Math.max(w1, cx.measureText(mid).width, cx.measureText(l.persona.line).width) + 40, h = 98, x = clamp(c.x, w * k / 2 + 10, W - w * k / 2 - 10), y = Math.max(h * k + 24, c.y - 205 * c.s); cx.translate(x, y); cx.scale(k, k); cx.fillStyle = '#fff'; cx.strokeStyle = CAST.INK; cx.lineWidth = 4; cx.lineJoin = 'round'; const q = clamp((c.x - x) / k, -w / 2 + 30, w / 2 - 30); cx.beginPath(); cx.roundRect(-w / 2, -h, w, h, 18); cx.fill(); cx.stroke(); cx.beginPath(); cx.moveTo(q - 12, -2); cx.lineTo(q, 16); cx.lineTo(q + 12, -2); cx.fill(); cx.stroke(); cx.fillRect(q - 11, -6, 22, 5);
  cx.fillStyle = CAST.INK; cx.textAlign = 'center'; cx.font = '24px Jua, sans-serif'; cx.fillText(top, 0, -68); cx.font = '18px "Gowun Dodum", sans-serif'; cx.fillText(mid, 0, -43); cx.fillText(l.persona.line, 0, -18); cx.restore();
}
function size() {
  const r = $('stage').getBoundingClientRect(); if (!r.width || !r.height) return; dpr = Math.min(2, devicePixelRatio || 1); cv.width = r.width * dpr; cv.height = r.height * dpr; if (r.width / r.height > 1.05) { H = 720; W = 720 * r.width / r.height; } else { W = 720; H = 720 * r.height / r.width; }
  scale = cv.height / H; F = H * (W > H ? .56 : .5); if (curG) { deck = backdrop(curG); old = null; flip = 1; cue(true); } wave();
}

// ───────── 재생 막대: 소리 크기와 장르 구간
const sk = $('seek'), sx = sk.getContext('2d'); let wv = null;
const TINT = { rock: '#c9472f', metal: '#3b1620', pop: '#ff5f86', acoustic: '#9a5a34', jazz: '#1f6464', funk: '#c23c6a', hiphop: '#3e4a63', edm: '#15777c', orchestra: '#a3242c', gugak: '#2c5aa8' };
function wave() { const w = sk.clientWidth, h = sk.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return; sk.width = w * d; sk.height = h * d; wv = { w, h, d }; seekbar(now()); }
function seekbar(t) {
  if (!wv) return; const { w, h, d } = wv, n = w / 5 | 0, D = dur(); sx.setTransform(d, 0, 0, d, 0, 0); sx.clearRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { let v = .12, g = curG || 'rock', done = false; if (live) { const q = t - (n - i) * .06; v = q > 0 ? live.level('all', q) : 0; done = true; } else if (song?.track) { const q = (i + .5) / n * D; v = song.track.level('all', q); g = manual === 'auto' ? segAt(q) : manual; done = q <= t; } const bh = Math.max(4, v * (h - 6)); sx.globalAlpha = done ? 1 : .38; sx.fillStyle = TINT[g]; sx.beginPath(); sx.roundRect(i * 5, (h - bh) / 2, 3.4, bh, 1.7); sx.fill(); }
  sx.globalAlpha = 1; if (!live) { const x = clamp(t / D * w, 3, w - 3); sx.fillStyle = '#2a1c22'; sx.beginPath(); sx.roundRect(x - 2.5, 0, 5, h, 2.5); sx.fill(); }
  const f = v => (v / 60 | 0) + ':' + String(v % 60 | 0).padStart(2, '0'), tx = live ? '듣는 중' : song?.buf || ext ? f(t) + ' / ' + f(D) : '0:00'; if ($('time').textContent !== tx) { $('time').textContent = tx; sk.setAttribute('aria-valuenow', Math.round(t / D * 100)); sk.setAttribute('aria-valuetext', tx); }
}
function jumpTo(t) { if (live || !song?.ready) return; if (song.full && !ext) return; t = clamp(t, 0, dur() - .1); if (ext) { pos = t; ext.seek(t); seekbar(t); return; } if (playing) start(t); else { pos = t; seekbar(t); } }
const drag = e => { const r = sk.getBoundingClientRect(); return (e.clientX - r.left) / r.width * dur(); };
sk.addEventListener('pointerdown', e => { sk.setPointerCapture(e.pointerId); jumpTo(drag(e)); sk.onpointermove = m => jumpTo(drag(m)); }); for (const k of ['pointerup', 'pointercancel']) sk.addEventListener(k, () => { sk.onpointermove = null; });

function draw_list() { $('list').replaceChildren(...songs.map(s => { const b = document.createElement('button'); b.textContent = s.name; b.setAttribute('aria-pressed', s === song && !live); if (s.demo) b.title = s.demo.sub || G[s.demo.genre].ko; b.onclick = () => { audio(); open(s, true); }; return b; })); $('list').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function add(files) { const l = [...files].filter(f => /^(audio|video)\//.test(f.type) || /\.(mp3|wav|m4a|flac|ogg|aac|opus|mp4)$/i.test(f.name)); if (!l.length) return say('음악 파일이 아니에요. MP3나 WAV 같은 파일을 골라 주세요'); audio(); const n = l.map(f => ({ name: f.name.replace(/\.\w+$/, ''), file: f })); songs.unshift(...n); open(n[0], true); }

$('play').onclick = () => { audio(); if (live) return stopMic(); if (playing) pause(); else if (song.ready && (ext || !song.full)) start(pos >= dur() - .2 ? 0 : pos); else open(song, true); };
$('file').onclick = () => audio(); $('file').onchange = e => { add(e.target.files); e.target.value = ''; };
let resume = false; $('scr').onclick = () => { const off = $('desk').className.startsWith('on'); if (off) resume = !!screen(false); else { screen(true); if (resume) start(pos); resume = false; } };
$('tap').onclick = () => { if (!ext || !playing) return; const n = song.track.tap(now()); hold = performance.now() + 2500; say(n < 4 ? `박자에 맞춰 ${4 - n}번 더 눌러 주세요` : `맞췄어요! 빠르기 ${Math.round(song.track.tempo)}`); setTimeout(describe, 2600); };
$('ear').onclick = async () => { const off = !!ear; try { localStorage.ear = off ? '0' : '1'; } catch { } if (off) earOff(); else await earOn(); earUI(); if (off || ear) { hold = performance.now() + 5000; say(off ? '마이크를 껐어요. 박자가 어긋나면 박자 맞추기를 두드려 주세요' : '노래를 들으면서 박자를 맞출게요'); } };
$('mic').onclick = () => live ? stopMic() : startMic();
$('vol').oninput = e => { if (gain) gain.gain.value = e.target.value ** 1.5; ext?.volume(+e.target.value); try { localStorage.vol = e.target.value; } catch { } }; try { if (localStorage.vol) $('vol').value = localStorage.vol; } catch { }
$('pick').innerHTML = '<option value="auto">자동 감지</option>' + Object.keys(G).map(k => `<option value="${k}">${G[k].ko}</option>`).join(''); $('pick').onchange = e => { manual = e.target.value; cue(); describe(); seekbar(now()); };
addEventListener('keydown', e => { if (/SELECT|INPUT/.test(e.target.tagName)) return; if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('play').click(); } if (e.key === 'ArrowRight') jumpTo(now() + 5); if (e.key === 'ArrowLeft') jumpTo(now() - 5); });
let dg = 0; addEventListener('dragenter', e => { e.preventDefault(); dg++; document.body.classList.add('drag'); }); addEventListener('dragleave', () => { if (--dg <= 0) document.body.classList.remove('drag'); }); addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); dg = 0; document.body.classList.remove('drag'); if (e.dataTransfer.files.length) add(e.dataTransfer.files); });
cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; const c = cast.filter(c => !c.out && Math.abs(x - c.x) < 62 * c.s && y < c.y + 8 && y > c.y - 205 * c.s).sort((a, b) => b.y - a.y)[0]; if (c) { c.excite = 1; bubble = { c, life: 3.4 }; } });

songs = DEMOS.LIST.map(d => ({ name: d.name, demo: d })); song = songs[0]; icon(); draw_list();
const ro = new ResizeObserver(size); ro.observe($('stage')); size(); requestAnimationFrame(frame); open(song, false);
self.APP = { addSong(o, play) { let s = songs.find(x => x.id && x.id === o.id && x.full === o.full); if (!s) { s = o; songs.unshift(s); } draw_list(); if (play) { audio(); open(s, true); } }, hint,  get cast() { return cast; }, get genre() { return curG; }, get song() { return song; }, songs, now, get lip() { return [sang, cast.filter(c => /vocal|rapper|pansori/.test(c.base)).map(c => [c.mouthV, c.mouthW])]; }, get ear() { return ear && { ok: earOK(), music: ear.music, sung: ear.sung, bpm: ear.L.bpm, ref: ear.ref }; } };
}

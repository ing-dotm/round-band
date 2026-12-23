// 노래 찾기: 애플이 공개한 iTunes 검색(가입·키 불필요)으로 곡을 찾고 30초 미리듣기를 연주시킨다.
// 한국 스토어는 이 검색에서 음악을 내주지 않아 미국, 일본 순서로 찾는다.
{
const $ = i => document.getElementById(i), box = $('find'), KEY = 'found-songs'; let timer, ctl, last = ''; const memo = {};
const saved = (() => { try { return JSON.parse(localStorage[KEY] || '[]'); } catch { return []; } })();
const say = t => { const li = document.createElement('li'); li.textContent = t; li.style.padding = '18px'; $('hits').replaceChildren(li); };
const toSong = r => ({ id: r.trackId, name: `${r.trackName} – ${r.artistName}`, title: r.trackName, artist: r.artistName, genre: r.primaryGenreName, url: r.previewUrl, ms: r.trackTimeMillis, art: r.artworkUrl100, link: r.trackViewUrl });
async function look(q) {
  if (memo[q]) return memo[q]; ctl?.abort(); ctl = new AbortController();
  // media=music 을 넣으면 애플이 아이폰 요청을 음악 앱 주소(musics://)로 돌려보내 실패한다. entity 만 쓴다
  for (const country of ['US', 'JP']) { const get = () => fetch('https://itunes.apple.com/search?' + new URLSearchParams({ term: q, country, entity: 'song', limit: 25 }), { signal: ctl.signal }); let r = await get(); if (!r.ok) { await new Promise(k => setTimeout(k, 2500)); r = await get(); } if (!r.ok) throw Error('busy'); const l = (await r.json()).results.filter(x => x.kind === 'song' && x.previewUrl && x.trackId).map(toSong); if (l.length) return memo[q] = l; }
  return memo[q] = [];
}
const tidy = t => t.replace(/[\[(【][^\])】]*(official|video|audio|lyric|m\/?v|remaster|가사|live|4k|hd)[^\])】]*[\])】]/gi, ' ').replace(/official|music video|\bm\/?v\b|lyrics?/gi, ' ').replace(/[–—|"'‘’“”]/g, ' ').replace(/\s+/g, ' ').trim();
async function fromYT(id) {
  const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); if (!r.ok) throw Error('yt'); const o = await r.json(); let m = null; try { m = (await look(tidy(o.title)))[0] || (await look(tidy(o.title) + ' ' + o.author_name.replace(/VEVO|Official| - Topic/gi, '')))[0]; } catch { }
  return { ...(m || {}), id: 'yt' + id, yt: id, full: 'yt', name: o.title, title: o.title, artist: o.author_name, genre: m?.genre || '', art: `https://i.ytimg.com/vi/${id}/default.jpg`, link: 'https://www.youtube.com/watch?v=' + id };
}
async function ytFind(s) { const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10', maxResults: 1, q: s.artist + ' ' + s.title, key: CONFIG.youtubeKey })); if (!r.ok) throw Error('유튜브 검색 키를 확인해 주세요'); const v = (await r.json()).items[0]; if (!v) throw Error('유튜브에서 찾지 못했어요'); return { ...s, id: 'yt' + v.id.videoId, yt: v.id.videoId, full: 'yt' }; }
async function fromSP(id) {
  const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/track/' + id)); if (!r.ok) throw Error('sp'); const o = await r.json(), me = { sp: id, full: 'sp', id: 'sp' + id, link: 'https://open.spotify.com/track/' + id }; let l = []; try { l = await look(tidy(o.title)); } catch { }
  // 스포티파이는 제목만 알려 준다. 같은 제목이 여럿이면 가수를 고르게 한다
  return l.length ? l.slice(0, 12).map(s => ({ ...s, ...me })) : [{ ...me, name: o.title, title: o.title, artist: '', genre: '', art: o.thumbnail_url }];
}
// 고른 곡을 유튜브·스포티파이에서 열어 링크를 가져오게 한다
function fetchLink(s, kind) {
  const sp = kind === 'sp', li = document.createElement('li'), box2 = document.createElement('div'), h = document.createElement('b'), a = document.createElement('a'), p = document.createElement('p'), i = document.createElement('input'), back = document.createElement('button'), term = encodeURIComponent(s.artist + ' ' + s.title), name = sp ? '스포티파이' : '유튜브';
  box2.className = 'paste'; h.textContent = s.name; a.href = sp ? 'https://open.spotify.com/search/' + term : 'https://www.youtube.com/results?search_query=' + term; a.target = '_blank'; a.rel = 'noopener'; a.textContent = name + '에서 이 노래 찾기'; p.textContent = '노래에서 공유 → 링크 복사를 누르고, 돌아와 아래에 붙여 넣으세요.'; i.type = 'url'; i.id = 'paste'; i.placeholder = name + ' 링크 붙여넣기'; i.setAttribute('aria-label', i.placeholder); back.type = 'button'; back.textContent = '목록으로'; back.onclick = () => { last = ''; run(); };
  i.oninput = () => { const v = i.value.trim(), y = PLAYERS.ytId(v), t = PLAYERS.spId(v); if (y) go({ ...s, yt: y, full: 'yt', id: 'yt' + y, link: 'https://www.youtube.com/watch?v=' + y }); else if (t) go({ ...s, sp: t, full: 'sp', id: 'sp' + t, link: 'https://open.spotify.com/track/' + t }); else if (v) p.textContent = '노래 한 곡의 링크가 아니에요. 곡을 열고 공유 → 링크 복사로 다시 가져와 주세요.'; };
  box2.append(h, a, p, i, back); li.append(box2); $('hits').replaceChildren(li);
}
const go = s => { box.close(); if (!saved.some(x => x.id === s.id && x.full === s.full)) { saved.unshift({ ...s }); saved.length = Math.min(saved.length, 12); try { localStorage[KEY] = JSON.stringify(saved); } catch { } } APP.addSong({ ...s }, true); };
async function run() {
  const q = $('q').value.trim(); if (!q) { last = ''; return saved.length ? list(saved) : say('듣고 싶은 노래를 찾아 보세요'); } if (q === last) return; last = q; say('찾는 중이에요…');
  const sid = PLAYERS.spId(q); if (sid) { try { const l = await fromSP(sid); if (q === last) list(l); } catch { last = ''; say('노래를 찾지 못했어요. 링크를 확인해 주세요'); } return; }
  const yid = PLAYERS.ytId(q); if (yid) { try { const s = await fromYT(yid); if (q === last) list([s]); } catch { last = ''; say('영상을 찾지 못했어요. 링크를 확인해 주세요'); } return; }
  try { const l = await look(q); if (q !== last) return; l.length ? list(l) : say('찾지 못했어요. 영어 제목이나 가수 이름으로도 찾아 보세요'); } catch (e) { if (e.name === 'AbortError' || q !== last) return; last = ''; say('검색이 잠시 막혔어요. 조금 뒤에 다시 찾아 주세요'); }
}
function list(l) {
  $('hits').replaceChildren(...l.map(s => {
    const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('img'), d = document.createElement('span'), m = document.createElement('small'), a = document.createElement('a');
    if (/^https:/.test(s.art)) i.src = s.art; i.alt = ''; d.textContent = s.title; m.textContent = [s.artist, s.yt ? '유튜브 전곡' : s.sp ? '스포티파이 전곡' : s.full ? '애플뮤직 전곡' : s.genre].filter(Boolean).join(' · '); d.append(m); b.append(i, d);
    b.onclick = () => go(s);
    li.append(b); const am = CONFIG.appleToken, yk = CONFIG.youtubeKey, via = $('via').value; if (!s.full) { const f = document.createElement('button'); f.className = 'full'; f.textContent = '전곡'; f.setAttribute('aria-label', s.title + ' 전곡 연주'); f.onclick = async () => { if (via === 'apple') return go({ ...s, full: am ? 'am' : 'em' }); if (via === 'sp' || !yk) return fetchLink(s, via); f.disabled = true; try { go(await ytFind(s)); } catch (e) { f.textContent = e.message; } f.disabled = false; }; f.style.flex = 'none'; li.append(f); } else if (/^https:/.test(s.link)) { a.href = s.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = s.yt ? '유튜브' : s.sp ? '스포티파이' : '애플뮤직'; a.setAttribute('aria-label', s.title + ' ' + a.textContent + '에서 열기'); li.append(a); } return li;
  }));
}
$('search').onclick = () => { box.showModal(); last = ''; run(); $('q').focus(); }; $('shut').onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };
$('q').oninput = () => { clearTimeout(timer); timer = setTimeout(run, 600); }; $('ask').onsubmit = e => { e.preventDefault(); clearTimeout(timer); run(); };
try { if (localStorage.via) $('via').value = localStorage.via; } catch { } $('via').onchange = e => { try { localStorage.via = e.target.value; } catch { } last = ''; run(); };
for (const s of saved.slice().reverse()) APP.addSong({ ...s });
}

// 똥글이 단원들: 몸, 얼굴, 머리, 옷, 악기 그리기와 연주 동작
(function () {
  const INK = '#2a1c22', TAU = Math.PI * 2;
  let c;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const S = (fill, fn, lw = 4, st = INK) => { c.beginPath(); fn(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); } };
  const el = (x, y, a, b = a, r = 0) => { c.moveTo(x + a * Math.cos(r), y + a * Math.sin(r)); c.ellipse(x, y, a, b, r, 0, TAU); };
  const rr = (x, y, w, h, r) => c.roundRect(x, y, w, h, r);
  const poly = (...p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
  const line = (col, w, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  const inkline = (col, w, ...p) => { line(INK, w + 5, ...p); line(col, w, ...p); };
  const at = (x, y, r, fn, s = 1) => { c.save(); c.translate(x, y); c.rotate(r); if (s !== 1) c.scale(s, s); fn(); c.restore(); };
  const dark = 'rgba(42,20,40,.2)', lite = 'rgba(255,255,255,.38)';

  // 팔: 어깨에서 손까지. bend 는 팔꿈치가 휘는 방향
  function arm(p, side, hx, hy, bend = 14, hand = true) {
    const sx = side * 25, sy = -66, mx = (sx + hx) / 2 + side * bend, my = (sy + hy) / 2 + Math.abs(bend) * .7;
    for (const [w, col] of [[20, INK], [13, p.look.sleeve]]) { c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, hx, hy); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
    if (hand) S(p.look.skin, () => el(hx, hy, 10.5), 3.5);
  }
  // 채를 치켜들었다가 타점에 정확히 내려온다. 1 = 들었음, 0 = 닿음
  const lift = (h, rec = .13, pre = .1) => Math.min(clamp(h.since / rec), clamp(h.until / pre));
  const pulse = (h, d = .16) => Math.max(0, 1 - h.since / d) * (.45 + .55 * h.v);
  // 활: 타점마다 방향이 바뀌고, 다음 타점까지의 길이에 맞춰 긋는다
  const bow = (h, s) => { const len = h.until < 3 ? h.since + h.until : .7, k = clamp(h.since / Math.max(.15, len)), e = 1 - (1 - k) * (1 - k); return (h.k & 1 ? 1 - e : e) * 2 - 1; };

  const GOLD = '#f2b632', WOOD = '#b5622b';
  function guitarShape(kind, col) {
    if (kind === 'v') S(col, () => poly(26, -9, 26, 9, -52, 40, -30, 0, -52, -40));
    else if (kind === 'aco') { S(col, () => { c.moveTo(28, 0); c.bezierCurveTo(28, -34, 2, -30, -4, -22); c.bezierCurveTo(-14, -42, -60, -38, -58, 0); c.bezierCurveTo(-60, 38, -14, 42, -4, 22); c.bezierCurveTo(2, 30, 28, 34, 28, 0); }); S('#4a2616', () => el(-2, 0, 10), 3); }
    else { S(col, () => { c.moveTo(24, -8); c.bezierCurveTo(36, -34, 14, -32, 0, -20); c.bezierCurveTo(-14, -34, -54, -34, -52, 2); c.bezierCurveTo(-52, 32, -18, 32, -4, 20); c.bezierCurveTo(12, 30, 32, 28, 24, 8); c.closePath(); }); S('rgba(255,255,255,.85)', () => { c.moveTo(14, -12); c.quadraticCurveTo(-18, -20, -30, -4); c.quadraticCurveTo(-8, 2, 14, 12); c.closePath(); }, 0); line(INK, 4, -6, -9, -6, 9); line(INK, 4, -18, -9, -18, 9); }
  }
  function guitar(p, s, kind, col, neck, h, heads) {
    const act = p.act, sw = act * (lift(h, .16, .08) * 2 - 1) * (h.k & 1 ? 1 : -1), fr = mix(.5, 1 - s.T.pitch(s.t), act), a = -.36 + p.tilt * .6 - pulse(h) * .05 * act;
    const X = -6, Y = -50, L = neck; const loc = (x, y) => [X + x * Math.cos(a) - y * Math.sin(a), Y + x * Math.sin(a) + y * Math.cos(a)];
    line(INK, 6, -24, -72, ...loc(-40, 0));
    at(X, Y, a, () => {
      S('#5b3420', () => rr(16, -6, L, 12, 3)); for (let i = 1; i < 6; i++) line('#d9b48a', 1.6, 24 + i * L / 7, -5, 24 + i * L / 7, 5);
      S(kind === 'v' ? col : '#5b3420', () => rr(L + 12, -9, 24, 18, 5)); for (let i = 0; i < heads; i++) S(GOLD, () => el(L + 17 + i * 7, -12, 3), 2);
      guitarShape(kind, col); const w = act * Math.sin(s.t * 70) * 1.6 * Math.max(0, 1 - h.since * 3); for (const y of [-3, 0, 3]) line('rgba(255,255,255,.75)', 1.2, -38, y, -8, y + w, L + 10, y);
    });
    arm(p, 1, ...loc(L * .42 + fr * L * .42, 4), 10); arm(p, -1, ...loc(-8, sw * 15), 16);
  }
  function mic(x, y, r, col = '#3a3440') { at(x, y, r, () => { S(col, () => rr(-5, 2, 10, 30, 4), 3); S('#cfd3da', () => el(0, -4, 10), 3.5); line(INK, 1.4, -8, -6, 8, -2); }); }
  const keysTop = (x, y, w, n) => { S('#fffaf0', () => rr(x, y, w, 15, 3), 3.5); for (let i = 1; i < n; i++) line('#8b7f86', 1.2, x + i * w / n, y + 1, x + i * w / n, y + 14); for (let i = 1; i < n; i++) if (![3, 0].includes(i % 7)) { c.fillStyle = INK; c.fillRect(x + i * w / n - 3, y, 6, 8); } };
  function keyHands(p, s, y, w) {
    const a = p.act, L = s.H.mid, R = s.H.lead, q = s.T.pitch(s.t); p.kx = mix(p.kx ?? .3, q, .12);
    arm(p, -1, -w * .3 + (L.k % 3) * w * .07 * a, y - lift(L) * 13 * a, 12); arm(p, 1, w * (.02 + p.kx * .36), y - lift(R) * 13 * a, 12);
  }
  function fiddle(p, s, col = '#b4532a') {
    const h = s.H[p.sig], b = bow(h, s) * p.act, X = 18, Y = -92; // 턱 밑에 끼운 바이올린
    at(X, Y, .22, () => { S('#3c2219', () => rr(20, -4, 46, 8, 3), 3); S(col, () => { c.moveTo(-24, 0); c.bezierCurveTo(-26, -20, -4, -18, -1, -9); c.bezierCurveTo(6, -17, 27, -14, 26, 0); c.bezierCurveTo(27, 14, 6, 17, -1, 9); c.bezierCurveTo(-4, 18, -26, 20, -24, 0); }); line(INK, 2, -4, -5, 6, -5); line(INK, 2, -4, 5, 6, 5); line('#fff3', 2, -20, 0, 50, 0); });
    arm(p, 1, 70, -76 + Math.sin(s.t * 34) * 1.5 * p.act, 4);
    const bx = X + 4 + b * 22, by = Y - 8 - b * 14, hx = bx - 50, hy = by + 36; arm(p, -1, hx, hy, 12); inkline('#e8c79a', 2.5, hx, hy, hx + 96, hy - 66);
  }
  function bigFiddle(p, s, col, k) {
    const h = s.H[p.sig], b = bow(h, s) * p.act, v = Math.sin(s.t * 60) * 1.2 * pulse(h) * p.act;
    at(0, -50 * k, -.1, () => {
      line(INK, 5, 0, 40, 0, 54); S('#3c2219', () => rr(-6, -108, 12, 84, 4), 3.5); S('#3c2219', () => el(0, -112, 9), 3.5); for (const y of [-104, -94]) { line(INK, 5, -13, y, 13, y); }
      S(col, () => { c.moveTo(0, -46); c.bezierCurveTo(34, -48, 34, -18, 22, -6); c.bezierCurveTo(42, 4, 44, 44, 0, 44); c.bezierCurveTo(-44, 44, -42, 4, -22, -6); c.bezierCurveTo(-34, -18, -34, -48, 0, -46); });
      S(lite, () => el(-20, 18, 7, 14, .2), 0); line(INK, 2.5, -14, -10, -12, 8); line(INK, 2.5, 14, -10, 12, 8); S('#e8c79a', () => rr(-9, 8, 18, 5, 2), 2.5); for (const x of [-3, 0, 3]) line('rgba(255,255,255,.7)', 1.2, x, -98, x + v, -20, x, 34);
    }, k);
    const ny = -50 * k - (70 + s.T.low(s.t) * 0) * k + mix(0, 34, 1 - s.T.pitch(s.t)) * k; arm(p, 1, 9 - (ny + 50 * k) * .1 - 2, Math.min(-58, ny + 4), 20);
    if (p.pluck) { arm(p, -1, -4 + lift(h) * 9 * p.act, -50 * k + 6, 26); } else { const y = -46 * k, x = b * 26; arm(p, -1, -50 + x, y + 8, 12); inkline('#e8c79a', 2.5, -50 + x, y + 8, 62 + x, y - 8); }
  }
  const cym = (x, y, r, h, act, col = '#f4c542') => { line(INK, 5, x, y, x, -2); at(x, y, Math.sin(h.since * 38) * .24 * Math.max(0, 1 - h.since * 2.5) * act, () => { S(col, () => el(0, 0, r, 6), 3.5); S(col, () => el(0, -4, 7, 5), 3); }); };
  const stick = (x, y, tx, ty, col = '#f0cf98', ball) => { inkline(col, 3.5, x, y, tx, ty); if (ball) S(ball, () => el(tx, ty, 8), 3.5); };
  const drum = (x, y, w, h, col, k = 0) => { S(col, () => { c.moveTo(x - w, y + k); c.lineTo(x - w * .95, y + h); c.ellipse(x, y + h, w * .95, w * .28, 0, Math.PI, 0, true); c.lineTo(x + w, y + k); c.closePath(); }); S('#fff8ea', () => el(x, y + k, w, w * .3)); };

  const R = {
    vocal: { ko: '보컬', sig: 'mid', front(p, s) { const m = p.mouthV || 0; if (p.look.stand) { const x = 6; line(INK, 7, x, -2, x - 18, -62); line(INK, 8, x - 20, -2, x + 20, -2); mic(x - 19, -68, .3); arm(p, -1, x - 17, -52, 14); arm(p, 1, 46 + p.wave * 12, -92 - m * 34 - p.wave * 10, 12); } else { mic(-22, -68, .55); arm(p, -1, -33, -49, 18); arm(p, 1, 50 + p.wave * 14, -84 - m * 40, 10); } } },
    rapper: { ko: '래퍼', sig: 'mid', front(p, s) { const b = Math.sin(s.beat * Math.PI); mic(-24, -70, .9); arm(p, -1, -41, -59, 20); arm(p, 1, 40 + b * 16, -70 - Math.abs(b) * 34 * (.3 + p.act), 16); line(INK, 5, 40 + b * 16, -74 - Math.abs(b) * 34 * (.3 + p.act), 46 + b * 18, -92 - Math.abs(b) * 34 * (.3 + p.act)); } },
    pansori: { ko: '소리꾼', sig: 'mid', front(p, s) { const m = p.mouthV || 0, a = -.5 - m * .7 + p.wave * .3; arm(p, -1, -30, -58, 14); const x = 48, y = -76 - m * 26; arm(p, 1, x, y, 10); at(x, y, a, () => { S('#fff6e0', () => { c.moveTo(0, 0); c.arc(0, 0, 46, -1.25, .75); c.closePath(); }, 3.5); for (let i = 0; i < 7; i++) { const q = -1.25 + i / 6 * 2; line('#c33d2e', 2, 0, 0, 44 * Math.cos(q), 44 * Math.sin(q)); } }); } },
    dancer: { ko: '댄서', sig: 'kick', front(p, s) { const b = s.beat * Math.PI, k = .35 + .65 * p.act, q = Math.floor(s.beat / 8) % 3; const L = q === 0 ? [-46, -84 - Math.sin(b) * 34 * k] : q === 1 ? [-66 - Math.cos(b) * 14, -104 - 46 * k] : [-52 * Math.cos(b * .5), -70]; const Q = q === 0 ? [46, -84 + Math.sin(b) * 34 * k] : q === 1 ? [66 - Math.cos(b) * 14, -104 - 46 * k] : [52, -70 - Math.abs(Math.sin(b)) * 50 * k]; arm(p, -1, ...L, 14); arm(p, 1, ...Q, 14); } },
    eguitar: { ko: '일렉기타', sig: 'mid', front(p, s) { guitar(p, s, p.look.gtr, p.look.inst, 66, s.H.mid, 3); } },
    aguitar: { ko: '통기타', sig: 'mid', front(p, s) { guitar(p, s, 'aco', '#e0944a', 62, s.H.mid, 3); } },
    bass: { ko: '베이스', sig: 'bass', front(p, s) { guitar(p, s, 'st', p.look.inst, 88, s.H.bass, 4); } },
    drums: {
      ko: '드럼', sig: 'snare', up: 34, wide: 1.5, back(p, s) { S('#4b3a44', () => rr(-24, 20, 48, 12, 5)); },
      front(p, s) {
        const { kick: K, snare: N, hat: H } = s.H, a = p.act, col = p.look.inst, big = N.v > .82 && N.k % 4 === 3; c.translate(0, 34);
        cym(-86, -84, 25, H, a); cym(84, -122, 32, big ? N : { since: 9 }, a, '#f0b534');
        const kp = 1 + pulse(K) * .07 * a; drum(68, -52, 28, 38, col); drum(-60, -58, 25, 20, '#e9e4ea', pulse(N) * 3 * a);
        at(-26, -84, -.12, () => drum(0, 0, 23, 20, col)); at(26, -84, .12, () => drum(0, 0, 23, 20, col));
        at(0, -36, 0, () => { S(col, () => el(0, 0, 46)); S('#fff8ea', () => el(0, 0, 37), 3.5); S(col, () => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, q = i * Math.PI / 5 - Math.PI / 2; c.lineTo(r * Math.cos(q), r * Math.sin(q)); } c.closePath(); }, 0); }, kp); c.translate(0, -34);
        const ln = lift(N) * a, lh = lift(H, .07, .07) * a, r = big && N.since < .25 ? [58, -82, 84, -92 - ln * 30] : [30, -52 - lh * 14, -14 + (s.H.mid.k % 2) * 34, -56 - lh * 26];
        arm(p, -1, -48, -38 - ln * 30, 18); stick(-48, -38 - ln * 30, -62 + ln * 6, -30 - ln * 52); arm(p, 1, r[0], r[1], 16); stick(...r);
      }
    },
    keys: { ko: '키보드', sig: 'lead', wide: 1.3, front(p, s) { line(INK, 8, -44, -2, 44, -58); line(INK, 8, 44, -2, -44, -58); S(p.look.inst, () => rr(-76, -72, 152, 24, 6)); keysTop(-70, -72, 140, 21); for (let i = 0; i < 5; i++) S(i / 5 < s.T.level('mid', s.t) * p.act ? '#ffe14d' : '#fff5', () => rr(-66 + i * 12, -56, 8, 5, 1), 0); keyHands(p, s, -72, 150); } },
    piano: { ko: '피아노', sig: 'lead', wide: 1.6, back(p) { S('#2b2229', () => { c.moveTo(-60, -78); c.bezierCurveTo(-70, -150, 20, -196, 104, -178); c.lineTo(96, -76); c.closePath(); }); S('#8c4a24', () => { c.moveTo(-46, -84); c.bezierCurveTo(-52, -140, 26, -178, 92, -164); c.lineTo(86, -84); c.closePath(); }, 0); line(INK, 5, 84, -80, 70, -150); }, front(p, s) { for (const x of [-72, 72]) S('#2b2229', () => rr(x - 6, -30, 12, 28, 3)); S('#2b2229', () => rr(-94, -76, 190, 50, 9)); S(lite, () => rr(-84, -42, 110, 4, 2), 0); keysTop(-84, -76, 168, 24); keyHands(p, s, -76, 176); } },
    violin: { ko: '바이올린', sig: 'lead', front(p, s) { fiddle(p, s); } },
    viola: { ko: '비올라', sig: 'mid', front(p, s) { fiddle(p, s, '#8d3f22'); } },
    cello: { ko: '첼로', sig: 'mid', front(p, s) { bigFiddle(p, s, '#a94f24', 1); } },
    dbass: { ko: '콘트라베이스', sig: 'bass', up: 22, back(p, s) { S('#5d4034', () => rr(-30, 0, 60, 24, 4)); }, front(p, s) { c.translate(0, 22); bigFiddle(p, s, '#8a3d20', 1.3); c.translate(0, -22); } },
    sax: { ko: '색소폰', sig: 'lead', wind: 1, front(p, s) { const q = p.act * s.lv.lead * .16, h = s.H.lead; at(6, -94, -.12 - q, () => { c.lineJoin = 'round'; for (const [w, col] of [[19, INK], [12, GOLD]]) { c.beginPath(); c.moveTo(-3, 0); c.lineTo(10, -2); c.lineTo(20, 50); c.quadraticCurveTo(24, 74, 40, 66); c.lineTo(48, 38); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } S(GOLD, () => el(50, 32, 17, 9, -.2)); S('#7a4c12', () => el(50, 32, 11, 5, -.2), 0); for (let i = 0; i < 4; i++) S('#fff3c4', () => el(13 + i * 2.6, 10 + i * 11, 4), 2); }); arm(p, -1, 14, -78 + (h.k % 2) * 3, 26); arm(p, 1, 27, -52 - (h.k % 2) * 3, 12); } },
    trumpet: { ko: '트럼펫', sig: 'lead', wind: 1, front(p, s) { const h = s.H.lead, q = p.act * (.1 + pulse(h) * .16); at(4, -97, -.05 - q, () => { inkline(GOLD, 7, 0, 0, 58, 0); S(null, () => rr(18, -2, 30, 19, 8), 9); S(null, () => rr(18, -2, 30, 19, 8), 4.5, GOLD); S(GOLD, () => { c.moveTo(56, -4); c.quadraticCurveTo(72, -5, 80, -20); c.lineTo(80, 20); c.quadraticCurveTo(72, 5, 56, 4); c.closePath(); }); S('#ffe39a', () => el(80, 0, 5, 20)); for (let i = 0; i < 3; i++) S('#fff3c4', () => rr(24 + i * 8, -14 + (h.k % 3 === i ? 4 : 0) * p.act, 5, 10, 2), 2.5); }); arm(p, -1, 24, -84, 28); arm(p, 1, 42, -90, 12); } },
    trombone: { ko: '트롬본', sig: 'mid', wind: 1, front(p, s) { p.sl = mix(p.sl ?? .4, s.T.pitch(s.t), .15); const e = 60 + (1 - p.sl) * 44 * (.3 + .7 * p.act); at(4, -97, .16, () => { inkline(GOLD, 5, 0, 0, e, 0); inkline(GOLD, 5, 20, 14, e, 14); S(null, () => c.arc(e, 7, 7, -1.57, 1.57), 10); S(null, () => c.arc(e, 7, 7, -1.57, 1.57), 5, GOLD); S(GOLD, () => { c.moveTo(28, -18); c.quadraticCurveTo(48, -18, 58, -36); c.lineTo(58, 2); c.quadraticCurveTo(48, -12, 28, -12); c.closePath(); }); S('#ffe39a', () => el(58, -17, 5, 19)); }); arm(p, -1, 20, -84, 28); arm(p, 1, Math.min(74, 4 + e * .8), -76, 8); } },
    horn: { ko: '호른', sig: 'mid', wind: 1, front(p, s) { const q = pulse(s.H.mid) * 3 * p.act; at(28, -66, 0, () => { S(GOLD, () => el(26, 14 - q, 25, 27, .5)); S('#8a5a14', () => el(29, 16 - q, 15, 17, .5), 0); S(null, () => el(0, 0, 25), 12); S(null, () => el(0, 0, 25), 6, GOLD); S(null, () => el(0, 0, 13), 10); S(null, () => el(0, 0, 13), 5, GOLD); inkline(GOLD, 5, -18, -18, -24, -30); }); arm(p, -1, 12, -62, 24); arm(p, 1, 62, -46, 12); } },
    flute: { ko: '플루트', sig: 'lead', wind: 1, front(p, s) { const h = s.H.lead, k = h.k % 2 * 3 * p.act; at(-14, -96, .1 + p.tilt, () => { inkline('#dfe6ee', 8, 0, 0, 92, 0); for (let i = 0; i < 6; i++) S('#fff', () => el(34 + i * 9, -2, 3), 2); }); arm(p, -1, 24, -88 + k, 26); arm(p, 1, 58, -84 - k, 6); } },
    clarinet: { ko: '클라리넷', sig: 'lead', wind: 1, front(p, s) { const k = s.H.lead.k % 2 * 3 * p.act; at(2, -96, -.42 - p.act * .12, () => { inkline('#3a3138', 10, 0, 0, 0, 62); S('#3a3138', () => poly(-6, 58, 6, 58, 13, 76, -13, 76)); for (let i = 0; i < 5; i++) S('#e8edf2', () => el(0, 14 + i * 10, 3.4), 2); }); arm(p, -1, 10, -74 + k, 24); arm(p, 1, 22, -54 - k, 14); } },
    harp: { ko: '하프', sig: 'mid', wide: 1.4, front(p, s) { const h = s.H.mid, X = 30; S('#f0b94a', () => { c.moveTo(X - 12, -6); c.lineTo(X + 48, -6); c.lineTo(X + 56, -160); c.bezierCurveTo(X + 34, -186, X + 30, -136, X - 2, -142); c.lineTo(X + 6, -126); c.bezierCurveTo(X + 26, -122, X + 30, -146, X + 42, -146); c.lineTo(X + 36, -22); c.lineTo(X + 6, -22); c.lineTo(X + 8, -124); c.lineTo(X - 4, -140); c.closePath(); }); for (let i = 0; i < 6; i++) { const x = X + 11 + i * 4.6, v = Math.sin(s.t * 60 + i) * 2 * pulse(h, .3) * (h.k % 6 === i ? 1 : .2); c.beginPath(); c.moveTo(x, -128 - i * 2.4); c.quadraticCurveTo(x + v, -70, x, -22); c.lineWidth = 1.8; c.strokeStyle = i % 3 ? '#fff' : '#ff8d7a'; c.stroke(); } const l = lift(h) * p.act; arm(p, -1, X + 6 + (h.k % 3) * 5 - l * 8, -64 - (h.k % 2) * 16, 26); arm(p, 1, X + 32 - (h.k % 3) * 5 + l * 8, -84, 14); } },
    timpani: { ko: '팀파니', sig: 'kick', up: 26, wide: 1.5, front(p, s) { const h = s.H.kick, a = p.act, l = lift(h, .2, .16) * a, L = h.k & 1; c.translate(0, 26); for (const x of [-46, 46]) { line(INK, 6, x - 22, -4, x, -40); line(INK, 6, x + 22, -4, x, -40); S('#cf7037', () => { c.moveTo(x - 42, -62); c.bezierCurveTo(x - 40, -14, x + 40, -14, x + 42, -62); c.closePath(); }); S(lite, () => el(x - 20, -44, 6, 12, .5), 0); S('#fff3dc', () => el(x, -62 + (((x < 0) === !!L) ? pulse(h) * 3 * a : 0), 42, 11)); } c.translate(0, -26); const y1 = L ? l : .8 * a + .1, y2 = L ? .8 * a + .1 : l; arm(p, -1, -34, -56 - y1 * 26, 14); stick(-34, -56 - y1 * 26, -46, -38 - y1 * 52, '#f0cf98', '#fff'); arm(p, 1, 34, -56 - y2 * 26, 14); stick(34, -56 - y2 * 26, 46, -38 - y2 * 52, '#f0cf98', '#fff'); } },
    conductor: { ko: '지휘자', sig: 'all', up: 14, rear: 1, back(p) { S('#8c2f2a', () => rr(-46, 0, 92, 16, 4)); S('#c9483c', () => rr(-46, 0, 92, 7, 3), 0); }, front(p, s) { const q = s.beat * Math.PI, k = .4 + .9 * p.act, y = Math.abs(Math.cos(q)) * 44 * k, x = Math.sin(q) * 14 * k; arm(p, -1, -52 - x, -72 - y * .8, 8); const hx = 52 + x, hy = -72 - y; arm(p, 1, hx, hy, 8); inkline('#fffaf0', 2.5, hx, hy, hx + 20 + x, hy - 40); } },
    dj: { ko: 'DJ', sig: 'kick', wide: 1.7, front(p, s) { const a = p.act, sc = Math.sin(s.H.snare.since * 26) * Math.max(0, 1 - s.H.snare.since * 2.4) * a, W = 96; S(p.look.inst, () => poly(-W, -74, W, -74, W - 10, -2, -W + 10, -2)); S('#1d1820', () => rr(-W + 16, -58, 2 * W - 32, 44, 5), 3); for (let i = 0; i < 16; i++) { const v = s.T.band(i + 2, s.t) * a; c.fillStyle = v > .7 ? '#fff' : '#ffe14d'; c.fillRect(-W + 23 + i * 9.4, -19 - v * 34, 6.4, 3 + v * 34); } S('#d9d5de', () => poly(-W, -74, W, -74, W - 12, -92, -W + 12, -92)); for (const x of [-52, 52]) { S('#231c26', () => el(x, -83, 32, 9), 3); const r = s.t * 3.4 + (x < 0 ? sc * 2 : 0); line('#fff8', 2, x, -83, x + 26 * Math.cos(r), -83 + 7 * Math.sin(r)); S('#ff6b4a', () => el(x, -83, 9, 3), 2); } for (let i = 0; i < 3; i++) S('#7cf', () => rr(-12 + i * 10, -88 + (s.H.mid.k + i) % 3 * 3, 5, 6, 2), 2); arm(p, -1, -50 + sc * 14, -88, 14); arm(p, 1, a > .3 && Math.floor(s.beat / 8) % 2 ? 44 : 46, a > .3 && Math.floor(s.beat / 8) % 2 ? -130 - Math.abs(Math.cos(s.beat * Math.PI)) * 22 : -88, 14); } },
    pads: { ko: '드럼패드', sig: 'snare', wide: 1.2, front(p, s) { const a = p.act, H = [s.H.kick, s.H.snare, s.H.hat]; line(INK, 8, -30, -2, 0, -50); line(INK, 8, 30, -2, 0, -50); S('#332a38', () => poly(-60, -52, 60, -52, 48, -84, -48, -84)); const C = ['#ff5d5d', '#ffd23f', '#4fd1ff', '#7be07b']; for (let i = 0; i < 8; i++) { const h = H[i % 3], on = pulse(h, .2) * a * (h.k % 3 === (i / 3 | 0) ? 1 : .2), y = i < 4 ? -78 : -65; c.globalAlpha = .4 + .6 * on; S(C[i % 4], () => rr(-42 + (i % 4) * 21.5, y, 18, 10, 2), 2); c.globalAlpha = 1; } const l = lift(H[1]) * a, m = lift(H[2], .07, .07) * a; arm(p, -1, -34, -84 - l * 26, 16); stick(-34, -84 - l * 26, -16, -72 - l * 40); arm(p, 1, 34, -84 - m * 18, 16); stick(34, -84 - m * 18, 18, -72 - m * 30); } },
    gayageum: { ko: '가야금', sig: 'mid', wide: 1.7, up: -6, front(p, s) { const h = s.H.mid, v = pulse(h, .3) * p.act; S(p.look.pants, () => rr(-50, -34, 100, 30, 15)); at(4, -40, .05, () => { S('#c98242', () => rr(-94, -12, 188, 22, 9)); S('#6b3a1c', () => rr(-94, -12, 18, 22, 7), 3); for (let i = 0; i < 6; i++) line('#fff3d8', 1.4, -76, -8 + i * 2.6, (i % 2 ? -10 : 10), -8 + i * 2.6 + (h.k % 6 === i ? Math.sin(s.t * 70) * 3 * v : 0), 86, -8 + i * 2.6); for (let i = 0; i < 8; i++) S('#fff3d8', () => poly(-48 + i * 15, 6, -42 + i * 15, 6, -45 + i * 15, -6), 2); }); const l = lift(h) * p.act; arm(p, -1, -56 + (h.k % 3) * 6, -48 - l * 14, 14); arm(p, 1, 30 + s.T.pitch(s.t) * 34, -48 + Math.sin(s.t * 30) * 2 * p.act, 12); } },
    haegeum: { ko: '해금', sig: 'lead', front(p, s) { const h = s.H.lead, b = bow(h, s) * p.act; at(12, -34, .06, () => { inkline('#7b3d1e', 5, 0, 0, 0, -86); line('#fff', 1.4, 4, 0, 4, -74); S('#a2542a', () => rr(-15, -8, 30, 23, 8)); S('#e6c08d', () => el(-1, 4, 9), 3); line(INK, 6, -8, -76, 12, -76); line(INK, 6, -8, -66, 12, -66); }); arm(p, 1, 18, -78 + (1 - s.T.pitch(s.t)) * 24, 18); const x = -46 + b * 18; arm(p, -1, x, -44, 12); inkline('#e8c79a', 2.5, x, -44, x + 78, -52); } },
    daegeum: { ko: '대금', sig: 'lead', wind: 1, front(p, s) { const k = s.H.lead.k % 2 * 3 * p.act; at(-18, -96, .16 + p.tilt + Math.sin(s.t * 28) * .012 * p.act, () => { inkline('#d6b25c', 11, 0, 0, 106, 0); for (const x of [20, 56, 90]) line('#8c6a26', 3, x, -6, x, 6); for (let i = 0; i < 5; i++) S(INK, () => el(40 + i * 11, -1, 2.6), 0); }); arm(p, -1, 26, -84 + k, 26); arm(p, 1, 62, -78 - k, 4); } },
    janggu: { ko: '장구', sig: 'snare', wide: 1.4, up: -4, front(p, s) { const L = s.H.kick, Q = s.H.snare, a = p.act; S(p.look.pants, () => rr(-48, -30, 96, 27, 14)); at(0, -42, .04, () => { S('#c33d2e', () => { c.moveTo(-54, -30); c.bezierCurveTo(-22, -28, -16, -9, 0, -9); c.bezierCurveTo(16, -9, 22, -28, 54, -30); c.lineTo(54, 30); c.bezierCurveTo(22, 28, 16, 9, 0, 9); c.bezierCurveTo(-16, 9, -22, 28, -54, 30); c.closePath(); }); for (let i = 0; i < 4; i++) { line('#fff3dc', 2, -52, -24 + i * 16, 52, -24 + ((i + 1) % 4) * 16); } S('#fff3dc', () => el(-56 + pulse(L) * 4 * a, 0, 11, 34)); S('#fff3dc', () => el(56 - pulse(Q) * 4 * a, 0, 11, 34)); }); const l = lift(L, .18, .14) * a, r = lift(Q) * a; arm(p, -1, -56 - l * 22, -62 - l * 22, 8); stick(-56 - l * 22, -62 - l * 22, -66 - l * 26, -38 - l * 16, '#8c5a2b', '#e9d3a8'); arm(p, 1, 56 + r * 18, -64 - r * 18, 8); stick(56 + r * 18, -64 - r * 18, 64 + r * 28, -30 - r * 24); } },
    buk: { ko: '북', sig: 'kick', wide: 1.3, front(p, s) { const h = s.H.kick, l = lift(h, .22, .16) * p.act, q = pulse(h) * p.act; at(-14, -42, 0, () => { S('#2f7d6b', () => el(9, 2, 40, 41)); S('#c33d2e', () => el(3, 0, 40, 41), 0); S('#fff3dc', () => el(0, 0, 39)); at(0, 0, h.k * .02, () => { S('#c33d2e', () => c.arc(0, 0, 17, 0, Math.PI), 0); S('#2c5aa8', () => c.arc(0, 0, 17, Math.PI, TAU), 0); S('#c33d2e', () => el(-8.5, 0, 8.5), 0); S('#2c5aa8', () => el(8.5, 0, 8.5), 0); }); }, 1 + q * .05); arm(p, -1, -44, -72, 12); const x = 40 + l * 14, y = -52 - l * 48; arm(p, 1, x, y, 12); stick(x, y, x - 24 + l * 10, y - 8 - l * 18, '#e6c08d'); } }
  };

  // 머리 모양: back 은 얼굴 뒤, front 는 얼굴 위
  const cap = (col, lo = -8) => S(col, () => { c.moveTo(-53, lo + 6); c.bezierCurveTo(-58, -66, 58, -66, 53, lo + 6); c.bezierCurveTo(44, -22, 26, -30, 8, -26); c.bezierCurveTo(-10, -18, -34, -26, -53, lo + 6); });
  const HAIR = {
    bald: {}, short: { f: cap }, spiky: { f(h) { S(h, () => { c.moveTo(-54, 0); [[-66, -26], [-46, -28], [-52, -56], [-28, -46], [-18, -74], [0, -50], [20, -74], [28, -46], [52, -56], [46, -28], [66, -26], [54, 0]].forEach(q => c.lineTo(...q)); c.quadraticCurveTo(30, -24, 14, -14); c.lineTo(6, -26); c.lineTo(-10, -12); c.lineTo(-18, -26); c.quadraticCurveTo(-38, -20, -54, 0); }); } },
    mohawk: { b(h) { S(h, () => { c.moveTo(-18, -40); [[-30, -74], [-12, -64], [-6, -92], [6, -68], [20, -88], [20, -62], [36, -70], [20, -40]].forEach(q => c.lineTo(...q)); c.closePath(); }); }, f(h) { S(h, () => { c.moveTo(-14, -44); c.quadraticCurveTo(0, -18, 14, -44); c.closePath(); }); } },
    long: { b(h) { S(h, () => { c.moveTo(-54, -20); c.bezierCurveTo(-74, 30, -66, 56, -56, 72); c.lineTo(56, 72); c.bezierCurveTo(66, 56, 74, 30, 54, -20); c.closePath(); }); }, f: cap },
    bob: { b(h) { S(h, () => { c.moveTo(-50, -30); c.bezierCurveTo(-74, 10, -66, 40, -48, 42); c.lineTo(48, 42); c.bezierCurveTo(66, 40, 74, 10, 50, -30); c.closePath(); }); }, f(h) { S(h, () => { c.moveTo(-53, 4); c.bezierCurveTo(-60, -68, 60, -68, 53, 4); c.quadraticCurveTo(46, -10, 42, -18); c.lineTo(-42, -18); c.quadraticCurveTo(-46, -10, -53, 4); }); } },
    curly: { b(h) { S(h, () => { for (let i = 0; i < 9; i++) { const a = Math.PI * (1.02 + i * .12); el(50 * Math.cos(a), -8 + 48 * Math.sin(a), 20); } }); }, f(h) { S(h, () => { for (let i = 0; i < 5; i++) el(-32 + i * 16, -38 - (i % 2) * 5, 13); }, 0); } },
    afro: { b(h) { S(h, () => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; el(56 * Math.cos(a), -28 + 48 * Math.sin(a), 20); } }); S(h, () => el(0, -28, 60, 52), 0); }, f(h) { S(h, () => { c.moveTo(-50, -14); c.quadraticCurveTo(0, -40, 50, -14); c.quadraticCurveTo(30, -56, 0, -54); c.quadraticCurveTo(-30, -56, -50, -14); }, 0); } },
    bun: { b(h) { S(h, () => el(0, -60, 21)); }, f: cap }, twin: { b(h) { for (const k of [-1, 1]) S(h, () => { c.moveTo(k * 42, -34); c.bezierCurveTo(k * 96, -46, k * 92, 34, k * 70, 46); c.bezierCurveTo(k * 66, 20, k * 56, 0, k * 42, -34); }); }, f: cap },
    pony: { b(h) { S(h, () => { c.moveTo(20, -46); c.bezierCurveTo(92, -80, 96, 10, 74, 36); c.bezierCurveTo(70, 0, 50, -10, 20, -46); }); }, f: cap },
    slick: { f(h) { S(h, () => { c.moveTo(-52, -4); c.bezierCurveTo(-60, -72, 52, -76, 54, -4); c.bezierCurveTo(48, -30, 10, -44, -30, -30); c.quadraticCurveTo(-48, -24, -52, -4); }); line('#fff5', 3, -26, -44, 20, -50); } },
    dread: { b(h) { for (let i = 0; i < 9; i++) { const x = -56 + i * 14; inkline(h, 9, x * .8, -20, x * 1.12, 34 + (i % 3) * 7); } }, f: cap },
    maestro: { b(h) { S(h, () => { for (const [x, y, r] of [[-52, -14, 22], [52, -14, 22], [-42, -42, 22], [42, -42, 22], [-58, 10, 16], [58, 10, 16]]) el(x, y, r); }); }, f(h) { S(h, () => { c.moveTo(-50, -10); c.bezierCurveTo(-48, -62, 48, -62, 50, -10); c.quadraticCurveTo(0, -56, -50, -10); }); } },
    topknot: { b(h) { S(h, () => el(0, -60, 11, 15)); S('#c33d2e', () => rr(-9, -52, 18, 6, 2), 2.5); }, f: cap },
    braid: { b(h) { for (let i = 0; i < 4; i++) S(h, () => el(46 + i * 3, 24 + i * 15, 10)); S('#c33d2e', () => poly(48, 76, 66, 76, 57, 92), 3); }, f(h) { S(h, () => { c.moveTo(-52, 0); c.bezierCurveTo(-56, -66, 56, -66, 52, 0); c.quadraticCurveTo(38, -30, 0, -44); c.quadraticCurveTo(-38, -30, -52, 0); }); } }
  };
  const HAT = {
    cap(k) { S(k, () => { c.moveTo(-50, -22); c.bezierCurveTo(-48, -72, 48, -72, 50, -22); c.closePath(); }); S(k, () => { c.moveTo(-10, -26); c.bezierCurveTo(30, -36, 78, -30, 80, -16); c.bezierCurveTo(50, -18, 20, -16, -10, -18); c.closePath(); }); },
    beanie(k) { S(k, () => { c.moveTo(-52, -16); c.bezierCurveTo(-54, -80, 54, -80, 52, -16); c.closePath(); }); S('#fff8ea', () => rr(-56, -28, 112, 15, 7)); S('#fff8ea', () => el(0, -68, 9)); },
    fedora(k) { S(k, () => { c.moveTo(-34, -32); c.bezierCurveTo(-38, -76, -8, -74, 0, -66); c.bezierCurveTo(8, -74, 38, -76, 34, -32); c.closePath(); }); S('#f7e3b0', () => rr(-35, -41, 70, 9, 2), 3); S(k, () => el(0, -31, 64, 9)); },
    beret(k) { S(k, () => { c.moveTo(-50, -26); c.bezierCurveTo(-70, -66, 40, -86, 58, -44); c.quadraticCurveTo(54, -26, 40, -28); c.closePath(); }); line(INK, 5, 2, -66, 6, -74); },
    gat() { S('#241c22', () => el(0, -30, 76, 12)); S('#352a32', () => { c.moveTo(-28, -34); c.lineTo(-23, -78); c.quadraticCurveTo(0, -84, 23, -78); c.lineTo(28, -34); c.closePath(); }); line('#c33d2e', 4, -27, -40, 27, -40); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) S(i % 2 ? '#e9a92f' : '#c33d2e', () => el(k * (52 + i), -14 + i * 13, 4), 2); },
    band(k) { S(k, () => { c.moveTo(-52, -24); c.quadraticCurveTo(0, -46, 52, -24); c.lineTo(53, -10); c.quadraticCurveTo(0, -32, -53, -10); c.closePath(); }); S(k, () => { c.moveTo(50, -18); c.lineTo(76, -28); c.lineTo(66, -14); c.lineTo(78, 0); c.closePath(); }); },
    straw(k) { S('#efc977', () => el(0, -30, 72, 11)); S('#efc977', () => { c.moveTo(-36, -32); c.bezierCurveTo(-34, -72, 34, -72, 36, -32); c.closePath(); }); line(k, 7, -34, -38, 34, -38); },
    flower() { for (let i = 0; i < 5; i++) { const x = -40 + i * 20, y = -36 - Math.sin(i / 4 * Math.PI) * 14; S(['#ff7d6b', '#ffd23f', '#fff'][i % 3], () => { for (let j = 0; j < 5; j++) el(x + 6 * Math.cos(j * 1.257), y + 6 * Math.sin(j * 1.257), 5); }, 2.5); S('#f5a623', () => el(x, y, 4), 0); } },
    horns() { for (const k of [-1, 1]) S('#f3e6d0', () => { c.moveTo(k * 22, -46); c.quadraticCurveTo(k * 30, -72, k * 58, -80); c.quadraticCurveTo(k * 56, -50, k * 40, -34); c.closePath(); }); },
    bow(k) { S(k, () => { c.moveTo(30, -48); c.lineTo(10, -64); c.lineTo(10, -36); c.lineTo(50, -62); c.lineTo(54, -34); c.closePath(); }); S(k, () => el(31, -49, 7), 3); }
  };
  const ACC = {
    round() { for (const x of [-20, 20]) S('rgba(255,255,255,.28)', () => el(x, 4, 16), 4); line(INK, 4, -5, 2, 5, 2); },
    shades(k) { S(k, () => { rr(-40, -7, 36, 21, 8); rr(4, -7, 36, 21, 8); }); line(INK, 5, -5, -2, 5, -2); line('#fff9', 4, -33, 0, -24, 0); line('#fff9', 4, 11, 0, 20, 0); },
    star(k) { S(k, () => { for (const x of [-21, 21]) { for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 23, q = i * Math.PI / 5 - Math.PI / 2, X = x + r * Math.cos(q), Y = 4 + r * Math.sin(q); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); } }); },
    phones(k) { S(null, () => c.arc(0, -8, 56, Math.PI * 1.03, -.03 * Math.PI), 13); S(null, () => c.arc(0, -8, 56, Math.PI * 1.03, -.03 * Math.PI), 6, k); for (const q of [-1, 1]) S(k, () => rr(q * 56 - 10, -16, 20, 34, 9)); },
    paint() { c.fillStyle = INK; for (const k of [-1, 1]) { c.beginPath(); poly(k * 20 - 10, 8, k * 20 + 10, 8, k * 20, 34); c.fill(); c.beginPath(); poly(k * 20 - 12, -4, k * 20 + 12, -4, k * 20, -26); c.fill(); } },
    stache() { S(INK, () => { c.moveTo(0, 17); c.bezierCurveTo(-10, 10, -22, 16, -28, 11); c.bezierCurveTo(-26, 26, -8, 28, 0, 21); c.bezierCurveTo(8, 28, 26, 26, 28, 11); c.bezierCurveTo(22, 16, 10, 10, 0, 17); }, 0); },
    plaster() { at(30, -12, .5, () => { S('#fff3dc', () => rr(-12, -5, 24, 10, 4), 2.5); }); },
    sticker() { S('#ffd23f', () => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 9, q = i * Math.PI / 5 - Math.PI / 2; i ? c.lineTo(34 + r * Math.cos(q), 22 + r * Math.sin(q)) : c.moveTo(34, 13); } c.closePath(); }, 2); }
  };
  const TOP = {
    tee(l) { S('#fff', () => el(0, -50, 9), 0); }, stripe(l) { for (let i = 0; i < 3; i++) { c.fillStyle = l.trim; c.fillRect(-40, -68 + i * 14, 80, 6); } },
    leather(l) { S('#f5f0ea', () => poly(-13, -84, 13, -84, 6, -24, -6, -24), 3); S(l.top, () => poly(-13, -84, -30, -70, -12, -56), 3); S(l.top, () => poly(13, -84, 30, -70, 12, -56), 3); for (const x of [-24, 24]) for (let i = 0; i < 3; i++) S('#e6e9ee', () => el(x, -50 + i * 9, 2.4), 0); },
    tails(l) { S('#fff', () => poly(-14, -84, 14, -84, 0, -40), 3); S(l.trim, () => { poly(0, -74, -11, -80, -11, -67); poly(0, -74, 11, -80, 11, -67); }, 2.5); S(GOLD, () => el(0, -36, 2.6), 0); },
    hoodie(l) { S(dark, () => rr(-20, -46, 40, 17, 8), 3); line('#fff', 3, -8, -76, -9, -58); line('#fff', 3, 8, -76, 9, -58); },
    hanbok(l) { S('#fff', () => poly(-16, -86, 0, -56, 5, -62, -8, -88), 2.5); S('#fff', () => poly(16, -86, -4, -54, -10, -60, 8, -88), 2.5); S(l.trim, () => { c.moveTo(4, -58); c.lineTo(12, -60); c.lineTo(18, -24); c.lineTo(9, -24); c.closePath(); }, 2.5); S(l.trim, () => el(8, -58, 8, 5, -.4), 2.5); },
    disco(l) { S(l.trim, () => poly(-16, -86, 0, -52, -32, -70), 3); S(l.trim, () => poly(16, -86, 0, -52, 32, -70), 3); for (let i = 0; i < 9; i++) S('#fff9', () => el(-22 + (i * 17) % 46, -50 + (i * 11) % 24, 2.2), 0); },
    vest(l) { S('#fff', () => poly(-16, -86, 16, -86, 0, -46), 3); S(l.trim, () => poly(-3, -74, 3, -74, 5, -50, 0, -44, -5, -50), 2.5); },
    jersey(l) { c.fillStyle = l.trim; c.fillRect(-40, -34, 80, 6); c.fillStyle = '#fff'; c.font = '700 25px Jua, sans-serif'; c.textAlign = 'center'; c.fillText(l.num, 0, -42); },
    knit(l) { for (let i = 0; i < 4; i++) line(l.trim, 3, -30 + i * 16, -56, -22 + i * 16, -48, -14 + i * 16, -56); S(l.top, () => rr(-17, -84, 34, 10, 5), 3); }
  };

  const SKIN = ['#ffd9b8', '#ffcba4', '#f2b88a', '#d99a6c', '#a86f4a', '#ffe3cb'];
  const HC = { nat: ['#3a2426', '#5a3324', '#2b2430', '#8a5230', '#c98a3c'], pop: ['#ff7fa8', '#ffd23f', '#59c9e8', '#ff8a4c', '#a7e36b', '#fff1dc'], gray: ['#e9e6e4', '#c9c5c8'] };
  // 장르별 옷장: 곡이 바뀔 때마다 여기서 새로 뽑아 입는다
  const STYLE = {
    rock: { hair: ['spiky', 'mohawk', 'long', 'short', 'pony', 'curly'], hc: ['nat', 'pop'], top: ['leather', 'tee', 'stripe', 'leather'], col: ['#e0402f', '#2f2a33', '#f2a31b', '#2f6db5'], pants: ['#3b4a78', '#2c2730', '#51607f'], hat: [0, 0, 0, 'band', 'beanie'], acc: [0, 0, 'shades', 'plaster', 'sticker'], gtr: ['st', 'v'], stand: 1 },
    metal: { hair: ['long', 'long', 'mohawk', 'spiky'], hc: ['nat', 'gray'], top: ['leather'], col: ['#2c2630', '#4a2027', '#39313c'], pants: ['#241f28'], hat: [0, 'horns', 0], acc: ['paint', 'paint', 0, 'shades'], gtr: ['v'], stand: 1 },
    pop: { hair: ['bob', 'twin', 'bun', 'pony', 'short', 'curly'], hc: ['pop', 'pop', 'nat'], top: ['stripe', 'hoodie', 'jersey', 'tee'], col: ['#ff6f91', '#ffd23f', '#4ec6e0', '#ff9455', '#fff1dc'], pants: ['#fff1dc', '#4a78c9', '#ff8fae'], hat: [0, 0, 'bow', 'cap', 'beret'], acc: [0, 'sticker', 'star', 'round'], gtr: ['st'], skirt: .4 },
    acoustic: { hair: ['bob', 'long', 'curly', 'short', 'bun'], hc: ['nat'], top: ['knit', 'knit', 'stripe', 'vest'], col: ['#e5a35c', '#c65f3e', '#f3e2c0', '#7892a8', '#a0524a'], pants: ['#6b4a3a', '#4f5f7f', '#d8bf94'], hat: [0, 'straw', 'flower', 'beanie', 'beret'], acc: [0, 'round', 0], gtr: ['st'], skirt: .3, stand: 1 },
    jazz: { hair: ['slick', 'short', 'curly', 'bald', 'bob'], hc: ['nat', 'nat', 'gray'], top: ['vest', 'tails', 'vest'], col: ['#7a2f3a', '#3a4a5e', '#c69a4a', '#2f2a33'], pants: ['#2f2a33', '#4a3a3a'], hat: ['fedora', 0, 'fedora', 'beret'], acc: ['stache', 'shades', 0, 'round'], gtr: ['st'], stand: 1 },
    funk: { hair: ['afro', 'afro', 'dread', 'curly'], hc: ['nat', 'nat', 'pop'], top: ['disco'], col: ['#f28c1e', '#d8357a', '#1fa39a', '#7a3fb0', '#f2c12e'], pants: ['#fff1dc', '#f2c12e', '#d8357a', '#1fa39a'], hat: [0, 0, 'band'], acc: ['star', 'shades', 'stache', 0], gtr: ['st'], bell: 1 },
    hiphop: { hair: ['dread', 'short', 'bald', 'curly', 'pony'], hc: ['nat', 'nat', 'pop'], top: ['jersey', 'hoodie', 'hoodie'], col: ['#f2c12e', '#e0402f', '#3d8f5f', '#f4efe6', '#3059b8'], pants: ['#4b566e', '#2f2a33', '#8d7a5c'], hat: ['cap', 'beanie', 'cap', 'band', 0], acc: ['shades', 'phones', 0, 'plaster'], gtr: ['st'], chain: .7 },
    edm: { hair: ['spiky', 'twin', 'bob', 'mohawk', 'bun'], hc: ['pop'], top: ['jersey', 'tee', 'hoodie'], col: ['#1ec8c8', '#ff3f9a', '#fff', '#ffe14d', '#3b2f52'], pants: ['#332a40', '#fff', '#ff3f9a'], hat: [0, 0, 'cap'], acc: ['phones', 'star', 'shades', 'phones'], gtr: ['v'] },
    orchestra: { hair: ['slick', 'bun', 'bob', 'curly', 'short', 'pony', 'long'], hc: ['nat', 'nat', 'gray'], top: ['tails'], col: ['#2b2530', '#2b2530', '#35303f'], pants: ['#2b2530'], hat: [0], acc: [0, 0, 'round', 'stache'], gtr: ['st'], skirt: .4, stand: 1 },
    gugak: { hair: ['topknot', 'braid', 'braid', 'topknot'], hc: ['nat'], top: ['hanbok'], col: ['#f2b8c0', '#f4e2a0', '#8fc1d8', '#fff4e2', '#e8785a', '#a8cfa0'], pants: ['#2c5aa8', '#c33d2e', '#fff4e2', '#6a4a8a', '#2f7d6b'], hat: [0, 'gat', 0], acc: [0, 0, 'stache'], gtr: ['st'], skirt: .55 }
  };
  const PERSONA = [
    { ko: '불꽃 열정파', bob: 1.5, sway: 1.3, eye: 'wide', line: '한 음도 대충 안 쳐!' }, { ko: '시크파', bob: .55, sway: .5, eye: 'half', line: '박자? 이미 타고 있어.' },
    { ko: '수줍음쟁이', bob: .7, sway: .7, eye: 'dot', shy: 1, line: '저, 저만 보지 마세요…' }, { ko: '장난꾸러기', bob: 1.3, sway: 1.5, eye: 'wink', line: '틀린 거 아니고 애드리브야!' },
    { ko: '완벽주의자', bob: .6, sway: .6, eye: 'shut', line: '방금 0.01초 빨랐어요.' }, { ko: '느긋파', bob: .8, sway: 1.1, eye: 'happy', line: '음악은 즐기는 거지~' },
    { ko: '무대 체질', bob: 1.2, sway: 1.2, eye: 'dot', line: '조명 나한테 주세요!' }, { ko: '졸음파', bob: .6, sway: .8, eye: 'half', line: '하암… 내 차례야?' }
  ];
  const NICK = '만두 찹쌀 보리 콩이 모찌 단팥 두부 감자 호빵 자두 밤톨 우유 땅콩 완두 귤이 약과 구름 도토리 꿀떡 앵두'.split(' ');
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => { let h = 9; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 0x9E3779B1) ^ h >>> 9; return h >>> 0; };

  function dress(role, genre, seed) {
    const r = rng(hash(role + genre + seed)), pick = a => a[r() * a.length | 0], s = STYLE[genre], base = role.replace(/\d$/, ''), hairC = pick(HC[pick(s.hc)]), top = pick(s.top), col = pick(s.col);
    const l = { skin: pick(SKIN), hair: pick(s.hair), hairC, topK: top, top: col, trim: pick(s.col.filter(x => x !== col).concat('#fff')), pants: pick(s.pants), hat: pick(s.hat), hatC: pick(s.col), acc: pick(s.acc), accC: pick(['#2f2a33', '#e0402f', '#ffd23f', '#fff']), gtr: pick(s.gtr), inst: pick(['#e0402f', '#f2b632', '#2f9fc4', '#f4efe6', '#d8357a', '#3a3440']), num: 1 + (r() * 98 | 0), skirt: r() < (s.skirt || 0), bell: s.bell, chain: r() < (s.chain || 0), stand: s.stand && r() < .8, persona: PERSONA[r() * PERSONA.length | 0], nick: pick(NICK), big: .94 + r() * .14 };
    l.sleeve = l.topK === 'vest' ? '#fff8ea' : l.topK === 'hanbok' ? l.top : l.top; if (genre === 'orchestra') l.trim = '#fff'; if (genre === 'metal') l.inst = pick(['#c4202a', '#f4efe6', '#3a3440']);
    if (base === 'conductor') { l.hair = 'maestro'; l.hairC = '#ece8e6'; l.hat = 0; l.acc = 'round'; l.skirt = false; l.persona = { ko: '마에스트로', bob: .9, sway: 1.2, eye: 'shut', line: '자, 다 같이!' }; }
    if (base === 'dj') { l.acc = 'phones'; if (l.hat === 'band') l.hat = 0; }
    if (l.hat === 'gat') l.hair = 'topknot'; if (R[base].wind && l.acc === 'stache') l.acc = 0; if (l.hat && l.hat !== 'bow' && l.hat !== 'flower' && ['mohawk', 'spiky', 'bun', 'topknot'].includes(l.hair) && l.hat !== 'gat') l.hair = 'short'; if (l.hat && l.hair === 'afro') l.hair = 'curly'; if (l.hat === 'gat' || base === 'pansori') l.skirt = base === 'pansori' && l.skirt;
    return l;
  }

  function face(p, s) {
    const l = p.look, e = l.persona.eye, playing = p.act > .25, blink = p.blink > 0, lx = p.gx * 5, ly = p.gy * 4, lid = l.acc === 'shades' || l.acc === 'star';
    S('rgba(255,110,100,.42)', () => { el(-34 + lx * .5, 21, l.persona.shy ? 12 : 9, 6); el(34 + lx * .5, 21, l.persona.shy ? 12 : 9, 6); }, 0);
    if (!lid) for (const k of [-1, 1]) {
      const x = k * 20 + lx, y = 5 + ly; let m = e; if (blink || (e === 'shut' && playing)) m = 'shut'; if (e === 'wink') m = k > 0 && Math.sin(s.t * .9 + p.id) > .55 ? 'shut' : 'dot'; if (p.excite > .5) m = 'happy';
      if (m === 'shut') S(null, () => c.arc(x, y - 4, 8, .25, Math.PI - .25), 4.2); else if (m === 'happy') S(null, () => c.arc(x, y + 5, 8.5, Math.PI + .2, -.2), 4.4);
      else { const r = m === 'wide' ? 8.6 : 7.2; S(INK, () => el(x, y, r, r * 1.18), 0); S('#fff', () => { el(x - 2.4, y - 3.4, 2.8); el(x + 2.6, y + 3, 1.3); }, 0); if (m === 'half') { S(l.skin, () => c.rect(x - 11, y - 13, 22, 11), 0); line(INK, 4, x - 10, y - 2, x + 10, y - 2); } }
      if (p.excite > .2 || e === 'wide') line(INK, 3.6, x - 8, y - 17 + k * 2, x + 8, y - 17 - k * 2);
    }
    const mv = p.mouthV || 0, X = lx, Y = 23 + ly; if (R[p.base].wind) S('#7a2c33', () => el(X * .4, 26, 4.5 + p.act * 2), 3);
    else if (mv > .08) { S('#7a2430', () => { const q = p.mouthW || 0, w = (9 + mv * 6) * (q < 0 ? 1 + q * .42 : 1 + q * .4), h = (3 + mv * 15) * (q > 0 ? 1 - q * .3 : 1); el(X, Y + h * .4, w, h); }, 3.6); if (mv > .3) S('#ff8d8d', () => el(X, Y + mv * 12 * (p.mouthW > 0 ? 1 - p.mouthW * .3 : 1), (5 + mv * 2) * (1 + (p.mouthW || 0) * .35), 1 + mv * 4), 0); }
    else if (p.excite > .5) S('#7a2430', () => { c.moveTo(X - 11, Y - 3); c.quadraticCurveTo(X, Y + 17, X + 11, Y - 3); c.closePath(); }, 3.6);
    else S(null, () => c.arc(X, Y - 6, 8, .35, Math.PI - .35), 3.8);
    if (l.acc && ACC[l.acc] && l.acc !== 'phones') { c.save(); c.translate(lx, ly); ACC[l.acc](l.accC === '#fff' && l.acc === 'shades' ? '#2f2a33' : l.accC); c.restore(); }
  }

  function draw(ctx, p, s) {
    c = ctx; c.lineCap = 'round'; c.lineJoin = 'round'; const l = p.look, role = R[p.base], up = role.up || 0, moving = p.moving;
    const w = moving ? Math.sin(p.step) : 0, hop = moving ? Math.abs(Math.cos(p.step)) * 9 : 0, sq = p.squash;
    const rear = role.rear && !(!moving && p.act > .1 && Math.floor(s.beat) % 24 > 20) && !moving && p.excite < .5;
    c.fillStyle = 'rgba(30,10,20,.26)'; c.beginPath(); c.ellipse(0, 0, 50 * (role.wide || 1), 11, 0, 0, TAU); c.fill();
    c.save(); c.translate(0, -hop - p.jump); c.scale(l.big, l.big);
    if (role.back) { c.save(); c.translate(0, -up); role.back(p, s); c.restore(); }
    c.translate(0, -up); c.save(); c.scale(p.spin, 1); c.rotate(p.tilt * .5);
    // 다리
    const legs = k => { const x = k * 14, f = w * k * 13; inkline(l.pants, 15, x, -34, x + f, -10); if (l.bell) S(l.pants, () => poly(x + f - 7, -24, x + f + 7, -24, x + f + 15, -5, x + f - 15, -5)); S('#3a2c33', () => el(x + f + k * 4, -5, 13, 7)); }; legs(-1); legs(1);
    c.translate(0, p.dip); c.scale(1 + sq * .06, 1 - sq * .06);
    // 몸통
    const body = () => { c.moveTo(-20, -86); c.bezierCurveTo(-36, -84, -38, -42, -32, -28); c.quadraticCurveTo(0, -18, 32, -28); c.bezierCurveTo(38, -42, 36, -84, 20, -86); c.closePath(); };
    if (l.skirt) S(l.pants === '#2b2530' ? l.top : l.pants, () => { c.moveTo(-26, -52); c.bezierCurveTo(-44, -36, -52, -16, -48, -10); c.quadraticCurveTo(0, 2, 48, -10); c.bezierCurveTo(52, -16, 44, -36, 26, -52); c.closePath(); });
    if (l.topK === 'hoodie') S(l.top, () => el(0, -84, 38, 15));
    S(l.top, body); c.save(); c.beginPath(); body(); c.clip(); if (!rear) TOP[l.topK](l); S(dark, () => { c.moveTo(14, -90); c.quadraticCurveTo(20, -50, 6, -16); c.lineTo(50, -16); c.lineTo(50, -90); }, 0); c.restore(); S(null, body);
    if (l.chain && !rear) { S(null, () => c.arc(0, -74, 19, .3, Math.PI - .3), 7); S(null, () => c.arc(0, -74, 19, .3, Math.PI - .3), 4, GOLD); S(GOLD, () => el(0, -51, 7), 3); }
    // 머리
    c.save(); c.translate(p.hx, -122 + p.hy); c.rotate(p.head); const H = HAIR[l.hair], hd = () => { c.moveTo(0, -48); c.bezierCurveTo(36, -48, 55, -26, 55, 3); c.bezierCurveTo(55, 33, 32, 47, 0, 47); c.bezierCurveTo(-32, 47, -55, 33, -55, 3); c.bezierCurveTo(-55, -26, -36, -48, 0, -48); };
    if (rear) { S(l.skin, hd); S(l.hairC, () => { c.moveTo(-56, 6); c.bezierCurveTo(-60, -64, 60, -64, 56, 6); c.bezierCurveTo(50, 40, -50, 40, -56, 6); }); H.b && H.b(l.hairC); S(l.hairC, () => el(0, -8, 50, 40), 0); for (const x of [-22, 0, 22]) S(null, () => { c.moveTo(x, -36); c.quadraticCurveTo(x * 1.5, 0, x * 1.1, 24); }, 2.5, '#b9b2b4'); }
    else {
      H.b && H.b(l.hairC); for (const k of [-1, 1]) S(l.skin, () => el(k * 53, 7, 9, 10)); S(l.skin, hd); c.save(); c.beginPath(); hd(); c.clip(); S('rgba(150,50,50,.13)', () => { c.moveTo(60, -60); c.lineTo(34, -50); c.bezierCurveTo(56, 0, 34, 34, -10, 48); c.lineTo(60, 60); }, 0); c.restore();
      face(p, s); H.f && H.f(l.hairC); if (l.hair !== 'bald' && H.f) S(lite, () => el(-24, -36, 9, 4, -.5), 0); if (l.acc === 'phones') ACC.phones(l.accC); if (l.hat) HAT[l.hat](l.hatC);
    }
    c.restore();
    role.front(p, s); c.restore(); c.restore();
  }
  self.CAST = { NICK, R, dress, draw, hash, rng, clamp, mix, pulse, INK };
})();

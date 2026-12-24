// Люди с памятью: кто живёт в этой партии, когда вернётся и что помнит. Слова в folk-cast.js и folk-cast2.js.
// s.folk = { cast: [{ k, m отношение, st следующая встреча, due когда, at зарубки, v число обещания, mem память, job, fav, x, y }], order очередь, last }
(() => {
  const G = Gov, { T, clamp, money, bump, abs, fmt } = G, A = G.AFFAIRS, P = G.FOLK, DATE = 'folk_';
  const EASE = .4; // радость группы от личного дела меньше, чем от городского: так сложность осталась прежней
  const START = 4, MOST = 7; // сколько живёт с начала и сколько всего за партию: остальные достанутся другой области
  const roll = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const settle = (s, wait) => { const k = s.folk.order.shift(); if (k) s.folk.cast.push({ k, m: 0, st: P[k].first, due: abs(s) + wait, at: {}, mem: [] }); };
  function folkOf(s) { // состав зависит только от зерна области: общий счётчик случая не трогаем, старая партия получит людей на ходу
    if (!s.folk) { const L = Object.keys(P); s.folk = { cast: [], order: L.map((k, i) => [roll(s.seed || 0, i), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, MOST), last: -9 }; for (let i = 0; i < START; i++) settle(s, [1, 2, 3, 5][i]); }
    return s.folk.cast;
  }
  const find = (s, k) => folkOf(s).find(f => f.k === k), met = f => f.mem.length > 0;
  function since(s, q) { const d = abs(s) - q, y = Math.round(d / 4); return d < 1 ? 'Только что' : d < 2 ? 'В прошлом квартале' : d < 4 ? 'Полгода назад' : y < 2 ? 'Год назад' : y < 5 ? `${['', '', 'Два', 'Три', 'Четыре'][y]} года назад` : `${['Пять', 'Шесть', 'Семь', 'Восемь', 'Девять', 'Десять'][y - 5] || 'Больше десяти'} лет назад`; }
  const ago = (s, f, tag) => since(s, tag && f.at[tag] != null ? f.at[tag] : f.mem[0] ? f.mem[0].q : abs(s));
  function scene(s, f) { let id = f.st; for (let i = 0; i < 3 && id; i++) { const o = P[f.k].sc[id].or, to = o && o(s, f); if (!to) break; id = to; } return id; }

  // В оппозиции бюджета и служб нет: платит штаб, а довольные люди помогают кампании, а не губернатору.
  function fit(s, e) {
    const r = { ...e }; if (r.g) r.g = Object.fromEntries(Object.entries(r.g).map(([k, v]) => [k, v > 0 ? v * EASE : v]));
    if (r.camp > 0) r.camp = Math.round(r.camp * 5) / 10;
    if (!s.out) return r; let c = r.camp || 0;
    if (r.bud) { r.fund = (r.fund || 0) + (r.bud < 0 ? -Math.max(1, Math.round(-r.bud * .4)) : Math.round(r.bud * .3)); delete r.bud; }
    if (r.g) { c += Object.entries(r.g).reduce((a, [k, v]) => a + v * G.GROUPS[k].k, 0) * .6; delete r.g; }
    if (r.riv) { c -= r.riv * .25; delete r.riv; } delete r.press; c = Math.round(c * 10) / 10; if (c) r.camp = c; else delete r.camp;
    return r;
  }
  function done(s, a, r, title) { // что человек запомнил и когда вернётся
    const f = find(s, a.p.k); if (!f) return;
    f.m = clamp(f.m + r.m - (a.mute ? 6 : 0), -100, 100); f.mem.push({ q: abs(s), t: a.mute ? `промолчал. Дело было такое: «${title}»` : r.say, m: r.m });
    if (r.tag && !a.mute) f.at[r.tag] = abs(s); if (r.val != null) f.v = r.val; if (r.job != null) f.job = r.job; if (r.go) r.go(s);
    f.st = r.to || null; f.due = abs(s) + (r.in || 0); if (!f.st && folkOf(s).length < MOST) settle(s, 3);
  }
  for (const k in P) for (const id in P[k].sc) {
    const S = P[k].sc[id], me = P[k];
    A[DATE + k + '_' + id] = { n: S.n, w: () => 0,
      text: s => { const f = find(s, k), t = S.t(s, f), l = f.mem[f.mem.length - 1]; return ((s.out && me.out ? me.out + ' ' : '') + (l && !S.own && !/назад|прошлом квартале/i.test(t) ? `«${since(s, l.q)} ты ${l.t}». ` : '') + t).replace(/([^»])»\.? «/g, (m, c, i) => i > 160 ? m : /[.?!]/.test(c) ? c + ' ' : c + '. '); },
      opts: (s, e, a) => S.o(s, find(s, k)).map(o => { const x = fit(s, o.e), go = x.go; return { n: o.n, d: o.d, e: { ...x, folk: { n: me.n.split(' ')[0], m: o.r.m }, go: (s, e) => { if (go) go(s, e); done(s, a, o.r, S.n); } } }; }) };
  }

  // ---------- кто приходит ----------
  function folkCall(s) { // занимает место случайного дела, не чаще раза в квартал; дольше всех ждавший идёт первым
    const now = abs(s), L = folkOf(s).filter(f => f.st && f.due <= now); if (!L.length || s.folk.last === now || s.inbox.some(a => a.id.startsWith(DATE))) return false;
    const f = L.sort((a, b) => a.due - b.due)[0]; s.folk.last = now; G.add(s, DATE + f.k + '_' + scene(s, f), undefined, { k: f.k }); return true;
  }

  // ---------- союзник открывает вариант в чужом деле ----------
  const ALLY = 30, REST = 6, best = f => f.mem.reduce((a, x) => x.m > a.m ? x : a, f.mem[0]);
  for (const id of new Set(Object.values(P).flatMap(p => Object.keys(p.help || {})))) {
    const was = A[id].opts;
    A[id].opts = (s, e, a) => { const L = was(s, e, a), f = folkOf(s).filter(f => met(f) && f.m >= ALLY && P[f.k].help[id] && !(abs(s) - f.fav < REST)).sort((a, b) => b.m - a.m)[0]; if (!f) return L;
      const o = P[f.k].help[id](s), go = o.e.go; L.splice(L.length - 1, 0, { n: o.n, d: `${o.d ? o.d + '. ' : ''}${P[f.k].n.split(' ')[0]} помнит: «Ты ${best(f).t}». Просить можно раз в полтора года`, e: { ...o.e, folk: { n: P[f.k].n.split(' ')[0], m: 0 }, go: (s, e) => { if (go) go(s, e); f.fav = abs(s); } } }); return L; };
  }

  // ---------- последствия ----------
  const JOB = { council: ['в областном совете', f => f.m >= 0 ? '+1 влияния в квартал' : '−1 влияния в квартал'], staff: ['работает на город', () => '+0,5 влияния в квартал'], rival: ['у твоего соперника', () => 'соперник сильнее на 1,5 каждый квартал'] };
  const dusk = G.dusk, ballot = G.ballot, view = G.view;
  G.dusk = s => { dusk(s); for (const f of folkOf(s)) if (f.job === 'rival') { if (!s.out && s.rival.state === 'free') G.riv(s, 1.5); } else if (f.job) s.inf = clamp(s.inf + (f.job === 'staff' ? .5 : f.m >= 0 ? 1 : -1), 0, 100); };
  const voice = s => clamp(folkOf(s).filter(met).reduce((a, f) => a + clamp(f.m / 60, -1, 1), 0), -3, 3); // каждый приводит или уводит до одного процента
  G.ballot = s => { const v = voice(s); return [...ballot(s), ...(v ? [['Люди, которые тебя помнят', v]] : [])]; };
  G.view = (s, a) => { const v = view(s, a); if (a.id.startsWith(DATE)) v.man = find(s, a.p.k); return v; };
  const folkNight = s => folkOf(s).filter(f => met(f) && Math.abs(f.m) >= 14).sort((a, b) => Math.abs(b.m) - Math.abs(a.m)).map(f => ({ who: P[f.k].n, line: f.m > 0 ? P[f.k].yes : P[f.k].no, side: f.m > 0 ? 1 : -1, d: P[f.k].d }));

  // ---------- где живёт ----------
  const HOME = [T.HOUSE, T.FLAT, T.DACHA];
  function folkHome(s, f) { // дом выбирается один раз; снесли или сгорел, человек переезжает по соседству
    const d = P[f.k].d, D = G.DIST[d]; if (f.x != null && HOME.includes(G.at(s, f.x, f.y))) return f;
    let b = null, bs = 1e9; const n = Object.keys(P).indexOf(f.k), others = folkOf(s).filter(o => o !== f && o.x != null);
    for (let i = 0; i < s.t.length; i++) { if (!HOME.includes(s.t[i])) continue; const x = i % G.N, y = (i - x) / G.N; const v = (G.distOf(s, x, y) !== d ? 40 : 0) + Math.hypot(x - D.x, y - D.y) + roll(i, n) * 6 + (others.some(o => Math.hypot(o.x - x, o.y - y) < 4) ? 20 : 0); if (v < bs) { bs = v; b = { x, y }; } }
    return Object.assign(f, b || { x: D.x, y: D.y }); // в районе ещё нет домов: селится в ближайшем
  }
  const folkWait = (s, f) => { if (!f.st) return ''; const S = P[f.k].sc, w = (S[scene(s, f)].w || S[f.st].w); return w ? w(s, f) : ''; };
  Object.assign(G, { folkOf, folkIs: (s, k) => folkOf(s).some(f => f.k === k && met(f)), folkAgo: ago, folkSince: since, folkCall, folkNight, folkHome, folkWait, folkJob: f => f.job ? JOB[f.job].map(x => typeof x === 'string' ? x : x(f)) : null, folkVoice: voice, folkMet: met, FOLK_ALLY: ALLY, FOLK_REST: REST, folkBest: best });
})();

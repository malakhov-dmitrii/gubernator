// Обучение: первый год механики открываются по одной. Живёт в s.guide; без него открыто всё, и расчёт идёт как раньше.
{
  const G = Gov;
  // k — шаг, opens — что открывает, gap — сколько недель выждать после прошлого шага, from — не раньше недели, done — засчитан сам
  const STEPS = [
    { k: 'home', done: s => s.sites.some(p => p.k === 'homes') || !!s.opened },
    { k: 'time', opens: ['time'] },
    { k: 'ask', opens: ['ask'], gap: 1, done: s => !s.inbox.length },
    { k: 'votes', opens: ['votes'] },
    { k: 'city', opens: ['city'], when: s => !s.sites.some(p => p.k === 'homes'), gap: 1 },
    { k: 'inf', opens: ['inf'], gap: 3 },
    { k: 'me', opens: ['me'], gap: 4 },
    { k: 'deals', opens: ['deals'], gap: 4 },
    { k: 'laws', opens: ['laws', 'purse'], gap: 5 },
    { k: 'folk', opens: ['folk'], gap: 5 },
    { k: 'roads', opens: ['roads'], gap: 4 },
    { k: 'dist', opens: ['dist'], gap: 4 },
    { k: 'cap', opens: ['cap'], gap: 4 },
    { k: 'rival', opens: ['rival'], gap: 5 },
    { k: 'team', opens: ['team'], gap: 5 },
    { k: 'goals', opens: ['goals'], gap: 4 }
  ];
  const know = (s, k) => !s.guide || s.guide.open.includes(k);
  const step = s => s.guide && s.guide.on ? STEPS[s.guide.at] : null;
  const learn = (s, k) => { if (!know(s, k)) s.guide.open.push(k); };
  const guideStart = s => { s.guide = { at: 0, on: false, w: s.week, open: [] }; guideTick(s); };
  function pass(s) { const g = s.guide; if (!g) return; g.at++; g.on = false; g.w = s.week; guideTick(s); }
  function guideTick(s) {
    const g = s.guide; if (!g) return; if (s.out || s.term > 1 || g.at >= STEPS.length && s.week - g.w > 1) { s.guide = null; return; }
    const p = STEPS[g.at]; if (!p) return;
    if (g.on) { if (p.done ? p.done(s) : g.at > 5 && s.week - g.w > 4) pass(s); return; } // не нажал за месяц: открываем дальше
    if (p.opens && p.opens.every(k => know(s, k))) return pass(s); // сам туда уже зашёл
    if (s.week - g.w < (p.gap || 0) || s.inbox.length || p.when && !p.when(s)) return;
    g.on = true; g.w = s.week; for (const k of p.opens || []) learn(s, k); if (p.k === 'ask') G.add(s, 'yard');
  }
  // Пока раздел закрыт, дела про него не приходят.
  const LATE = { rivalHit: 'rival', quarter: 'rival', center: 'cap', capCheck: 'cap', sponsor: 'me' };
  const early = (s, k) => !!s.guide && !!LATE[k] && !know(s, LATE[k]);
  Object.assign(G, { GUIDE: STEPS.map(p => p.k), know, learn, early, guideStart, guideStep: s => step(s)?.k || '', guidePass: pass, guideTick });
}

// Ночь выборов: тот же итог, что даёт election, но разложенный по районам, и решения, которые его меняют.
// Автоигроки сюда не заходят: s.night появляется, только когда ночь открыл интерфейс (G.night.open).
(() => {
  const G = Gov, { clamp, rnd, bump, money, say, O, riv } = G, r1 = v => Math.round(v * 10) / 10, fmt = v => String(r1(v)).replace('.', ',').replace('-', '−'); // десятая важна: 49,8 и 50 это разные исходы
  const HELD = { local: 'Районы', group: 'Настроения групп' }, OUT = { local: 'Твоя работа в районах', group: 'Недовольство губернатором' };
  const shown = v => v < 50 ? Math.min(49.9, r1(v)) : r1(v); // 49,97 это поражение, и писать «50» нельзя
  const need = (s, inf, fund = 0) => s.inf < inf ? `Нужно ${inf} влияния, есть ${Math.floor(s.inf)}` : s.fund < fund ? `Нужно ${fund} млн в штабе, есть ${Math.floor(s.fund)}` : '';

  // ---------- районы ----------
  // Голос района = среднее по области + чем его жители и улицы отличаются от средних. Взвешенная сумма всегда равна итогу.
  function split(s, v) {
    const L = Object.values(G.districts(s)).filter(d => d.share > 0), all = L.reduce((a, d) => a + d.share, 0), out = !!s.out, N = out ? OUT : HELD, B = G.ballot(s), part = n => (B.find(p => p[0] === n) || [0, 0])[1], cg = part(N.group), kg = out ? -.6 : 1.15;
    for (const d of L) { d.share /= all; d.gm = Object.entries(G.DIST[d.k].mix).reduce((a, [g, x]) => a + x * s.g[g], 0); d.loc = out ? d.b * .9 : d.local * .6; }
    const avg = f => L.reduce((a, d) => a + d.share * f(d), 0), gm = avg(d => d.gm), lm = avg(d => d.loc);
    for (const d of L) { d.dg = kg * (d.gm - gm); d.dl = d.loc - lm; }
    const t = Math.min(1, ...L.map(d => { const x = d.dg + d.dl; return x > 0 ? (96 - v) / x : x < 0 ? (4 - v) / x : 1; }));
    return L.map(d => {
      const x = v + t * (d.dg + d.dl), sum = Object.values(d.why).reduce((a, b) => a + b, 0);
      const why = [[`Жители о ${out ? 'губернаторе' : 'тебе'}: ${Math.round(d.gm)} из 100`, cg + d.dg], ...(out ? [['Твоя работа здесь', d.loc]] : Object.entries(d.why).map(([n, w]) => [n[0].toUpperCase() + n.slice(1), sum ? w / sum * d.loc : 0]))];
      return { k: d.k, n: d.n, share: d.share, pop: d.pop, v: x, why: [...why, [out ? 'Общее: кампания, фора власти, союзники' : 'Общее: кампания, соперник, столица', x - 50 - why.reduce((a, w) => a + w[1], 0)]].map(([n, w]) => [n, r1(w)]) };
    });
  }
  // Порядок протоколов: при тех же числах выбираем тот, где счёт дольше остаётся неясным.
  function order(s, L) {
    let best = null, top = -1e9; const go = (left, seq) => {
      if (!left.length) { let a = 0, b = 0, side = 0, p = rnd1(seq) * .6; seq.forEach((d, i) => { a += d.share * d.v; b += d.share; const m = a / b - 50; if (side && Math.sign(m) !== side) p += 3; side = Math.sign(m) || side; p -= Math.min(6, Math.abs(m)) * (i + 1) / 12; }); if (p > top) { top = p; best = seq; } return; }
      for (const d of left) go(left.filter(x => x !== d), [...seq, d]);
    }, seed = rnd(s) * 1e6, rnd1 = q => G.hash(q.reduce((a, d) => a * 7 + d.k.charCodeAt(0) % 7, 0) % 9973, Math.floor(seed), 5);
    go(L, []); return best;
  }
  const total = n => n.D.reduce((a, d) => a + d.share * d.v, 0);
  const score = n => { const L = n.D.slice(0, n.i), b = L.reduce((a, d) => a + d.share, 0); return { part: b, v: b ? L.reduce((a, d) => a + d.share * d.v, 0) / b : null }; };
  function sync(s) { // итог, фаза и таблица причин всегда говорят одно и то же
    const n = s.night, v = total(n); s.phase = v >= 50 ? 'won' : 'lost';
    s.vote = { v: shown(v), parts: [...n.parts, ...n.adj.map(a => [a.n, r1(a.x)])] };
  }
  function shift(s, d, x, n) { // x — проценты области, приходят в один район
    d ||= [...s.night.D].sort((a, b) => b.share - a.share)[0]; const v = clamp(d.v + x / d.share, 2, 98), got = (v - d.v) * d.share; d.v = v; s.night.adj.push({ n, x: got, d: d.k }); sync(s); return got;
  }

  // ---------- кто сегодня в силе ----------
  const cop = s => G.cop(s), foe = s => s.out || G.foe(s) && !s.rival.truce;
  const muscle = s => s.out ? cop(s).mood > 15 ? 0 : 50 : foe(s) && s.rival.str >= 45 ? s.rival.str : 0; // губернатор давит, если полиция не на твоей стороне
  const police = s => cop(s).mood < (s.out ? 15 : -10) ? `Полиция не поможет: отношения ${Math.round(cop(s).mood)}, нужно ${s.out ? 15 : -10}` : '';
  const risk = (s, dirty) => { const now = clamp(.12 + dirty * .1 + s.komp * .02 + (foe(s) ? s.rival.str / 500 : 0), .15, .7); return { now, year: Math.min(.5, .2 + dirty * .1) }; };
  const pct = x => `${Math.round(x * 100)}%`, sum = r => `Всплывёт завтра: ${pct(r.now)}. Через год: ещё ${pct((1 - r.now) * r.year)}`;
  const big = L => [...L].sort((a, b) => b.share - a.share)[0];

  function open(s) {
    if (s.night || !s.vote || s.phase !== 'won' && s.phase !== 'lost') return s.night;
    const v = clamp(50 + G.ballot(s).reduce((a, p) => a + p[1], 0), 12, 88);
    const n = { base: v, risk: null, pressed: 0, i: 0, adj: [], ev: [], log: [], parts: s.vote.parts, r: Array.from({ length: 8 }, () => rnd(s)), dirty: 0, re: 0, end: null };
    n.D = order(s, split(s, v)); s.night = n;
    if (muscle(s)) { const at = n.D.length > 3 ? 2 : 1, d = big(n.D.slice(at, -1).length ? n.D.slice(at, -1) : n.D.slice(at)); if (d) n.ev.push({ k: 'rival', at: n.D.indexOf(d), d: d.k, x: d.share * clamp(3 + (muscle(s) - 45) * .08, 3, 6) }); }
    if (n.D.length > 2) n.ev.push({ k: 'last', at: n.D.length - 1 });
    const talk = (G.folkNight ? G.folkNight(s) : []) || []; n.folk = {};
    for (const f of talk) if (f && f.line && f.d && !n.folk[f.d]) n.folk[f.d] = { who: f.who, line: f.line, side: f.side };
    for (const f of talk) if (f && f.line && !f.d) { const d = n.D.find(d => !n.folk[d.k]); if (d) n.folk[d.k] = { who: f.who, line: f.line, side: f.side }; }
    sync(s); return n;
  }

  // ---------- решения ночью ----------
  // Каждое: n название, d что будет, no почему нельзя, go. Последнее в списке — ничего не делать, его же берёт пропуск.
  const press = (s, k, d, x, t) => { const n = s.night; n.risk = risk(s, n.dirty + k); n.dirty += k; s.komp += k; n.pressed += shift(s, d, x, t); };
  const note = (s, t) => { s.night.last = t; s.night.log.push(t); };
  function callers(s) { // кто может помочь ещё не посчитанному району
    const word = s.deals.filter(d => s.ents[d.ent].open).map(d => ({ e: s.ents[d.ent], deal: d })), hook = s.ents.filter(e => e.open && !e.city && e.hook > 0 && !word.some(w => w.e === e)).map(e => ({ e }));
    return [...word, ...hook].map(c => ({ ...c, x: clamp(.5 + c.e.size * .35, .6, 1.4), p: c.deal ? clamp(.35 + c.e.honest * .5 + c.e.mood / 250, .2, .95) : 1 })).sort((a, b) => b.x * b.p - a.x * a.p).slice(0, 2);
  }
  const EV = {
    rival: (s, e) => { const n = s.night, d = n.D.find(d => d.k === e.d), x = r1(e.x), R = s.rival.n;
      return { n: `${d.n}: протокол задерживают`, who: R, t: `Люди соперника закрылись с комиссией. Соперник: ${R}, ${s.out ? 'и за ним кабинет губернатора' : `сила ${Math.round(s.rival.str)} из 100`}. Если не вмешаться, область потеряет ${fmt(x)}% голосов за тебя.`, opts: [
        { n: 'Послать наблюдателей', d: 'Голоса останутся на месте. Могут и поймать за руку', c: '10 влияния', no: need(s, 10), go: () => { s.inf -= 10; if (n.r[0] < .45) { if (s.out) s.paper++; else s.rival.dirt = Math.min(3, s.rival.dirt + 1); riv(s, -4); note(s, `${d.n}: наблюдатели сняли всё на камеру. Голоса целы, ${s.out ? 'в столе новая папка на губернатора' : 'в папке на соперника новая история'}`); } else note(s, `${d.n}: наблюдатели сели рядом с комиссией. Голоса целы`); } },
        { n: 'Надавить в ответ', d: `Плюс ${fmt(x)}% вместо минуса. ${sum(risk(s, n.dirty + 1))}`, c: '25 влияния', no: need(s, 25) || police(s), go: () => { s.inf -= 25; press(s, 1, d, e.x, `Ночь: твой нажим, ${d.n}`); note(s, `${d.n}: комиссию убедили твои люди. Плюс ${fmt(x)}%, и след остался`); } },
        { n: 'Ждать протокола', d: `Минус ${fmt(x)}%. Пересчёт потом может это вернуть`, go: () => { n.stolen = -shift(s, d, -e.x, `Ночь: нажим соперника, ${d.n}`); note(s, `${d.n}: протокол принесли без подписи наблюдателя. Минус ${fmt(x)}%`); } }] }; },
    last: (s, e) => { const n = s.night, d = n.D[n.i], v = total(n), C = callers(s);
      return { n: 'Остался последний район', t: `${d.n}, ${pct(d.share)} голосов области. Штаб ждёт итог ${fmt(shown(v))}%, нужно 50%. Участки у заводов ещё открыты.`, opts: [
        ...C.map((c, j) => ({ n: `Позвонить: ${c.e.who}`, d: `${c.deal ? `Обещал помочь, теперь пусть везёт смену голосовать. Сдержит слово: ${pct(c.p)}. Прежнее обещание сгорит` : 'Ты знаешь лишнее о его делах. Привезёт смену, но рычаг ослабнет'}`, c: `+${fmt(r1(c.x))}%`, go: () => { if (c.deal) { s.deals = s.deals.filter(q => q !== c.deal); c.e.deals++; } else { c.e.hook--; c.e.mood = clamp(c.e.mood - 8, -100, 100); }
          if (n.r[1 + j] < c.p) { if (c.deal) c.e.kept++; shift(s, d, c.x, `Ночь: автобусы, ${c.e.who}`); note(s, `${c.e.n}: смена приехала голосовать. Плюс ${fmt(r1(c.x))}%`); } else note(s, `${c.e.who} не берёт трубку. Обещание сгорело`); } })),
        ...(n.dirty ? [] : [{ n: 'Надавить на комиссию', d: sum(risk(s, 1)), c: '+1,5%, 25 влияния', no: need(s, 25) || police(s), go: () => { s.inf -= 25; press(s, 1, d, 1.5, `Ночь: твой нажим, ${d.n}`); note(s, `${d.n}: в комиссии поняли намёк. Плюс 1,5%, и след остался`); } }]),
        { n: 'Ждать честного счёта', d: 'Как проголосовали, так и будет', go: () => note(s, 'Штаб молча ждёт последний протокол') }] }; },
  };
  function ask(s) { // последний район обсуждаем, только если решается исход и есть что делать
    const n = s.night, e = n && !n.end && n.ev.find(e => !e.done && e.at === n.i); if (!e) return null; const gap = total(n) - 50, q = { ...EV[e.k](s, e), e };
    return e.k === 'last' && (gap < -4 || gap > 2 || q.opts.filter(o => !o.no).length < 2) ? null : q;
  }
  function pick(s, i) { const q = ask(s), o = q && q.opts[i]; if (!o || o.no) return false; q.e.done = 1; o.go(); G.calc(s); return true; }
  function count(s) { const n = s.night; if (!n || n.i >= n.D.length || ask(s)) return null; const d = n.D[n.i++]; n.last = null; return d; }
  function skip(s) { // к итогу одним касанием. Останавливаемся, только если молчание само отняло бы победу
    const n = s.night; while (n.i < n.D.length) { const q = ask(s); if (q) { if (q.e.k === 'rival' && total(n) >= 50 && total(n) - q.e.x < 50) return false; pick(s, q.opts.length - 1); } else count(s); } return true;
  }

  // ---------- последнее слово ----------
  const NEAR = 1, FAR = 3, SWING = 1.2;
  // known: сколько голосов пересчёт вернёт с вероятностью 80% (украденные минус твой нажим), сверху обычная погрешность
  const even = gap => clamp((SWING - gap) / (2 * SWING), 0, 1), flip = (gap, known) => .8 * even(gap - known) + .2 * even(gap);
  function recount(s) { const n = s.night, known = (n.stolen || 0) - n.pressed, x = (n.r[4] < .8 ? known : 0) + (n.r[5] * 2 - 1) * SWING; n.re = 1; return shift(s, known && n.D.find(d => d.k === (n.adj[0] || {}).d), x, 'Пересчёт'); }
  function final(s) { // что можно сделать, когда все районы сдали протоколы
    const n = s.night; if (!n || n.end || n.i < n.D.length) return null; const v = total(n), won = v >= 50, gap = Math.abs(v - 50), gapT = fmt(Math.max(.1, r1(gap)));
    if (won) {
      const calls = foe(s) && gap <= NEAR && !n.re;
      return { won, n: calls ? `${s.rival.n} требует пересчёта` : 'Итог за тобой', t: calls ? `Перевес ${gapT}%, а пересчёт двигает итог до ${fmt(SWING)}% в любую сторону.` : `Перевес ${gapT}%.${n.dirty ? ' Утром спросят, как считали.' : ''}`, opts: calls ? [
        { n: 'Согласиться на пересчёт', d: `Проиграть можно: ${pct(flip(gap, n.pressed - (n.stolen || 0)))}. Устоишь: бюджетники +4, рабочие +3, соперник слабее`, go: () => { n.fair = 1; recount(s); if (s.phase === 'won') { n.end = 'open'; note(s, 'Пересчитали при всех. Победа устояла'); } else note(s, 'Пересчёт отнял победу'); } },
        { n: 'Отказать', d: 'Победа останется. Бюджетники −3, соперник +8 силы: у него появился козырь', go: () => { n.end = 'refuse'; note(s, 'В пересчёте отказано'); } }] : [{ n: 'Признать итог', d: '', go: () => { n.end = 'yes'; } }] };
    }
    const lost = n.stolen || 0, far = gap > NEAR + lost, kind = n.dirty ? 0 : n.re && !n.fair ? .5 : 1, p = flip(gap, lost - n.pressed), r = risk(s, n.dirty + 2);
    return { won, n: `Не хватило ${gapT}%`, t: n.stolen > 0 && !n.re ? `В протоколах соперника пропало ${fmt(lost)}%. ${lost >= gap ? 'Этого хватило бы для победы, и пересчёт их ищет.' : 'Но и с ними до 50% не хватает.'}` : n.re ? 'Пересчёт не помог.' : 'Последнее слово за тобой.', opts: [
      { n: 'Признать поражение', d: kind ? `Уважение: кампания +${4 * kind}, влияние +${10 * kind}, отношения с соперником теплее` : 'После нажима на комиссию в красивый жест не поверят', go: () => { n.end = 'yes'; n.kind = kind; } },
      { n: 'Требовать пересчёта', d: n.re ? 'Уже пересчитали' : far ? `Назначают при разрыве до ${fmt(NEAR + lost)}%, у тебя ${gapT}%` : `Шанс ${pct(p)}, счёт может и упасть. Не выйдет: уважения вдвое меньше`, c: `${money(s, 3)} млн из штаба`, no: n.re || far ? ' ' : need(s, 0, money(s, 3)), go: () => { s.fund -= money(s, 3); const x = recount(s), t = `${x < 0 ? 'минус' : 'плюс'} ${fmt(Math.abs(r1(x)))}%`; if (s.phase === 'won') { n.end = 'back'; note(s, `Пересчёт: ${t}. Победа твоя`); } else note(s, `Пересчёт: ${t}. Итог прежний`); } },
      { n: 'Надавить на комиссию', d: gap > FAR ? `Возьмутся при разрыве до ${fmt(FAR)}%, у тебя ${gapT}%` : `Победа, но все группы −6 и соперник +15 силы. ${sum(r)}`, c: '40 влияния', no: gap > FAR ? ' ' : need(s, 40) || police(s), go: () => { s.inf -= 40; press(s, 2, big(n.D.filter(d => (98 - d.v) * d.share > gap + .2)), gap + .2, 'Нажим на комиссию'); n.end = 'force'; note(s, 'К утру протоколы переписали'); } }] };
  }
  function close(s, i) { const f = final(s), o = f && f.opts[i]; if (!o || o.no) return false; o.go(); G.calc(s); return true; }

  // ---------- что из этого вышло ----------
  // Список последствий один: его и показывает экран итога, и применяет after.
  function fate(s) {
    const n = s.night, won = s.phase === 'won', L = [], out = !!s.out; if (!n || !n.end) return L;
    if (n.dirty) { const r = n.risk; n.leak ??= n.r[6] < r.now ? 'now' : n.r[7] < r.year ? 'year' : 'no'; }
    const add = (t, bad, go) => L.push({ t, bad, go });
    if (n.end === 'force') add('Недоверие: все группы −6, соперник +15 силы', 1, s => { bump(s, { w: -6, p: -6, v: -6, b: -6 }); riv(s, 15); });
    if (n.end === 'open') add('Уважение: бюджетники +4, рабочие +3, соперник −8 силы', 0, s => { bump(s, { p: 4, w: 3 }); riv(s, -8); });
    if (n.end === 'refuse') add('Недоверие: бюджетники −3, соперник +8 силы', 1, s => { bump(s, { p: -3 }); riv(s, 8); });
    if (n.end === 'back') add('Победа после пересчёта: соперник +5 силы, он не согласен', 1, s => riv(s, 5));
    if (n.end === 'yes' && !won && n.kind) add(`Уважение за честный уход: кампания +${4 * n.kind}, влияние +${10 * n.kind}`, 0, s => { s.camp += 4 * n.kind; s.inf = clamp(s.inf + 10 * n.kind, 0, 100); s.rival.mood = clamp(s.rival.mood + 20, -100, 100); });
    if (n.leak === 'now') add(`Утром всплыло давление на комиссию: ${won ? 'рабочие, бюджетники и деревни −6, соперник +10 силы' : 'кампания −3'}`, 1, s => { if (won) { bump(s, { w: -6, p: -6, v: -6 }); riv(s, 10); } else s.camp -= 3; });
    else if (n.dirty) add('Утром о давлении молчат. Может всплыть через год', 1, s => { if (n.leak === 'year') s.later.push({ q: s.q + 4, id: s.out ? 'nightDueOut' : 'nightDue', p: {} }); });
    return L;
  }
  const next = G.next;
  G.next = s => {
    const n = s.night, L = fate(s), v = s.vote, won = s.phase === 'won'; delete s.night; next(s); if (!n || !n.end) return;
    for (const f of L) f.go(s); say(s, `Выборы: ${fmt(v.v)}% за тебя, ${won ? 'победа' : 'поражение'}${n.re ? ' после пересчёта' : ''}`, won ? 'good' : 'bad'); G.calc(s);
  };

  const due = out => ({ out, n: 'Всплыла ночь выборов', w: () => 0, text: () => 'Год назад в комиссию приезжали твои люди. Теперь секретарь комиссии принёс в газету черновик протокола с настоящими цифрами.', opts: s => [
    O('Признать и извиниться', { komp: -1.5, ...(out ? { camp: -2 } : { g: { p: -4, w: -3 }, riv: 4 }) }, 'Больно, но на этом закончится'), O('Уговорить редакцию', { fund: -money(s, 8), komp: 1 }, 'Газета промолчит, след останется'), O('Назвать подделкой', out ? { camp: -4 } : { g: { p: -6, w: -4, v: -3 }, riv: 10 }, 'Подпись на черновике настоящая, поверят не тебе')] });
  Object.assign(G.AFFAIRS, { nightDue: due(false), nightDueOut: due(true) });
  G.night = { open, ask, pick, count, skip, final, close, fate, score, total, shown, fmt };
})();

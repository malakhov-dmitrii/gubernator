// Особые начала: свой город, своя беда, свои рычаги и своя цель. Дополняет Gov последним.
// s.from — ключ начала, s.saga — всё, что помнит только оно. Обычная партия этих полей не имеет.
(() => {
  const G = Gov, { T, clamp, rnd, law, money, bump, rating, O, add, say, live, fmt, left } = G, A = G.AFFAIRS;
  const num = n => Math.round(n).toLocaleString('ru-RU'), of = (s, k) => s.from === k, pit = s => s.ents[0];
  const YARD = [.6, 1.6, .65, .15]; // сколько приезжих: весна, лето, осень, зима
  const season = s => YARD[s.q % 4], openPit = s => of(s, 'mine') && pit(s).open;
  const heavy = s => G.blockers(s).filter(b => b.v > .25).length;

  // sway — счётчики начала: границы, подпись в последствиях решения и хорошо ли, когда растёт
  const SWAY = {
    ore: { lim: [0, 400], t: v => `Угля ${v > 0 ? 'больше' : 'меньше'} на недель: ${Math.abs(v)}` }, work: { lim: [0, 9000], t: v => `Новых мест: ${v}` },
    trust: { lim: [0, 100], t: v => `Доверие ${v > 0 ? '+' : ''}${fmt(v)}` }, coast: { lim: [0, 100], t: v => `Общего берега ${v > 0 ? '+' : ''}${v}%` },
    rent: { lim: [.02, .5], bad: true, t: v => `Сдаётся приезжим ${v > 0 ? '+' : ''}${Math.round(v * 100)}% жилья` },
  };
  const sway = (s, k, v) => { if (s.saga) s.saga[k] = clamp((s.saga[k] || 0) + v, ...SWAY[k].lim); };

  const HEAPS = [[17, 27], [23, 21]]; // терриконы
  const E = (n, who, kind, jobs, dirt, health, what) => ({ n, who, kind, jobs, dirt, health, what });
  const START = {
    mine: { n: 'Последняя шахта', town: 'Угольный', hard: 3,
      woe: 'Город живёт одной шахтой, а угля в ней на два с половиной года.', want: 'Дать людям 9 000 мест не на шахте и своё тепло.',
      diff: ['Шахта кормит 4 из 10 семей и греет весь город, а магазины живут шахтёрской зарплатой', 'Сам решаешь, как быстро добывать: деньги сейчас или время', 'Раз в квартал можно переучить смену: шахта теряет людей, город получает мастерские', 'Промышленный парк и новый рудник сюда не приедут'],
      at: { x: 17, y: 30, k: .8 }, no: { indu: 'Далеко от железной дороги, сюда не поедут', mine: 'Второй рудник здесь копать нечего' },
      way: { ents: [E('Шахта «Глубокая»', 'Фома Угольков', 'metal', 3700, 38, 56, 'уголь'), E('Крепёжный лес', 'Зоя Еловая', 'wood', 380, 5, 52, 'лес'), E('Совхоз «Тепличный»', 'Прохор Грядкин', 'agro', 420, 4, 54, 'овощи'), E('Шахтострой', 'Игорь Отбойный', 'build', 380, 2, 52, 'стройку'), E('Ремзавод «Кирка»', 'Эмма Винтова', 'tech', 380, 0, 50, 'станки')],
        at: { 0: [10, 34], 1: [21, 50] }, tile: (s, x, y, t) => t === T.FOREST && x < 40 && (G.hash(x, y, 71) < .55 || HEAPS.some(([a, b]) => Math.hypot(x - a, y - b) < 6)) ? T.MEADOW : t,
        s: { pop: 14500, budget: 45, g: { w: 50, p: 48, v: 46, b: 50 }, saga: { ore: 130, mode: 'even', work: 0, heaps: HEAPS } } },
      build(s) { G.settle(s, 'w'); fill(s, 1.04); },
      calc(s, c) { const g = s.saga, e = pit(s), pay = G.jobs(e) / 1000 * 3.4, m = MODES.mine[g.mode].pay; c.jobs += g.work - Math.min(c.shop * 110, s.pop * .207) * .4; return e.open ? { sv: { heat: 34 }, in: m > 0 ? { 'Добыча на износ': pay * m } : {}, out: m < 0 ? { 'Бережная добыча': -pay * m } : {} } : {}; },
      parts: s => { const jobs = s.c.jobs - (pit(s).open ? G.jobs(pit(s)) : 0), q = s.c.sv.heat, own = q.have - (pit(s).open ? 34 : 0); return [
        { n: 'Рабочих мест не на шахте', now: jobs, need: 9000, tip: 'Мастерские, рынки, деловые кварталы, новые заводы. В Синих горах можно построить курорт' }, { n: 'Своё тепло, Гкал', now: own, need: Math.round(q.need), tip: 'Сейчас греет шахта. Встанет она, встанет и тепло: нужна своя котельная' }]; },
      week(s) { const g = s.saga, e = pit(s), c = s.c; if (!e.open) return;
        const share = G.jobs(e) / Math.max(1, c.jobs); if (!(g.hold > s.week)) s.pop = Math.max(3000, Math.round(s.pop * (1 - .0022 * share)));
        g.ore = Math.max(0, g.ore - MODES.mine[g.mode].use); if (g.ore > 0) return;
        e.open = false; e.shut = s.week; e.told = 1; s.rev++; G.calc(s); say(s, `Уголь кончился: ${e.n} закрывается. Без работы осталось ${num(G.jobs(e))} человек`, 'bad'); add(s, 'pitAfter'); },
      line: s => pit(s).open ? { n: 'Угля осталось', v: `${num(s.saga.ore / MODES.mine[s.saga.mode].use)} нед.`, d: `На шахте ${num(G.jobs(pit(s)))} мест. Она же даёт 34 Гкал тепла` } : { n: 'Шахта', v: 'закрыта', d: 'Город теперь живёт без неё' },
      end: 'Последняя смена поднялась наверх, а город этого почти не заметил. Утром автобусы повезли людей в мастерские, и никто не уехал на север.' },

    resort: { n: 'Жемчужный берег', town: 'Жемчужный', hard: 2,
      woe: 'Дома сдают приезжим, местным негде жить. Берег раскупают.', want: 'Вернуть местным жильё на целый год и открыть всем 60% берега.',
      diff: ['Доход зависит от времени года: летом густо, зимой пусто', 'Сам решаешь, сколько жилья можно сдавать приезжим', 'Берег уходит под заборы, но его можно выкупать обратно', 'Высоток и заводов у моря строить нельзя'],
      at: { x: 47, y: 72, k: .95 }, no: { dense: 'Высотки закроют море, курорт их не разрешит', indu: 'У моря заводы не строят', port: 'Порт прогонит отдыхающих' },
      way: { ents: [E('Рыбзавод «Прибой»', 'Тимур Неводов', 'metal', 800, 34, 52, 'рыбу'), E('Верфь «Киль»', 'Нина Парусова', 'wood', 400, 5, 56, 'лодки'), E('Винодельня «Лоза»', 'Давид Виноградов', 'agro', 700, 4, 62, 'вино'), E('Курортстрой', 'Эдуард Набережный', 'build', 700, 2, 64, 'стройку'), E('Отели «Лагуна»', 'Жанна Шезлонгова', 'tech', 1500, 3, 64, 'отдых')],
        at: { 0: [63, 62], 1: [62, 69], 4: [53, 69] }, tile: (s, x, y, t) => t === T.FOREST && y > 52 && G.hash(x, y, 72) < .5 ? T.MEADOW : t,
        s: { pop: 17000, budget: 80, fund: 6, g: { w: 44, p: 47, v: 48, b: 60 }, saga: { mode: 'free', rent: .42, coast: 48, year: 0 } } },
      build(s) { G.settle(s, 's'); raise(s, 'beach'); fill(s, .74); },
      calc(s, c) { const g = s.saga, all = c.housing, y = season(s), taken = g.taken = Math.round(all * g.rent * (.55 + y * .3)); c.housing = all - taken; c.jobs += (y - .4) * taken * .28;
        return { jam: y > 1 ? 7 : 0, in: { 'Приезжие': taken / 1000 * 1.9 * y * (.5 + g.coast / 200) * clamp(1.15 - Math.max(0, s.river - 35) / 90, .3, 1) * G.scale(s) ** .3 } }; },
      parts: s => [{ n: 'Кварталов подряд местным есть где жить', now: s.saga.year, need: 4, tip: `Мест для местных ${num(s.c.housing)}, нужно ${num(s.pop * 1.02)}. Сдаётся ${num(s.saga.rent * 100)}% жилья, нужно не больше 25%` }, { n: 'Берег открыт для всех, %', now: Math.round(s.saga.coast), need: 60, tip: 'Свободная сдача каждый квартал отнимает 3% берега, лицензии 1%' }],
      week(s) { const g = s.saga, M = MODES.resort[g.mode]; g.rent += (M.rent - g.rent) * .02; pull(s, { ...M.g, ...(g.coast < 40 ? { p: (M.g.p || 0) - (40 - g.coast) * .25, v: -(40 - g.coast) * .25 } : {}) }); },
      dusk(s) { const g = s.saga; g.year = s.c.tight <= 0 && g.rent <= .255 ? g.year + 1 : 0; g.coast = Math.max(0, g.coast - MODES.resort[g.mode].coast); },
      line: s => ({ n: 'Сдаётся приезжим', v: `${num(s.saga.taken || 0)} мест`, d: `${['Весна: едут первые гости', 'Лето: самый доход и самая теснота', 'Осень: гостей всё меньше', 'Зима: гостей почти нет, работы тоже'][s.q % 4]}. За квартал приезжие дают ${fmt(s.c.inBy['Приезжие'] || 0)} млн` }),
      end: 'Летом на набережной снова слышно местный говор: у людей свои квартиры, свой пляж и гости, которым рады.' },

    scandal: { n: 'После ареста', town: 'Престольный', hard: 3,
      woe: 'Прежний губернатор арестован, и тебе тоже никто не верит.', want: 'Поднять доверие с 15 до 65 и открыть шесть папок предшественника.',
      diff: ['Город большой: 27 тысяч жителей, службы работают', 'Пока не верят, хорошие решения радуют людей почти вдвое слабее', 'Раз в квартал можно открыть папку предшественника и отчитаться на площади', 'Каждый твой новый след стоит 5 доверия'],
      at: { x: 44, y: 42, k: 1.25 }, no: { quiet: 'После такого ареста запретить митинги не дадут' },
      way: { r: 8.4, ents: [E('Завод «Турбина»', 'Герман Валов', 'metal', 2300, 40, 58, 'турбины'), E('Мебельная фабрика «Дуб»', 'Лида Шкафова', 'wood', 900, 5, 60, 'мебель'), E('Молкомбинат «Луг»', 'Остап Крынкин', 'agro', 1000, 5, 60, 'молоко'), E('Дорстрой', 'Вадим Катков', 'build', 1100, 2, 58, 'дороги'), E('Телекомпания «Кадр»', 'Рита Эфирова', 'tech', 1200, 0, 62, 'передачи')],
        at: { 2: [57, 55], 3: [59, 36], 4: [52, 28] }, s: { pop: 27000, budget: 60, fund: 2, inf: 30, rank: 2, g: { w: 42, p: 39, v: 42, b: 45 }, saga: { trust: 15, files: 0, komp: 0 } } },
      build(s) { for (const k of ['ring', 'uni', 'stad']) raise(s, k); for (const k of ['biz', 'biz', 'park', 'park']) raise(s, k); fill(s, 1.05); s.cap.trust = 42; s.rival.str = 30; for (const e of s.ents) e.mood = -8; },
      parts: s => [{ n: 'Доверие людей', now: Math.floor(s.saga.trust), need: 65, tip: 'Папки, отчёты на площади, эфиры. Закон об открытых закупках прибавляет 1 каждый квартал' }, { n: 'Папок открыто', now: s.saga.files, need: 6, tip: 'Одна папка в квартал. В некоторых окажутся нынешние хозяева' }],
      week(s) { const g = s.saga, d = s.komp - g.komp; if (d > .4) { sway(s, 'trust', -5 * d); say(s, `Журналисты заметили новый след. Доверие упало до ${num(g.trust)}`, 'bad'); } g.komp = s.komp; const v = (g.trust - 36) * .22; pull(s, { w: v, p: v * 1.15, v, b: v * .6 }); },
      dusk(s) { sway(s, 'trust', (law(s, 'open') ? 1 : 0) + (s.budget < 0 ? -2 : 0) - (s.saga.trust > 50 ? 1 : 0)); },
      line: s => ({ n: 'Сила твоих решений', v: `${num(belief(s) * 100)}%`, d: belief(s) < .99 ? `Хорошие решения радуют людей на ${num(100 - belief(s) * 100)}% слабее обычного` : 'Тебе верят: решения действуют в полную силу' }),
      end: 'В эфире спросили, чем нынешняя власть отличается от прежней. Люди на улице ответили раньше, чем ты.' },
  };
  // Правила, которые игрок меняет сам, не чаще раза в квартал за 4 влияния.
  const MODES = {
    mine: { save: { n: 'Беречь', d: 'Угля хватит в полтора раза дольше, но бюджет теряет деньги', use: .65, pay: -.2 }, even: { n: 'Обычно', d: 'Как добывали всегда', use: 1, pay: 0 }, hard: { n: 'На износ', d: 'Больше денег сейчас, уголь кончится скорее, обвалы чаще', use: 1.6, pay: .45 } },
    resort: { free: { n: 'Кто хочет', d: 'Сдают больше трети жилья. Больше всего денег, бизнес рад, рабочие нет. Берег застраивают', rent: .38, home: .3, coast: 3, g: { b: 5, w: -5 } }, some: { n: 'По лицензии', d: 'Сдают каждую пятую квартиру. Берег застраивают втрое медленнее', rent: .2, home: .5, coast: 1, g: {} }, ban: { n: 'Только отели', d: 'Квартиры остаются местным. Денег от приезжих намного меньше, бизнес зол', rent: .06, home: 1, coast: 0, g: { b: -8, w: 4 } } },
  };
  const RULE = { mine: 'Темп добычи', resort: 'Кому можно сдавать жильё' };
  const nearly = s => s.did.sagaMode === G.abs(s);
  function mode(s, k) { const M = MODES[s.from]; if (!M || !M[k] || s.out || s.saga.mode === k || nearly(s) || s.inf < 4 || (of(s, 'mine') && !pit(s).open)) return false; s.inf -= 4; s.saga.mode = k; s.did.sagaMode = G.abs(s); G.calc(s); return true; }
  // Особое право: одно действие в квартал.
  const shift = s => s.saga.told ? 260 : 200, clean = s => s.budget >= 0 && heavy(s) <= 2 && s.saga.komp < 2;
  const ACTS = {
    mine: { shift: { n: 'Переучить смену', d: s => `Шахта потеряет ${num(Math.min(shift(s), G.jobs(pit(s))))} мест, мастерские откроют столько же. Хозяин обидится`, cost: s => money(s, 6) + ' млн', no: s => !pit(s).open ? 'Шахта закрыта, переучивать некого' : s.budget < money(s, 6) ? 'Не хватает денег' : '', go: s => { const e = pit(s), n = Math.min(shift(s), G.jobs(e)); s.budget -= money(s, 6); e.size = Math.max(.3, e.size * (1 - n / Math.max(n, G.jobs(e)))); e.mood = clamp(e.mood - 5, -100, 100); sway(s, 'work', n); bump(s, { w: 1.5 }); say(s, `Смена переучилась: в мастерских ${num(s.saga.work)} мест`, 'good'); } } },
    resort: { shore: { n: 'Выкупить кусок берега', d: () => 'Забор снимут, пляж снова общий: плюс 7% берега', cost: s => money(s, 9) + ' млн', no: s => s.saga.coast >= 100 ? 'Весь берег уже общий' : s.budget < money(s, 9) ? 'Не хватает денег' : '', go: s => { s.budget -= money(s, 9); sway(s, 'coast', 7); bump(s, { w: 1.5, p: 1.5, b: -1.5 }); say(s, `Забор сняли. Для всех открыто ${num(s.saga.coast)}% берега`, 'good'); } } },
    scandal: { file: { n: 'Открыть папку предшественника', d: s => `Открыто ${s.saga.files} из 6. Плюс 4 доверия, внутри может оказаться нынешний хозяин`, cost: () => '9 влияния', no: s => s.saga.files >= 6 ? 'Все папки открыты' : s.inf < 9 ? 'Не хватает влияния' : '', go: openFile },
      report: { n: 'Отчитаться на площади', d: s => clean(s) ? 'Сейчас показать есть что: плюс 3 доверия' : `Сейчас освищут, минус 4 доверия. ${s.budget < 0 ? 'Бюджет пуст' : s.saga.komp >= 2 ? 'За тобой тянутся следы, нужно меньше двух' : `Больших проблем в городе ${heavy(s)}, простят две`}`, cost: () => '6 влияния', no: s => s.inf < 6 ? 'Не хватает влияния' : '', go: s => { const ok = clean(s); s.inf -= 6; sway(s, 'trust', ok ? 3 : -4); say(s, ok ? `Площадь слушала молча, потом захлопала. Доверие ${num(s.saga.trust)}` : `Площадь освистала. Доверие ${num(s.saga.trust)}`, ok ? 'good' : 'bad'); } } },
  };
  function openFile(s) {
    const g = s.saga; s.inf -= 9; g.files++; sway(s, 'trust', 4); const r = rnd(s), L = live(s, e => !e.filed);
    if (r < .5 && L.length) { const e = s.ents[G.pick(s, L)]; e.filed = 1; e.mood = clamp(e.mood - 20, -100, 100); e.health = Math.max(15, e.health - 5); say(s, `В папке нашлась подпись: ${e.who}, ${e.n}. Отношения испорчены, зато люди это увидели`, 'good'); }
    else { const v = money(s, 7); s.budget += v; say(s, `По папке предшественника вернули ${v} млн`, 'good'); }
  }
  const actNo = (s, k) => s.out ? 'Решает губернатор' : s.did['saga' + k] === G.abs(s) ? 'В этом квартале уже было' : ACTS[s.from][k].no(s);
  function act(s, k) { if (!ACTS[s.from]?.[k] || actNo(s, k)) return false; ACTS[s.from][k].go(s); s.did['saga' + k] = G.abs(s); G.calc(s); return true; }

  // ---------- город до приезда игрока ----------
  const pull = (s, d) => { for (const k in d) s.g[k] = clamp(s.g[k] + d[k] * .045, 2, 98); }; // постоянная тяга: сдвигает то, к чему сползает настроение
  function raise(s, k) { const p = k === 'ring' ? { x: 0, y: 0 } : G.bestLot(s, k); if (p) G.finish(s, { k, ...p, cells: k === 'ring' ? undefined : G.lotOf(s, k, p.x, p.y) }); }
  function fill(s, h) { // дома и службы под всех жителей
    G.calc(s); for (let i = 0; i < 900 && s.c.housing < s.pop * h; i++) { G.growMap(s); G.calc(s); }
    for (const k in G.SERV) for (let i = 0; i < 12 && s.c.sv[k].have < s.c.sv[k].need * 1.06; i++) { const p = G.autoLot(s, k); if (!p) break; G.put(s, p.x, p.y, G.SERV[k].t); G.enlarge(s, p.x, p.y); G.calc(s); }
  }
  const make = G.new;
  G.new = (seed, from) => {
    const D = Object.hasOwn(START, from || '') && START[from]; if (!D) return make(seed);
    const W = D.way, s = make(seed, { ...W, s: { from, ...JSON.parse(JSON.stringify(W.s)) } }); D.build(s);
    Object.assign(s, { news: [], log: [], mine: [], inbox: [], budget: W.s.budget, g: { ...W.s.g }, dead: {} }); delete s.opened; G.calc(s);
    s.forest0 = s.c.forest; s.field0 = s.c.field; G.calc(s); s.start = { pop: s.pop, rating: rating(s) }; s.prev = G.snap(s); s.hist = [{ q: -1, pop: s.pop, r: Math.round(rating(s)) }]; return s;
  };

  // ---------- цель ----------
  function saga(s) { // что нужно сделать и сколько уже есть; null у обычной партии
    const D = START[s.from]; if (!D || !s.saga) return null; const parts = D.parts(s).map(p => ({ ...p, ok: p.now >= p.need, part: clamp(p.now / p.need, 0, 1) }));
    return { n: D.n, want: D.want, parts, line: D.line(s), done: s.saga.done, ok: s.saga.done != null || parts.every(p => p.ok) };
  }
  const belief = s => of(s, 'scandal') ? clamp(.5 + s.saga.trust / 65 * .5, .5, 1) : 1;
  function check(s) { const g = s.saga; if (g.done != null || s.out || !saga(s).ok) return; g.done = G.abs(s); g.show = 1; s.budget += money(s, 25); s.inf = clamp(s.inf + 15, 0, 100); bump(s, { w: 5, p: 5, v: 4, b: 4 }); s.salute = s.week + 2; say(s, `Главное дело сделано: ${START[s.from].n}`, 'good'); }

  // ---------- дела ----------
  const guest = 'Геннадий Сейфов';
  Object.assign(A, {
    pitFirst: { n: 'Уголь кончается', w: () => 0, text: (s, e) => `Геологи закончили замер: при нынешней добыче шахта встанет через ${num(s.saga.ore)} недель. На ней ${num(G.jobs(e))} человек, и она одна греет город. ${e.who} просит пока никому не говорить.`,
      opts: s => [O('Рассказать людям и начать готовиться', { mood: -12, g: { w: -4, p: 5 }, go: s => { s.saga.told = 1; } }, 'Переучиваться пойдут охотнее: 260 человек за раз вместо 200'), O('Молчать в обмен на помощь кампании', { fund: money(s, 7), komp: 1, mood: 14, later: [3, 'pitLeak'] }, 'Правда всё равно выйдет'), O('Искать новый пласт', { bud: -money(s, 10), go: s => { if (rnd(s) < .45) { sway(s, 'ore', 50); say(s, 'Нашли пласт: угля хватит ещё на 50 недель', 'good'); } else say(s, 'Пласт не нашли, деньги потрачены', 'bad'); } }, 'Шанс 45%: угля хватит почти на год дольше'), O('Убрать бумагу в стол', { g: { p: -3 }, later: [4, 'pitLeak'] }, 'Когда-нибудь её найдут')] },
    pitLeak: { n: 'Про уголь узнали все', w: () => 0, text: s => `Замер геологов напечатали на первой полосе вместе с датой, когда ты его получил. Угля осталось недель: ${num(s.saga.ore)}. У проходной толпа.`,
      opts: s => [O('Признать, что знал', { komp: -1, g: { w: -5, p: -4 }, go: s => { s.saga.told = 1; } }, 'Больно, зато дальше можно готовиться вместе'), O('Дать каждой семье выплату', { bud: -money(s, 9), g: { w: 5, p: -2 } }), O('Назвать это враньём', { g: { w: -10, p: -8 } })] },
    pitCave: { n: 'Обвал в забое', w: s => openPit(s) ? .8 + (s.saga.mode === 'hard' ? 1.8 : 0) + (s.saga.ore < 50 ? .6 : 0) : 0, ent: () => [0], text: (s, e) => `Под землёй шестеро. ${s.saga.mode === 'hard' ? 'Крепь ставили вполсилы: торопились добыть больше.' : 'Крепи там столько лет, сколько самой шахте.'} ${e.who} говорит, что всё под контролем, и не поднимает трубку.`,
      opts: s => [O('Остановить добычу, пока всех не поднимут', { bud: -money(s, 6), health: -6, g: { w: 8, v: 2 } }), O('Поднять людей и проверить всю шахту', { inf: -9, mood: -18, g: { w: 5, p: 3 }, go: s => { s.saga.mode = 'save'; } }, 'Шахта перейдёт на бережную добычу'), O('Наградить спасателей, виноватых не искать', { mood: 12, komp: .5, g: { w: -3, p: -5 } }, 'Останется след'), O('Ждать доклада', { g: { w: -9, p: -4 } })] },
    pitLeave: { n: 'Автобус уходит на север', w: s => of(s, 'mine') && !(s.saga.hold > s.week) ? .7 + s.c.unemp * 7 : 0, text: s => `Рано утром от вокзала уезжают семьи с вещами. ${pit(s).open ? `На шахте ещё ${num(G.jobs(pit(s)))} мест, но туда никто не хочет отдавать детей.` : 'Шахты больше нет, и держаться им не за что.'} Без работы ${num(s.c.unemp * 100)}%.`,
      opts: s => [O('Подъёмные тем, кто останется', { bud: -money(s, 8), g: { w: 4, p: 2 }, go: s => { s.saga.hold = s.week + 52; } }, 'Год никто не будет уезжать из-за шахты'), O('Уговорить хозяев открыть цех', { inf: -10, g: { w: 3, b: -3 }, sg: ['work', 160] }), O('Пожелать доброго пути', { g: { w: -4 }, go: s => { s.pop = Math.max(3000, Math.round(s.pop * .98)); } }, 'Уедет каждый пятидесятый')] },
    pitAfter: { n: 'Что будет после шахты', w: () => 0, text: s => `Клеть подняли в последний раз. Стволы пустые, копёр видно за двадцать километров. Без работы ${num(s.c.unemp * 100)}%. Второй раз этот вопрос не зададут.`,
      opts: s => [O('Теплицы на шахтной воде', { bud: -money(s, 18), g: { w: 7, v: 4 }, sg: ['work', 700] }), O('Музей: спуск в настоящий забой', { bud: -money(s, 9), g: { p: 6, b: 3 }, sg: ['work', 300] }), O('Договориться с хозяевами о ремонтной базе', { inf: -16, g: { w: 4 }, sg: ['work', 350] }), O('Затопить стволы', { g: { w: -7, v: 2 } })] },

    resFirst: { n: 'До сентября просят съехать', w: () => 0, text: s => `Хозяева квартир выселяют местных на лето: приезжий платит втрое. Сейчас сдаётся ${num(s.saga.taken)} мест, а своим не хватает ${num(Math.max(0, s.pop * 1.02 - s.c.housing))}. ${s.ents[4].who} советует не мешать людям зарабатывать.`,
      opts: s => [O('Запретить выселять посреди договора', { inf: -8, g: { w: 7, p: 4, b: -6 }, sg: ['rent', -.05] }), O('Открыть местным пустые корпуса', { bud: -money(s, 8), g: { w: 5, p: 2 }, sg: ['rent', -.03] }), O('Взять с хозяев квартир на кампанию', { fund: money(s, 8), komp: 1, g: { w: -5, p: -3, b: 3 } }, 'Останется след'), O('Рынок разберётся', { g: { b: 3, w: -7 }, sg: ['rent', .03] })] },
    resShore: { n: 'Берег просят на 49 лет', w: s => of(s, 'resort') ? 1.5 : 0, ent: s => live(s), text: (s, e) => `${e.who} приносит проект: забор, сосны, свой пирс. Сейчас для всех открыто ${num(s.saga.coast)}% берега${s.saga.coast < 50 ? ', и людям уже тесно' : ''}. Денег за аренду дают много.`,
      opts: s => [O('Отдать', { bud: money(s, 17), mood: 14, g: { b: 4, w: -4, p: -4 }, sg: ['coast', -9] }), O('Сдать без права на забор', { bud: money(s, 6), mood: 2, sg: ['coast', -2] }, 'Денег меньше, зато пройти можно'), ...(law(s, 'open') ? [] : [O('Отдать за взнос в штаб', { fund: money(s, 9), komp: 1.5, mood: 18, g: { p: -5, w: -3 }, sg: ['coast', -9] }, 'Останется след')]), O('Отказать', { mood: -14, g: { p: 2, v: 2 } })] },
    resWinter: { n: 'В январе город пустой', w: s => of(s, 'resort') && s.q % 4 === 3 ? 3 : 0, text: s => `Ставни закрыты, официанты стоят в очереди за пособием. Приезжие дают ${fmt(s.c.inBy['Приезжие'] || 0)} млн за квартал, без работы ${num(s.c.unemp * 100)}%.`,
      opts: s => [O('Чинить набережную и платить своим', { bud: -money(s, 10), g: { w: 8 }, sg: ['coast', 3] }), O('Зимний фестиваль', { bud: -money(s, 6), g: { b: 5, w: 3 } }), O('Дождаться лета', { g: { w: -7, b: -2 } })] },
    resShip: { n: 'Лайнер на три тысячи гостей', w: s => of(s, 'resort') && s.q % 4 === 1 ? 2.4 : 0, text: s => `Капитан просит причал на всё лето. Гости тратят деньги и сливают за борт всё остальное. Грязь в воде ${num(s.river)}, терпимо до 35.`,
      opts: s => [O('Пустить', { bud: money(s, 12), g: { b: 4, v: -4, w: -2 }, go: s => { s.river = Math.min(100, s.river + 6); } }, 'Вода станет грязнее'), O('Пустить со своей очисткой', { inf: -7, bud: money(s, 6), g: { b: 1 } }), O('Не пускать', { g: { b: -5, v: 3, p: 1 } })] },

    scFirst: { n: 'Кабинет опечатан', w: () => 0, ent: s => [G.cop(s).id], text: (s, e) => `${guest} сидит, а его стол вскрывают при тебе. ${e.who} предлагает не выносить лишнего. За дверью ждут камеры. Доверие ${num(s.saga.trust)} из 100.`,
      opts: () => [O('Отдать все бумаги при камерах', { inf: -6, mood: -8, g: { b: -4 }, sg: ['trust', 6] }), O('Отдать по списку', { sg: ['trust', 2] }), O('Придержать самое громкое', { komp: 1, mood: 14, inf: 6 }, 'Следы видят сразу: минус 5 доверия'), O('Не выходить к камерам', { sg: ['trust', -3], g: { p: -4 } })] },
    scLetter: { n: 'Письмо из камеры', w: s => of(s, 'scandal') ? 1.6 : 0, ent: s => live(s), text: (s, e) => `Пишет ${guest}: «${e.who} платил мне каждый месяц». За смягчение срока готов назвать суммы. ${e.n} даёт городу ${num(G.jobs(e))} мест.`,
      opts: s => [O('Передать следователям', { mood: -24, health: -6, g: { p: 3, b: -3 }, sg: ['trust', 5] }), O('Показать письмо хозяину', { hook: 2, komp: 1, mood: -10 }, 'Сильный рычаг, но след увидят: минус 5 доверия'), ...(law(s, 'open') ? [] : [O('Сжечь за взнос в штаб', { fund: money(s, 10), komp: 2, mood: 12 }, 'Минус 10 доверия, когда узнают. А узнают быстро')]), O('Вернуть, не читая', { sg: ['trust', -2] })] },
    scLive: { n: 'Эфир без вопросов заранее', w: s => of(s, 'scandal') ? 1.5 : 0, text: s => { const b = G.blockers(s)[0]; return `Час в прямом эфире, вопросы любые. ${b ? `Точно спросят: ${b.n.toLowerCase()}, сейчас ${b.now}, а норма ${b.need}.` : 'В городе порядок, спрашивать будут про предшественника.'} Больших проблем ${heavy(s)}, простят две.`; },
      opts: s => { const ok = heavy(s) <= 2; return [O('Прийти и отвечать цифрами', { inf: -5, g: ok ? { p: 4, w: 2 } : { p: -3, w: -2 }, sg: ['trust', ok ? 5 : -4] }, ok ? 'Цифры за тебя' : 'Цифры против тебя'), O('Прийти со списком того, что исправишь', { inf: -3, bud: -money(s, 5), sg: ['trust', 2] }), O('Сослаться на занятость', { g: { p: -4 }, sg: ['trust', -4] })]; } },
    scOwn: { n: 'Твоего человека взяли с конвертом', w: s => of(s, 'scandal') ? 1 : 0, text: () => 'Чиновник из приёмной брал деньги за место в очереди. Работал ещё при прежнем губернаторе, но пропуск подписан тобой.',
      opts: () => [O('Рассказать самому и проверить всю приёмную', { inf: -6, g: { w: -2 }, sg: ['trust', 4] }), O('Уволить тихо', { komp: 1 }, 'След останется'), O('Заступиться', { inf: -4, komp: 1, g: { p: -6, w: -3 } })] },
  });
  START.mine.first = ['pitFirst', 0]; START.resort.first = ['resFirst']; START.scandal.first = ['scFirst', 5];

  // ---------- ход времени ----------
  const { weekly, dusk, ballot, fates, fate } = G, on = s => s.saga && START[s.from];
  G.weekly = s => { weekly(s); const D = on(s); if (!D) return; if (s.week === 1) add(s, ...D.first); if (s.out && !of(s, 'mine')) { s.saga.komp = s.komp; return; } D.week(s); check(s); };
  G.dusk = s => { dusk(s); const D = on(s); if (D && !s.out && D.dusk) { D.dusk(s); check(s); } };
  // На курорте застройщик строит в первую очередь для приезжих, для своих остаётся меньше.
  const { growMap } = G; G.growMap = s => { if (of(s, 'resort') && s.saga && rnd(s) > MODES.resort[s.saga.mode].home) return; growMap(s); };
  G.ballot = s => { const L = ballot(s); if (on(s) && !s.out) { if (of(s, 'scandal')) L.push(['Доверие людей', (s.saga.trust - 45) * .2]); if (s.saga.done != null) L.push(['Главное дело сделано', 3]); } return L; };
  G.fates = (s, e) => { const L = fates(s, e); return of(s, 'mine') && e.id === 0 && s.saga.ore <= 0 ? L.filter(k => k === 'raze') : L; }; // без угля шахту не откроет никто
  G.fate = (s, id, k) => G.fates(s, s.ents[id]).includes(k) && fate(s, id, k);
  Object.assign(G, { START, MODES, RULE, ACTS, SWAY, sway, saga, belief, sagaMode: mode, sagaAct: act, sagaClean: clean, actNo, modeNo: s => s.out ? 'Решает губернатор' : of(s, 'mine') && !pit(s).open ? 'Шахта закрыта' : nearly(s) ? 'В этом квартале уже меняли' : s.inf < 4 ? 'Не хватает влияния, нужно 4' : '', sagaNo: (s, k) => START[s.from]?.no[k] || '', sagaCalc: (s, c) => START[s.from]?.calc && s.saga ? START[s.from].calc(s, c) : {} });
})();

// Большие потрясения: раз в несколько лет беда на полгода. Дополняет Gov после drama.js.
// s.shock: null | { k, stage: 'signs'|'hit'|'after', q, ... }; q — квартал удара (сквозной счёт), во время 'after' квартал, когда всё кончилось.
// s.shockAt: что задумано на этот срок; s.shocks: память о прошлых бедах.
(() => {
  const G = Gov, { T, N, CX, CY, QW, clamp, rnd, pick, law, money, bump, O, add, say, sv, fmt, abs, has, owned, twist, left } = G, A = G.AFFAIRS;
  const LONG = 26, R = Math.round, near01 = (v, a, b) => clamp((v - a) / (b - a), 0, 1), up = (s, k, v) => { s.g[k] = clamp(s.g[k] + v, 2, 98); };
  const CAP = 9; // больше стольких пунктов одна беда ни у какой группы не отнимет: из любого удара можно выбраться
  function hurt(s, h, g) { h.g ||= {}; for (const k in g) { const v = Math.min(g[k], CAP - (h.g[k] || 0)); if (v <= 0) continue; h.g[k] = (h.g[k] || 0) + v; up(s, k, -v); } }
  const lose = (h, v) => { h.loss = clamp(h.loss + v, 0, 100); };
  function leave(s, h, n) { n = Math.min(n, h.pop0 * .05 - (h.gone || 0)); if (n <= 0) return; h.gone = (h.gone || 0) + n; s.pop = Math.max(3000, R(s.pop - n)); } // не больше 5% жителей за одну беду
  const live = s => s.ents.filter(e => e.open && e.kind !== 'force'), sick = (s, e, v) => { if (e.health > 22) e.health = Math.max(22, e.health - v); }; // ниже 13 предприятие закрывается, беда сама до этого не доводит

  // ---------- берега: чей дом у воды ----------
  const SHORE = { n: 'Заводской берег', z: 'Заречный берег', v: 'Деревни' }, DS = { n: 'n', z: 'z', v: 'v' };
  const shoreOf = y => y < CY ? 'n' : y < 54 ? 'z' : 'v', cap = (s, i) => s.t[i] === T.HOUSE ? 90 : s.t[i] === T.DACHA ? 25 : s.t[i] === T.FLAT ? 260 * s.lv[i] : 0;
  function banks(s) { const L = { n: [], z: [], v: [] }; for (let i = 0; i < s.t.length; i++) { const c = cap(s, i); if (!c) continue; const x = i % N, y = (i - x) / N, d = Math.abs(x + .5 - G.riverX(s, y)); if (d < 10) L[shoreOf(y)].push([d, c, i]); } return L; }
  const under = (L, reach) => L.reduce((a, [d, c]) => a + (d < reach ? c : 0), 0), level = (h, w) => h.peak * Math.sin(Math.PI * clamp(w / 15, 0, 1));
  const reach = (h, k, w) => { const over = level(h, w) - h.dam[k]; return over > 0 ? 2.2 + over / 16 : 0; }; // насколько клеток от русла зашла вода

  // ---------- пожар: дома на краю города ----------
  function woods(s) { let b = 0, m = -1; for (let a = 0; a < 8; a++) { let n = 0; for (let r = 11; r < 27; r += 2) for (let q = -.3; q <= .3; q += .15) if (G.at(s, R(CX + Math.cos(a * .785 + q) * r), R(CY + Math.sin(a * .785 + q) * r)) === T.FOREST) n++; if (n > m) { m = n; b = a; } } return b * .785; }
  const front = h => ({ x: clamp(R(CX + Math.cos(h.a) * (9 + Math.max(0, h.km) * 1.1)), 2, N - 3), y: clamp(R(CY + Math.sin(h.a) * (9 + Math.max(0, h.km) * 1.1)), 2, N - 3) });
  function char(s, h, n) { const p = front(h), L = []; for (let y = p.y - 6; y <= p.y + 6; y++) for (let x = p.x - 6; x <= p.x + 6; x++) if (G.at(s, x, y) === T.FOREST && G.ours(s, G.idx(x, y))) L.push([Math.hypot(x - p.x, y - p.y) + rnd(s) * 2, x, y]); L.sort((a, b) => a[0] - b[0]).slice(0, Math.min(n, 150 - h.burnt)).forEach(([, x, y]) => { G.put(s, x, y, T.MEADOW); h.burnt++; }); s.rev++; }
  function raze(s, L) { for (const i of L) { if ((s.mine || []).some(m => m.cells?.includes(i))) continue; s.t[i] = T.MEADOW; s.lv[i] = 0; delete s.dead[i]; } s.rev++; }
  const edge = (s, p, n) => { const L = []; for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.HOUSE || s.t[i] === T.DACHA) L.push([Math.hypot(i % N - p.x, Math.floor(i / N) - p.y), i]); return L.sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); };

  const beds = (s, h) => Math.max(20, sv(s, 'hosp').have - s.pop * .0086 * .55) + (h?.tents || 0), needBeds = (s, h) => h.ill * s.pop * .16;
  const need = w => .78 + .55 * Math.sin(Math.PI * clamp(w / LONG, 0, 1)); // сколько тепла просит неделя: 1 — обычная зимняя
  const oil = s => owned(s, 'n') && has(s, 'oil') ? .12 : 0;
  const serv = (s, k, max) => ({ v: max * clamp(sv(s, k).r, 0, 1.2) / 1.2, max, t: `${fmt(sv(s, k).have)} ${G.SERV[k].u.split(',')[0]} при норме ${fmt(sv(s, k).need)}` });

  // ---------- беды ----------
  // at — сезоны удара, w — насколько уместна, risk — из чего складывается вероятность, base — готовность без подготовки,
  // prep — подготовка, dial — чем заняты силы каждую неделю, buy — чем помочь сразу, tick — неделя беды.
  const K = {
    flood: { n: 'Большой паводок', pic: 'river', at: [0], w: s => twist(s, 'dry') ? 0 : 1.2, hot: 'Вода поднимается', done: 'Вода ушла', miss: 'паводок город не тронул',
      sign: 'Снега в верховьях вдвое больше обычного. Гидрологи ждут весной большую воду.', hit: 'Река вышла из берегов. Вода прибывает каждый день и стоит у первых домов.',
      risk: s => [['Снег в верховьях', 48], ['Вырубленный лес воду не держит', 45 * s.c.lost], ['Тёплая зима', 9], ...(owned(s, 'w') ? [['Сток с Синих гор', 8]] : []), ...(law(s, 'forest') ? [['Лес под защитой', -8]] : [])],
      base: s => [{ n: 'Лес держит воду', ...{ v: 20 * (1 - near01(s.c.lost, .02, .4)), max: 20, t: `вырублено ${R(s.c.lost * 100)}%` } }, { n: 'Спасатели', ...serv(s, 'fire', 20) }],
      prep: { wall: { n: 'Поднять вал вдоль реки', d: 'Самое надёжное, но и самое дорогое', bud: 15, v: 33 }, plan: { n: 'Собрать лодки и бригады', d: 'Заводы дадут людей и технику без охоты', inf: 10, v: 16, g: { b: -1 } } }, show: 'Приехать к реке с мешком песка и журналистами',
      fore: (s, r) => `Вода может подняться примерно до ${R(s.shock.pk / 10) * 10} см. Вал сейчас удержит ${R(85 + r * 1.15)} см. У самой воды живут ${fmt(R(Object.values(banks(s)).reduce((a, L) => a + under(L, 5), 0)))} человек`,
      seed: s => ({ pk: 215 + rnd(s) * 70 }), init(s, h) { h.peak = h.pk; const b = 85 + h.r * 1.15; h.dam = { n: b, z: b, v: b }; h.wet = { n: 0, z: 0, v: 0 }; h.over = { n: 0, z: 0, v: 0 }; },
      dial: { all: { n: 'Все берега понемногу', d: 'Каждому берегу по 4 см вала в неделю' }, n: { n: 'Заводской берег', d: '16 см в неделю здесь, остальным ничего' }, z: { n: 'Заречный берег', d: '16 см в неделю здесь, остальным ничего' }, v: { n: 'Деревни', d: '16 см в неделю здесь, остальным ничего' } }, dialN: 'Куда послать бригады', dialAt: 'Когда вода уйдёт, эти же бригады сушат и чинят дома',
      buy: { n: 'Нанять технику', d: 'Плюс 18 см вала везде, а после воды дома сохнут быстрее', bud: 7, go: (s, h) => { for (const k in h.dam) h.dam[k] += 18; for (const k in h.wet) if (h.wk > 14) h.wet[k] *= .7; } },
      tick(s, h) {
        const w = h.wk, B = w < 15 ? banks(s) : null;
        for (const k in SHORE) { const f = h.dial === k ? 16 : h.dial === 'all' ? 4 : 0;
          if (w < 15) { h.dam[k] += f; h.over[k] = reach(h, k, w); h.wet[k] = Math.max(h.wet[k], under(B[k], h.over[k])); if (h.over[k] > 2.4) { lose(h, .4 + 40 * under(B[k], h.over[k]) / s.pop); hurt(s, h, { [k === 'v' ? 'v' : 'w']: .35, p: .1 }); s.ds[DS[k]] = clamp((s.ds[DS[k]] || 0) - .5, -14, 14); } }
          else { h.over[k] = 0; h.wet[k] = Math.max(0, h.wet[k] * (1 - f * .014) - 1.5 * f); if (h.wet[k] > 40) hurt(s, h, { w: .08, v: .08 }); } }
        if (w < 15) s.river = clamp(s.river + (Object.values(h.over).some(x => x) ? .5 : 0), 0, 100); },
      end(s, h) { const B = banks(s); let n = 0; for (const k in h.wet) { const L = B[k].filter(x => s.t[x[2]] !== T.FLAT).sort((a, b) => a[0] - b[0]).slice(0, Math.min(5, Math.floor(h.wet[k] / 130))).map(x => x[2]); raze(s, L); n += L.length; } h.torn = n; lose(h, n * 1.5); leave(s, h, n * 60); },
      rows: (s, h) => h.wk < 15 ? [['Вода', R(level(h, h.wk)) + ' см', h.wk < 8 ? `поднимется до ${R(h.peak)}` : 'спадает', level(h, h.wk) > Math.min(...Object.values(h.dam))], ...Object.keys(SHORE).map(k => [SHORE[k], R(h.dam[k]) + ' см', h.over[k] ? `вал низкий, в воде ${fmt(R(under(banks(s)[k], h.over[k])))} чел.` : 'вал держит, сухо', !!h.over[k]])] : Object.keys(SHORE).map(k => [SHORE[k], h.wet[k] > 20 ? `${fmt(R(h.wet[k]))} чел.` : 'сухо', h.wet[k] > 20 ? 'ждут ремонта домов' : 'дома целы', h.wet[k] > 20]),
      todo: (s, h) => { const B = banks(s), top = h.wk < 8 ? h.peak : level(h, h.wk), low = k => h.dam[k] < top ? under(B[k], 2.2 + (top - h.dam[k]) / 16) : -1, w = Object.keys(SHORE).sort((a, b) => h.wk < 15 ? low(b) - low(a) : h.wet[b] - h.wet[a]); return h.wk < 15 ? low(w[0]) < 0 ? 'Вал выше воды. Осталось дождаться спада' : `Больше всего людей под ударом здесь: ${SHORE[w[0]]}. До верха воды не хватает ${R(top - h.dam[w[0]])} см вала, на все берега бригад мало` : h.wet[w[0]] > 20 ? `Дольше всех ждут: ${SHORE[w[0]]}. Чего не починишь за полгода, придётся сносить` : 'Дома просушены, осталось дотерпеть'; },
      one: { n: 'Открыть шлюзы?', text: () => 'Если открыть шлюзы ниже города, вода спадёт на полметра. Но уйдёт она на поля и огороды деревень. Решать надо до вечера.', opts: s => [O('Открыть, предупредив деревни', { bud: -money(s, 4), g: { v: -6, w: 3 }, go: s => { s.shock.peak -= 40; s.shock.dam.v -= 15; } }, 'Вода ниже на 40 см, деревням достанется больше'), O('Спасать деревни вместе с городом', { inf: -8, g: { v: 5 }, go: s => { for (const k in s.shock.dam) s.shock.dam[k] += 10; } }, 'Соберёшь всех, кто может держать лопату: плюс 10 см вала'), O('Ничего не трогать', { g: { v: 1 } }, 'Что удержит вал, то удержит')] },
      two: { n: 'Деньги пострадавшим', text: (s, h) => `Без своих домов остались ${fmt(R(Object.values(h.wet || {}).reduce((a, b) => a + b, 0)))} человек. Столица готова принять любую ведомость, проверять списки ей некогда.`, opts: s => [O('Заплатить каждому по списку', { bud: -money(s, 9), g: { w: 4, v: 5 }, go: s => { for (const k in s.shock.wet) s.shock.wet[k] *= .6; } }, 'Дома начнут чинить сразу'), O('Дописать в список своих людей', { fund: money(s, 7), komp: 2, g: { v: -3 }, go: s => { s.shock.stole = 1; } }, 'Деньги осядут в штабе. Могут вспомнить на выборах'), O('Пусть разбираются страховые', { g: { w: -3, v: -4 } })] },
      law: 'eco', lawT: 'После такой воды никто не спорит, что реке нужен хозяин.', left: ['Вал остался и дальше бережёт берега', 'У реки пустыри вместо домов'], fx: 'ext_fire' },

    border: { n: 'Закрытая граница', pic: 'deals', at: [0, 1, 2, 3], w: s => twist(s, 'crisis') ? .3 : twist(s, 'neigh') ? 1.3 : 1, hot: 'Граница закрыта', done: 'Граница открылась', miss: 'границу не закрыли',
      sign: 'На границе всё дольше держат грузы. Перевозчики говорят, что её могут закрыть совсем.', hit: 'Граница закрыта. Фуры стоят у ворот заводов, сырья на складах хватит ненадолго.',
      risk: s => [['Ссора с соседями', 46], ['Заводы живут чужим сырьём', 12 * near01(live(s).length, 2, 8)], ['Столица далеко и не заступится', 14 * near01(60 - s.cap.trust, 0, 40)], ...(twist(s, 'neigh') ? [['Соседний город тянет к себе', 8]] : []), ...(s.cap.trust > 65 ? [['Столица договаривается', -8]] : [])],
      base: s => [{ n: 'Свои поля', v: 18 * clamp(s.c.field / s.field0, 0, 1), max: 18, t: `осталось ${R(clamp(s.c.field / s.field0, 0, 1) * 100)}% полей` }, { n: 'Крепкие заводы', v: 16 * near01(live(s).reduce((a, e) => a + e.health, 0) / (live(s).length || 1), 20, 70), max: 16, t: `дела на ${R(live(s).reduce((a, e) => a + e.health, 0) / (live(s).length || 1))} из 100` }, ...(has(s, 'port') ? [{ n: 'Свой порт', v: 16, max: 16, t: 'грузы пойдут морем' }] : [])],
      prep: { stock: { n: 'Закупить сырьё впрок', d: 'Склады заводов заполнят за счёт бюджета', bud: 14, v: 29 }, rail: { n: 'Договориться об объезде', d: 'Поезда пойдут через соседнюю область', inf: 12, v: 18 } }, show: 'Показать полные склады в новостях',
      fore: (s, r) => `Без подвоза заводы проработают недель: ${R(3 + r * .08)}. Граница бывает закрыта и 26. На заводах работают ${fmt(s.c.entJobs)} человек`,
      seed: () => ({}), init(s, h) { h.st = {}; for (const e of live(s)) h.st[e.id] = 2 + h.r * .08 + rnd(s) * 2; h.food = 70 + h.r * .3; h.win = 1 + (h.r > 45) + (has(s, 'port') ? 1 : 0) + (h.prep.includes('rail') ? 1 : 0); h.idle = 0; },
      dial: { half: { n: 'Поровну', d: 'Понемногу и заводам, и магазинам. На перегрузке часть теряется' }, works: { n: 'Сырьё заводам', d: 'Заводы работают, но на полках пустеет' }, food: { n: 'Еда в магазины', d: 'Полки полные, но заводы встают один за другим' } }, dialN: 'Кому поезда в объезд', dialAt: 'Полный состав даёт больше, чем два половинных',
      buy: { n: 'Выбить ещё один поезд', d: 'Соседи пропустят лишний состав каждую неделю', inf: 9, go: (s, h) => { h.win++; } },
      tick(s, h) {
        const L = live(s).sort((a, b) => G.jobs(b) - G.jobs(a)); for (const e of L) h.st[e.id] = Math.max(0, (h.st[e.id] ?? 2) - 1);
        let t = h.win * 1.9 * (h.dial === 'works' ? 1 : h.dial === 'half' ? .42 : 0); for (const e of [...L].sort((a, b) => h.st[a.id] - h.st[b.id] || G.jobs(b) - G.jobs(a))) { if (t < .5) break; h.st[e.id] += Math.min(1, t) * 1.2; t--; }
        h.food = clamp(h.food - 4 + h.win * (h.dial === 'food' ? 3.6 : h.dial === 'half' ? 1.5 : 0), 0, 100);
        const idle = L.filter(e => h.st[e.id] <= .05); h.idle = idle.reduce((a, e) => a + G.jobs(e), 0); for (const e of idle) sick(s, e, 1.6);
        const part = h.idle / (L.reduce((a, e) => a + G.jobs(e), 0) || 1); lose(h, part * 3.4 + (h.food < 25 ? 1.3 : 0)); hurt(s, h, { b: .55 * part, w: .4 * part + (h.food < 25 ? .3 : 0), p: h.food < 25 ? .4 : 0 }); s.budget -= money(s, .5) * part; },
      end() {}, rows: (s, h) => { const L = live(s), j = L.filter(e => h.st[e.id] <= .05); return [['Стоят заводы', `${j.length} из ${L.length}`, `без дела ${fmt(h.idle)} рабочих`, j.length > 0], ['Запас сырья', `${fmt(R(L.reduce((a, e) => a + (h.st[e.id] || 0), 0) / (L.length || 1) * 10) / 10)} нед.`, 'в среднем на завод', j.length > L.length / 2], ['Поезда в объезд', String(h.win), 'в неделю', h.win < 2], ['Полки магазинов', R(h.food) + '%', 'пусто, если меньше 25%', h.food < 25]]; },
      todo: (s, h) => { const n = live(s).filter(e => h.st[e.id] <= .05).length; return h.food < 25 ? 'Полки пустеют, люди злятся. Пусти поезда в магазины' : n ? `Встало заводов: ${n}. Пусти поезда к заводам или выбей ещё один` : 'Запасов пока хватает. Следи, чтобы полки не опустели раньше складов'; },
      one: { n: 'Кто платит за простой', text: () => 'Цеха встают, и хозяева хотят отпустить людей без зарплаты до лучших дней. Рабочие пришли к тебе.', opts: s => [O('Платить половину из бюджета', { bud: -money(s, 10), g: { w: 6, b: 3 } }), O('Заставить платить хозяев', { inf: -7, press: 4, g: { w: 5, b: -5 }, go: s => { for (const e of live(s)) e.mood = clamp(e.mood - 5, -100, 100); } }), O('Пусть договариваются сами', { g: { w: -5, b: 1 } })] },
      two: { n: 'Тропа через лес', text: () => 'Нашлись люди, которые возят товар мимо границы. Половина города уже покупает у них. Предлагают и тебе долю.', opts: s => [O('Узаконить: пусть возят и платят налог', { inf: -8, bud: money(s, 5), g: { b: 4 }, go: s => { s.shock.win++; } }, 'Ещё один поезд каждую неделю'), O('Взять долю и закрыть глаза', { fund: money(s, 8), komp: 2, go: s => { s.shock.win++; s.shock.stole = 1; } }, 'Товар пойдёт, штаб пополнится. Могут вспомнить на выборах'), O('Перекрыть тропу', { g: { b: -4, p: 2 }, cap: 5 }, 'Столица это заметит')] },
      law: 'local', lawT: 'Пока граница закрыта, никто не спорит: сначала работа своим.', left: ['Заводы нашли поставщиков поближе', 'Покупатели ушли к другим и вернутся нескоро'], fx: 'ents' },

    flu: { n: 'Эпидемия', pic: 'hosp', at: [2, 3], w: s => twist(s, 'wave') ? 1.6 : 1.1, hot: 'Город болеет', done: 'Болезнь отступила', miss: 'эпидемия прошла стороной',
      sign: 'В соседней области закрыли школы: люди болеют семьями. У нас пока единичные случаи.', hit: 'Болезнь в городе. Число больных растёт каждую неделю, больницы забирают плановые палаты.',
      risk: s => [['Болеют соседи', 50], ['Больницам не хватает коек', 30 * sv(s, 'hosp').gap], ['Грязная вода', 16 * near01(s.river, 35, 80)], ['Тесные дома', 60 * s.c.tight], ...(twist(s, 'wave') ? [['Много приезжих', 9]] : []), ...(has(s, 'beach') || has(s, 'ski') ? [['Туристы', 5]] : [])],
      base: s => [{ n: 'Больницы', ...serv(s, 'hosp', 28) }, { n: 'Довольные врачи', v: 10 * near01(s.g.p, 30, 65), max: 10, t: `бюджетники ставят ${R(s.g.p)} из 100` }, ...(has(s, 'spa') ? [{ n: 'Санаторий на озере', v: 10, max: 10, t: 'примет выздоравливающих' }] : [])],
      prep: { stock: { n: 'Закупить лекарства и койки', d: 'Запас на полгода и ещё одно отделение', bud: 13, v: 32 }, shots: { n: 'Прививать на заводах и в школах', d: 'Уговаривать придётся всех', inf: 10, v: 20, g: { w: -1 } } }, show: 'Сделать прививку перед камерой',
      fore: (s, r) => { const b = beds(s) * (1 + r * .006); return `Без мер разом слягут до ${fmt(R(s.pop * .1 / 100) * 100)} человек, в больницу попросится каждый шестой. Свободных коек с запасом ${fmt(R(b))}`; },
      seed: s => ({ f: .93 + rnd(s) * .14 }), init(s, h) { h.ill = .004; h.rec = h.r * .0022; h.tents = beds(s) * h.r * .006; h.dead = 0; h.tired = 0; },
      dial: { mild: { n: 'Маски и осторожность', d: 'Болезнь растёт медленнее, город почти живёт как жил' }, open: { n: 'Ничего не закрывать', d: 'Заводам и магазинам хорошо, больных быстро прибавится' }, shut: { n: 'Карантин', d: 'Больных меньше каждую неделю, но торговля стоит, а люди устают' } }, dialN: 'Что закрыть', dialAt: 'Чем дольше карантин, тем хуже его соблюдают',
      buy: { n: 'Развернуть госпиталь', d: 'Плюс 70 коек сразу', bud: 7, go: (s, h) => { h.tents += 70 * G.scale(s); } },
      tick(s, h) {
        const m = h.dial === 'open' ? 1.55 : h.dial === 'mild' ? 1.4 : .8 + h.tired * .02; h.tired = clamp(h.tired + (h.dial === 'shut' ? 1 : -.7), 0, 26);
        const was = h.ill; h.ill = clamp(was * (1 + (m * h.f - 1) * (m > 1 ? 1 - 2 * h.rec : 1)) - (m > 1 ? was * h.rec * .5 : 0), .0004, .13); h.rec = clamp(h.rec + was * .22, 0, .5);
        const over = Math.max(0, needBeds(s, h) - beds(s, h)), d = Math.min(over * .12 + needBeds(s, h) * .006, s.pop * .003); h.dead += d; leave(s, h, d); lose(h, 2600 * d / s.pop + (over > 5 ? .8 : 0));
        hurt(s, h, { p: over > 5 ? .55 : .04, w: over > 5 ? .3 : 0, v: over > 5 ? .2 : 0 });
        for (const e of live(s)) sick(s, e, h.ill * 12 + (h.dial === 'shut' ? .55 : 0)); if (h.dial === 'shut') { s.budget -= money(s, .45); hurt(s, h, { b: .3, w: .1 + h.tired * .012 }); lose(h, .35); } },
      end() {}, rows: (s, h) => { const n = needBeds(s, h), b = beds(s, h); return [['Больных', fmt(R(h.ill * s.pop)), `${fmt(R(h.ill * 1000) / 10)}% города`, h.ill > .03], ['Нужно коек', fmt(R(n)), `есть ${fmt(R(b))}`, n > b], ['Умерли', fmt(R(h.dead)), 'за всё время', h.dead > 30], ['Терпение к запретам', R(100 - h.tired * 3.8) + '%', h.tired > 9 ? 'запреты нарушают' : 'пока слушаются', h.tired > 9]]; },
      todo: (s, h) => { const n = needBeds(s, h), b = beds(s, h); return n > b ? 'Больных больше, чем коек, и люди умирают. Закрывай город или ставь госпиталь' : n > b * .55 ? 'Койки скоро кончатся. Закрываться лучше заранее: через неделю станет больше' : h.dial === 'shut' ? 'Больных немного. Можно ослабить запреты, пока люди не устали' : 'Коек хватает. Следи за числом больных: оно растёт рывком'; },
      one: { n: 'Кому первому лекарства', text: () => 'Первая партия лекарств на треть города. Врачи просят себе, заводы для смены, а хозяева готовы доплатить.', opts: s => [O('Врачам и учителям', { g: { p: 6, b: -2 }, go: s => { s.shock.tents += 25 * G.scale(s); } }, 'Меньше врачей сляжет: плюс 25 коек'), O('Рабочим на заводы', { g: { w: 5, p: -3 }, health: 0, go: s => { for (const e of live(s)) e.health = Math.min(100, e.health + 3); } }), O('Продать тем, кто платит', { fund: money(s, 8), komp: 2, g: { b: 4, w: -4, p: -5 }, go: s => { s.shock.stole = 1; } }, 'Могут вспомнить на выборах'), O('Пусть решают врачи', { g: { p: 1, w: -1 } })] },
      two: { n: 'Праздник или запрет', text: () => 'Скоро День города. Люди полгода не собирались вместе и ждут концерта. Врачи говорят: через неделю получим вторую волну.', opts: s => [O('Отменить праздник', { g: { w: -3, p: 3 }, go: s => { s.shock.ill *= .7; } }, 'Больных станет на треть меньше'), O('Провести концерт и показать, что всё позади', { bud: -money(s, 3), camp: 2, g: { w: 5, b: 2, p: -3 }, go: s => { s.shock.ill = Math.min(.12, s.shock.ill * 1.9 + .004); } }, 'Больных станет почти вдвое больше'), O('Раздать подарки по дворам', { bud: -money(s, 6), g: { w: 3, p: 1 } })] },
      law: 'quiet', lawT: 'Собираться и так нельзя. Самое время закрепить это законом, пока никто не вышел спорить.', left: ['Врачи научились работать в беде, осталось новое отделение', 'Лучшие врачи выгорели и уехали'], fx: 'ext_hosp' },

    fire: { n: 'Лесные пожары', pic: 'fire', at: [1], w: s => twist(s, 'dry') ? 2.4 : 1.1, hot: 'Лес горит', done: 'Огонь потушен', miss: 'пожары до города не дошли',
      sign: 'Второй месяц без дождя, трава сухая, в дальних лесах уже дымит.', hit: 'Лес горит полосой и идёт к городу. Ветер меняется каждый день, пепел падает на подоконники.',
      risk: s => [['Жаркое лето', 46], ['Мало пожарных', 30 * sv(s, 'fire').gap], ...(twist(s, 'dry') ? [['Засушливые годы', 16]] : []), ...(owned(s, 'n') && !has(s, 'wild') ? [['Дороги в тайге, костры у дорог', 9]] : []), ...(has(s, 'wild') ? [['Лесники в заповеднике', -9]] : []), ['Дачи у самого леса', law(s, 'dacha') ? 8 : 3]],
      base: s => [{ n: 'Пожарные', ...serv(s, 'fire', 30) }, { n: 'Дружба с деревнями', v: 10 * near01(s.g.v, 30, 65), max: 10, t: `деревни ставят ${R(s.g.v)} из 100` }],
      prep: { cut: { n: 'Прорубить просеки', d: 'Половина защитной полосы будет готова заранее', bud: 11, v: 30, g: { v: -1 } }, crew: { n: 'Собрать добровольцев', d: 'Деревни дают людей, заводы бочки', inf: 9, v: 22 } }, show: 'Проверить пожарных вместе с телевидением',
      fore: (s, r) => `Огонь будет проходить до ${fmt(2.8)} км в неделю, пожарные отобьют ${fmt(R((.5 + r * .016) * 10) / 10)}. До крайних домов от сухого леса около 14 км`,
      seed: s => ({ a: woods(s), f: .92 + rnd(s) * .16 }), init(s, h) { h.km = 14; h.cut = h.prep.includes('cut') ? 50 : 0; h.out = 0; h.burnt = 0; h.homes = 0; h.peat = 0; h.wind = 1; },
      dial: { hold: { n: 'Тушить', d: 'Огонь идёт медленнее, но не останавливается' }, cut: { n: 'Рубить полосу', d: 'Когда она готова, огонь дальше не пройдёт. Лес на полосе пропадёт' }, save: { n: 'Вывозить людей', d: 'Кто вывезен, тот не пострадает. Огонь идёт быстрее' } }, dialN: 'Чем заняты пожарные', dialAt: 'После дождей они тушат торф, и дым уходит быстрее',
      buy: { n: 'Вызвать самолёты', d: 'Отбросят огонь на 4 км, а торф погаснет быстрее', bud: 7, go: (s, h) => { if (h.wk < 14) h.km += 4; h.peat *= .55; } },
      tick(s, h) {
        if (h.wk < 14) {
          h.wind = .5 + rnd(s); const v = 2.5 * h.f * (.55 + h.wind * .45); if (h.dial === 'cut') { h.cut = Math.min(100, h.cut + 9 + h.r * .13); if (h.cut < 100) char(s, h, 1); } if (h.dial === 'save') h.out = Math.min(100, h.out + 16);
          const wall = h.cut >= 100 ? 2 : 0; h.km = Math.max(wall, h.km - Math.max(.2, v - (h.dial === 'hold' ? .5 + h.r * .016 : h.dial === 'cut' ? .6 : .2))); const p = front(h); s.fire = { ...p, till: s.week + 2 }; if (h.km > wall) char(s, h, 7);
          if (h.km <= 0) { h.km = 0; const n = Math.min(2, 16 - h.homes); if (n > 0) { raze(s, edge(s, p, n)); h.homes += n; lose(h, 3.2 * n * (1 - h.out * .005)); leave(s, h, 70 * n * (1 - h.out * .009)); } hurt(s, h, { v: 1 - h.out * .007, w: .5, p: .3 }); }
          h.peat = Math.min(100, h.peat + 4.5); lose(h, .25); hurt(s, h, { p: .08, v: .1 });
        } else { h.km = 0; h.peat = Math.max(0, h.peat - (h.dial === 'hold' ? 9 : 3.5)); if (h.peat > 25) { lose(h, .7); hurt(s, h, { p: .3, w: .2 }); } } },
      end() {}, rows: (s, h) => h.wk < 14 ? [['Огонь до домов', fmt(R(h.km * 10) / 10) + ' км', h.wind > 1.1 ? 'ветер на город' : 'ветер слабый', h.km < 6], ['Защитная полоса', R(h.cut) + '%', h.cut >= 100 ? 'огонь не пройдёт' : 'нужно 100%', h.cut < 100 && h.km < 6], ['Вывезено с окраин', R(h.out) + '%', 'людей', h.out < 50 && h.km < 5], ['Сгорело домов', fmt(h.homes), `и леса: ${fmt(h.burnt)} участков`, h.homes > 0]] : [['Тлеет торф', R(h.peat) + '%', 'дышать нормально ниже 25%', h.peat > 25], ['Сгорело домов', fmt(h.homes), `и леса: ${fmt(h.burnt)} участков`, h.homes > 0]],
      todo: (s, h) => h.wk >= 14 ? h.peat > 25 ? 'Дожди остановили огонь, но торф тлеет и душит город. Пошли людей тушить' : 'Дым уходит, осталось дотерпеть' : h.cut >= 100 ? 'Полоса готова, огонь стоит за ней. Дождись дождей' : (100 - h.cut) / (9 + h.r * .13) * 1.7 > h.km ? 'Полосу до огня не закончить. Отбрось его самолётами, туши или вывози людей' : `Полосу дорубят недель за ${Math.ceil((100 - h.cut) / (9 + h.r * .13))}: до огня ещё успеешь, дальше он не пройдёт`,
      one: { n: 'Дома или комбинат', text: () => 'Огонь разделился. Одна полоса идёт к складам леса, другая к дачам. Воды хватит в одну сторону.', opts: s => [O('Спасать дачи', { g: { v: 7, b: -4 }, go: s => { s.shock.out = Math.min(100, s.shock.out + 25); const e = s.ents.find(e => e.kind === 'wood' && e.open); if (e) sick(s, e, 14); } }, 'Комбинат останется без части леса'), O('Спасать склады', { g: { b: 5, w: 2, v: -7 } }), O('Послать всех, кто есть в городе', { inf: -9, press: 2, g: { v: 3, b: 1 }, go: s => { s.shock.km += 3; } }, 'Огонь отступит на 3 км'), O('Пусть решит пожарный на месте', { g: { v: -1, b: -1 } })] },
      two: { n: 'Чей теперь горелый лес', text: () => 'Застройщик готов купить гарь прямо сейчас: лес там всё равно мёртвый, а место хорошее. Деревни требуют посадить новый.', opts: s => [O('Посадить лес', { bud: -money(s, 8), g: { v: 7, p: 2 }, go: G.plantTrees }), O('Продать под дома', { bud: money(s, 11), g: { v: -7, b: 4 } }), O('Продать своему человеку за полцены', { fund: money(s, 8), komp: 2, g: { v: -6, b: -2 }, go: s => { s.shock.stole = 1; } }, 'Могут вспомнить на выборах'), O('Отложить до весны', { g: { v: -2 } })] },
      law: 'forest', lawT: 'Дым стоит в каждом окне. Сейчас закон о лесе поддержат даже те, кто его рубил.', left: ['Осталась дружина, которая умеет тушить', 'Чёрный лес у города будет виден годами'], fx: 'ext_fire' },

    frost: { n: 'Ледяная зима', pic: 'heat', at: [2], w: () => 1, hot: 'Город мёрзнет', done: 'Пришла весна', miss: 'зима вышла обычной',
      sign: 'Синоптики обещают самую долгую зиму за тридцать лет. Топливо уже дорожает.', hit: 'Морозы пришли в октябре. Котельные жгут топливо быстрее, чем его привозят.',
      risk: s => [['Прогноз синоптиков', 48], ['Не хватает тепла', 32 * sv(s, 'heat').gap], ['Не хватает света', 20 * sv(s, 'power').gap], ['Старые трубы', 10], ...(twist(s, 'dear') ? [['Топливо дорожает', 7]] : [])],
      base: s => [{ n: 'Котельные', ...serv(s, 'heat', 24) }, { n: 'Электростанции', ...serv(s, 'power', 10) }, ...(oil(s) ? [{ n: 'Своя нефть', v: 14, max: 14, t: 'топливо под боком' }] : [])],
      prep: { fuel: { n: 'Закупить топливо летом', d: 'Полные склады к первым морозам', bud: 13, v: 34 }, pipes: { n: 'Перебрать трубы', d: 'Заводы дадут сварщиков, если попросить', inf: 10, v: 20, g: { b: -1 } } }, show: 'Обойти котельную с журналистами',
      fore: (s, r) => { let f = 3 + r * .1, w = 0; while (w < LONG && (f -= need(w) * (1 + sv(s, 'heat').gap * .6) - .57 - oil(s)) > 0) w++; return w >= LONG ? 'Если никого не отключать, топлива хватит до весны' : `Если никого не отключать, топливо кончится на ${w + 1}-й неделе из ${LONG}`; },
      seed: s => ({ f: .97 + rnd(s) * .1 }), init(s, h) { h.fuel = 3 + h.r * .1; h.cold = 0; h.days = 0; },
      dial: { all: { n: 'Греть всех', d: 'Никто не мёрзнет, пока есть топливо' }, works: { n: 'Отключить заводы', d: 'Экономит четверть топлива. Хозяева и рабочие теряют деньги' }, schools: { n: 'Закрыть школы и конторы', d: 'Экономит седьмую часть. Бюджетники сидят дома' }, night: { n: 'Убавить всем', d: 'Экономит треть. Недовольны все понемногу' } }, dialN: 'На ком экономить', dialAt: 'Самые холодные недели впереди, в середине зимы',
      buy: { n: 'Купить топливо', d: 'Ещё на две с половиной недели. Каждый раз дороже', bud: 7, go: (s, h) => { h.fuel += 2.5; } },
      tick(s, h) {
        const n = need(h.wk) * h.f * (1 + sv(s, 'heat').gap * .6), k = { all: 1, works: .75, schools: .86, night: .67 }[h.dial], use = n * k - .57 - oil(s); h.use = use; h.fuel -= use; h.cold = 0;
        if (h.fuel < 0) { h.cold = clamp(-h.fuel / (n * k), .05, .6); h.fuel = 0; h.days++; lose(h, 2 + 6 * h.cold); hurt(s, h, { w: .5, p: .6, v: .2, b: .15 }); leave(s, h, s.pop * .0012); s.budget -= money(s, .3); }
        if (h.dial === 'works') { for (const e of live(s)) sick(s, e, .65); hurt(s, h, { b: .22, w: .1 }); lose(h, .35); s.budget -= money(s, .25); } else if (h.dial === 'schools') { hurt(s, h, { p: .28 }); lose(h, .2); } else if (h.dial === 'night') { hurt(s, h, { w: .2, p: .2, v: .06, b: .1 }); lose(h, .5); } },
      end() {}, rows: (s, h) => { const use = Math.max(.05, need(h.wk + 1) * h.f * (1 + sv(s, 'heat').gap * .6) * { all: 1, works: .75, schools: .86, night: .67 }[h.dial] - .57 - oil(s)), w = h.fuel / use; return [['Топлива хватит на', h.fuel <= 0 ? '0 нед.' : w > LONG - h.wk ? 'до весны' : `${fmt(R(w * 10) / 10)} нед.`, `а морозам ещё ${LONG - h.wk}`, w < LONG - h.wk], ['Мороз', h.wk < 6 ? 'крепчает' : h.wk < 20 ? 'сильный' : 'слабеет', `расход ${R(need(h.wk) * 100)}% от обычного`, need(h.wk) > 1.1], ['Холодные дома', R(h.cold * 100) + '%', 'города', h.cold > 0], ['Без тепла', `${h.days} нед.`, 'за всю зиму', h.days > 0]]; },
      todo: (s, h) => { if (h.fuel <= 0) return 'Склады пусты, дома остывают. Купи топливо или убавь всем'; let f = h.fuel; const k = { all: 1, works: .75, schools: .86, night: .67 }[h.dial]; for (let w = h.wk + 1; w < LONG; w++) if ((f -= need(w) * h.f * (1 + sv(s, 'heat').gap * .6) * k - .57 - oil(s)) < 0) return `Так топливо кончится через ${w - h.wk} нед. Экономь сейчас или докупай, пока не подорожало`; return h.dial === 'all' ? 'До весны хватит, никого отключать не надо' : 'До весны хватит. Можно попробовать снять часть ограничений'; },
      one: { n: 'Прорвало трубу', text: () => 'Лопнула старая труба, без тепла большой квартал. Сварщики говорят: чинить сутки на морозе или пустить тепло в обход, через заводскую линию.', opts: s => [O('Чинить всем городом', { bud: -money(s, 6), g: { w: 4, p: 3 }, go: s => { s.shock.fuel += 1; } }), O('Забрать линию у завода', { inf: -6, press: 3, g: { w: 5, b: -5 }, go: s => { s.shock.fuel += 1.5; } }, 'Топлива станет больше на полторы недели'), O('Поручить своей конторе', { fund: money(s, 6), komp: 2, g: { w: -4 }, go: s => { s.shock.stole = 1; s.shock.fuel = Math.max(0, s.shock.fuel - 1); } }, 'Сделают кое-как. Могут вспомнить на выборах'), O('Ждать, пока починят сами', { g: { w: -4, p: -3 } })] },
      two: { n: 'Состав с углём', text: () => 'На станции стоит чужой состав с углём. Хозяин в отъезде, бумаги у твоего помощника. Город мёрзнет.', opts: s => [O('Выкупить по полной цене', { bud: -money(s, 9), g: { b: 2, w: 2 }, go: s => { s.shock.fuel += 4; } }, 'Топливо на 4 недели'), O('Забрать, расплатиться потом', { press: 8, cap: -5, g: { w: 5, p: 3, b: -5 }, go: s => { s.shock.fuel += 4; } }, 'Топливо на 4 недели, но столица спросит'), O('Не трогать чужое', { g: { w: -2, b: 2 } })] },
      law: 'aid', lawT: 'Мёрзнут самые бедные. Сейчас за пособия проголосуют и те, кто всегда был против.', left: ['Трубы перебрали, тепла в городе стало больше', 'Из холодных кварталов уехали, трубы стоят латаные'], fx: 'ext_heat' },
  };

  // ---------- числа для игрока ----------
  const risk = s => clamp(R(K[s.shock.k].risk(s).reduce((a, r) => a + r[1], 0)), 35, 90);
  const readyRows = s => [...K[s.shock.k].base(s), ...s.shock.prep.map(p => { const x = K[s.shock.k].prep[p]; return { n: x.n, v: x.v, max: x.v, t: 'сделано' }; }), ...(s.shock.gov ? [{ n: 'Готовит новый губернатор', v: 15, max: 15, t: 'не торопясь' }] : []), ...(s.shock.show ? [{ n: 'Съёмка', v: 3, max: 3, t: 'для вида' }] : [])];
  const ready = s => clamp(R(readyRows(s).reduce((a, r) => a + r.v, 0)), 5, 100);
  const prepCost = (s, p) => { const x = K[s.shock.k].prep[p]; return { bud: x.bud ? money(s, x.bud * (twist(s, 'dear') ? 1.15 : 1)) : 0, inf: x.inf || 0 }; };
  const buyCost = s => { const h = s.shock, b = K[h.k].buy, m = 1.4 ** h.bought; return { bud: b.bud ? money(s, b.bud * m) : 0, inf: b.inf ? R(b.inf * m) : 0 }; };
  const left26 = s => s.shock?.stage === 'hit' ? LONG - s.shock.wk : 0, WORD = l => l < 25 ? 'Выстояли' : l < 50 ? 'Обошлось дорого' : l < 75 ? 'Тяжёлые потери' : 'Беда победила', TONE = l => l < 25 ? 'good' : l < 50 ? '' : 'bad';

  // ---------- действия с экрана беды ----------
  function act(s, what, id) {
    const h = s.shock; if (!h?.k || s.out) return false; const D = K[h.k];
    if (what === 'prep') { const x = D.prep[id]; if (h.stage !== 'signs' || !x || h.prep.includes(id)) return false; const c = prepCost(s, id); if (s.budget < c.bud || s.inf < c.inf) return false; s.budget -= c.bud; s.inf -= c.inf; h.spent += c.bud; if (x.g) bump(s, x.g); h.prep.push(id); }
    else if (what === 'show') { if (h.stage !== 'signs' || h.show || s.fund < money(s, 1)) return false; s.fund -= money(s, 1); h.show = 1; s.camp += 1.5; bump(s, { w: 1.5, p: 1.5 }); }
    else if (what === 'dial') { if (h.stage !== 'hit' || !D.dial[id] || h.dial === id) return false; h.dial = id; }
    else if (what === 'buy') { const c = buyCost(s); if (h.stage !== 'hit' || h.bought >= 4 || s.budget < c.bud || s.inf < c.inf) return false; s.budget -= c.bud; s.inf -= c.inf; h.bought++; D.buy.go(s, h); }
    else return false;
    G.calc(s); return true;
  }

  // ---------- дела ----------
  const own = (s, a, id) => s.shock?.k === a.p?.k && s.shock.stage === 'hit' ? K[s.shock.k][id] : null, gone = [O('Закрыть дело', {})];
  const forK = id => ({ n: 'Беда', w: () => 0, text: (s, e, a) => own(s, a, id)?.text(s, s.shock) || 'Беда уже позади, решать нечего.', opts: (s, e, a) => own(s, a, id)?.opts(s) || gone });
  const LAWN = { eco: 'Экоконтроль', local: 'Нанимай местных', quiet: 'Закон о митингах', forest: 'Лес не трогаем', aid: 'Пособия малоимущим' };
  Object.assign(A, {
    woeSign: { n: 'Признаки беды', w: () => 0, text: s => s.shock?.stage === 'signs' ? `${K[s.shock.k].sign} Вероятность ${risk(s)}%, готовность города ${ready(s)} из 100. ${K[s.shock.k].fore(s, ready(s))}.` : 'Тревога уже позади.',
      opts: s => { const h = s.shock; if (h?.stage !== 'signs') return gone; const D = K[h.k], L = Object.keys(D.prep).filter(p => !h.prep.includes(p)).map(p => { const x = D.prep[p], c = prepCost(s, p); return O(x.n, { ...(c.bud ? { bud: -c.bud } : {}), ...(c.inf ? { inf: -c.inf } : {}), g: { p: 1, ...x.g }, go: s => { s.shock.prep.push(p); s.shock.spent += c.bud; } }, `Готовность станет ${Math.min(100, ready(s) + x.v)} из 100. Если беда не придёт, спросят за траты`); });
        return [...L, ...(h.show ? [] : [O(D.show, { fund: -money(s, 1), camp: 1.5, g: { w: 1.5, p: 1.5 }, go: s => { s.shock.show = 1; } }, 'Готовности почти не прибавит. Если беда придёт, это припомнят')]), O('Рискнуть: может, обойдётся', {}, `Шанс, что обойдётся, ${100 - risk(s)}%`)]; } },
    woeOne: forK('one'), woeTwo: forK('two'),
    woeCap: { n: 'Столица предлагает помощь', w: () => 0, text: s => `О нашей беде говорят в столице. Дают деньги или своих людей, но и то и другое запомнят. Есть и третий путь: справиться самим.`,
      opts: s => s.shock?.stage !== 'hit' ? gone : [O('Взять деньги', { bud: money(s, 12), cap: -8 }, 'Столица будет чаще спрашивать'), O('Попросить людей', { inf: -6, cap: 2, g: { w: 2 }, go: s => aid(s) }, 'Силы удвоятся на месяц'), O('Позвать на помощь своих горожан', { inf: 4, g: { w: 2, p: 2, v: 2 }, camp: 1, later: [3, 'woeThank'] }, 'Люди сплотятся вокруг тебя, но потом захотят благодарности')] },
    woeLaw: { n: 'Сейчас или никогда', w: () => 0, text: s => s.shock?.stage === 'hit' ? `${K[s.shock.k].lawT} Обычно за такой закон платишь влиянием, а сегодня его примут и сверх обычного числа.` : 'Момент упущен.',
      opts: s => { if (s.shock?.stage !== 'hit') return gone; const k = K[s.shock.k].law, can = !law(s, k) && s.laws.length <= G.maxLaws(s); return [...(can ? [O(`Принять: ${G.LAWS[k].n}`, { press: 3, go: s => { if (!law(s, k)) s.laws.push(k); } }, G.LAWS[k].d)] : []), O('Просить у всех терпения', { inf: 7, g: { p: 1 } }, 'Пока беда, тебя слушают охотнее'), O('Не пользоваться чужой бедой', { g: { p: 2, w: 1 } })]; } },
    woeVain: { n: 'Зачем тратили?', w: () => 0, text: (s, e, a) => `Обошлось: ${K[a.p?.k]?.miss || 'беды не было'}. А на подготовку ушло ${fmt(a.p?.v || 0)} млн. Газета считает, сколько это школьных обедов.`,
      opts: (s, e, a) => [O('Показать расчёты и ответить за каждый рубль', { inf: -5, g: { p: 2, b: 1 } }), O('Продать запас', { bud: Math.max(1, R((a.p?.v || 2) * .4)), g: { v: -1, p: -1 } }, 'Вернётся меньше половины'), O('Отмолчаться', { g: { w: -2, b: -2 } })] },
    woeThank: { n: 'Те, кто помогал', w: () => 0, text: () => 'Люди, которые вышли помогать городу в беду, просят немного: доску с именами и отгулы на работе.', opts: s => [O('Дать и то и другое', { bud: -money(s, 4), g: { w: 4, v: 2, b: -1 } }), O('Вручить грамоты самому', { inf: -4, camp: 1, g: { w: 2 } }), O('Сказать спасибо на словах', { g: { w: -3, v: -2 } })] },
    // в оппозиции: распоряжается другой, но беда общая
    woeOutOne: { n: 'Беда при чужой власти', w: () => 0, out: true, text: s => `${s.shock?.k ? K[s.shock.k].hit : 'В городе беда.'} Распоряжается ${s.rival.n}. Люди смотрят, что делаешь ты.`, opts: s => [O('Открыть штаб помощи', { fund: -money(s, 4), camp: 5, g: { w: 1 } }, 'Каждая спасённая семья запомнит'), O('Работать руками вместе со всеми', { inf: -8, camp: 3.5 }), O('Обвинить губернатора', { camp: 2, g: { p: -2, w: -2 }, komp: 1 }, 'Губернатору хуже, но не все простят'), O('Переждать', {})] },
    woeOutTwo: { n: 'Кто виноват', w: () => 0, out: true, text: s => `Беда не кончается, а власть отчитывается о победах. Тебе принесли бумаги: ${s.rival.n} к ней не готовился.`, opts: s => [O('Показать бумаги', { camp: 4, g: { p: -2 } }), O('Предложить губернатору помощь', { inf: -6, camp: 2.5, g: { w: 2, p: 2 }, go: s => { if (s.shock) lose(s.shock, -8); } }, 'Городу станет легче'), O('Промолчать', {})] },
  });
  function aid(s) { const h = s.shock; if (h.k === 'flood') { for (const k in h.dam) h.dam[k] += 15; for (const k in h.wet) h.wet[k] *= .8; } else if (h.k === 'border') { h.food = Math.min(100, h.food + 20); for (const k in h.st) h.st[k] += 1.5; } else if (h.k === 'flu') h.tents += 50 * G.scale(s); else if (h.k === 'fire') { h.km += 2.5; h.cut = Math.min(100, h.cut + 20); } else h.fuel += 2; }
  for (const k of ['flood', 'fire', 'cold']) { const w = A[k].w; A[k].w = s => s.shock?.k && s.shock.stage !== 'after' ? 0 : w(s); } // мелкий паводок рядом с большим лишний

  // ---------- ход беды ----------
  // Не чаще раза за срок, не раньше полутора лет, и так, чтобы удар кончился хотя бы за два квартала до выборов.
  function plan(s) {
    const t = abs(s), last = s.shocks[0], L = [], free = Math.max(6, last ? last.end + 5 : 0); s.shockAt = { term: s.term };
    for (const k in K) { const w = K[k].w(s) * (s.shocks.slice(0, 2).some(x => x.k === k) ? 0 : 1); if (w <= 0) continue; const Q = []; for (let q = Math.max(t + 1, free, s.t0 + 3); q <= s.t0 + 12; q++) if (K[k].at.includes(((q % 4) + 4) % 4)) Q.push(q); if (Q.length) L.push([k, w, Q]); }
    if (!L.length || rnd(s) < .1) return; // бывают и совсем спокойные сроки
    let r = rnd(s) * L.reduce((a, l) => a + l[1], 0); const l = L.find(l => (r -= l[1]) <= 0) || L[0], hit = pick(s, l[2]); s.shockAt = { term: s.term, k: l[0], hit, sign: Math.max(t, hit - (rnd(s) < .5 ? 1 : 2)) };
  }
  function warn(s, k, q) {
    s.shock = { k, stage: 'signs', q, prep: [], spent: 0, show: 0, gov: !!s.out }; Object.assign(s.shock, K[k].seed(s)); say(s, `Признаки беды: ${K[k].n.toLowerCase()}. Вероятность ${risk(s)}%`, 'bad');
    if (!s.out) add(s, 'woeSign', undefined, { k });
  }
  function miss(s) { const h = s.shock, D = K[h.k]; s.shocks.unshift({ k: h.k, term: s.term, end: abs(s), res: 'miss', spent: h.spent, me: !s.out }); s.shocks.length = Math.min(s.shocks.length, 8); s.shock = null; say(s, `Обошлось: ${D.miss}`, 'good');
    if (!s.out) { if (h.spent) add(s, 'woeVain', undefined, { k: h.k, v: h.spent }); else s.inf = clamp(s.inf + 4, 0, 100); } }
  function strike(s) {
    const h = s.shock, D = K[h.k]; h.r = ready(s); Object.assign(h, { stage: 'hit', wk: 0, loss: 0, dial: Object.keys(D.dial)[0], bought: 0, pop0: s.pop, g: {} }); D.init(s, h); say(s, D.hit, 'bad');
    if (s.out) return add(s, 'woeOutOne', undefined, { k: h.k });
    s.inf = clamp(s.inf + 6, 0, 100); bump(s, { w: 1.5, p: 1.5, v: 1.5, b: 1 }); // в беду сплачиваются вокруг власти
    if (h.show && h.r < 50) { bump(s, { w: -3, p: -4 }); s.camp -= 2; say(s, 'Все вспомнили съёмку с подготовкой: на деле ничего не готово', 'bad'); }
    if (s.budget < money(s, 6)) { s.budget += money(s, 10); say(s, `Столица прислала ${money(s, 10)} млн из резерва: казна пуста`, 'good'); }
    add(s, 'woeOne', undefined, { k: h.k });
  }
  function finish(s) { // счёт: что осталось, кто благодарен, кто винит
    const h = s.shock, D = K[h.k], me = !s.out; h.wk = LONG; D.end(s, h); const l = h.loss, ok = l < 50; h.stage = 'after'; h.q = abs(s);
    if (ok) { if (D.fx === 'ents') for (const e of live(s)) e.health = Math.min(100, e.health + 6); else (s.fx ||= {})[D.fx] = { ...(s.fx?.[D.fx] || {}), n: Math.min(5, G.fx(s, D.fx) + 1) }; }
    const hit = Object.entries(h.g).filter(x => x[1] > 3).sort((a, b) => b[1] - a[1]).map(x => x[0]), all = ['w', 'p', 'v', 'b'], blame = l < 25 ? [] : hit.slice(0, 2), thank = l < 25 ? all.filter(k => !hit.includes(k)) : l < 50 ? all.filter(k => !blame.includes(k)).slice(0, 2) : [];
    for (const k of thank) up(s, k, 3); for (const k of blame) up(s, k, -2);
    if (me) { s.inf = clamp(s.inf + (l < 25 ? 10 : l < 50 ? 4 : 0), 0, 100); s.cap.trust = clamp(s.cap.trust + (l < 25 ? 6 : l < 50 ? 2 : -4), 0, 100); if (l >= 50) { s.budget += money(s, 10); say(s, `Столица даёт ${money(s, 10)} млн на восстановление`, 'good'); } if (s.rival.state === 'free') s.rival.str = clamp(s.rival.str + (l < 25 ? -6 : l < 50 ? 0 : 4), 5, 95); }
    s.shocks.unshift({ k: h.k, term: s.term, end: abs(s), res: l < 25 ? 'held' : l < 50 ? 'hard' : l < 75 ? 'bad' : 'lost', loss: R(l), me, thank, blame, left: D.left[ok ? 0 : 1], gone: R(h.gone || 0), homes: (h.torn || 0) + (h.homes || 0), show: h.show, stole: h.stole || 0, spent: h.spent, r: h.r }); s.shocks.length = Math.min(s.shocks.length, 8);
    say(s, `${D.done}. ${WORD(l)}: ${D.left[ok ? 0 : 1].toLowerCase()}`, TONE(l)); G.calc(s);
  }
  // Что беда даст на выборах: память слабеет за два года.
  function score(s) { const m = (s.shocks || []).find(x => x.res !== 'miss' && abs(s) - x.end < 8); if (!m) return null; const v = { held: 5, hard: 1.5, bad: -2.5, lost: -5 }[m.res] - (m.show && m.r < 50 && m.res !== 'held' ? 1.5 : 0) - (m.stole ? 1.5 : 0), old = 1 - (abs(s) - m.end) / 10;
    return [K[m.k].n, (m.me ? s.out ? v * .5 : v : s.out ? -v * .7 : 0) * old]; }
  function turn(s) { // первая неделя квартала
    if (s.shock && !s.shock.k) s.shock = null; s.shocks ||= []; const h = s.shock, t = abs(s);
    if (h?.stage === 'after' && t - h.q >= 4) s.shock = null;
    if (h?.stage === 'signs' && t >= h.q) { if (G.shockRoll(s)) strike(s); else miss(s); }
    if (s.shock?.stage === 'hit') { // обычные дела уступают место
      s.came = { q: t, n: Math.max(2, s.came?.q === t ? s.came.n : 0) };
      for (const l of s.later) if (l.q <= s.q) l.q = s.q + 1; for (const d of s.debts) if (d.due <= s.q && left(s) > 2) d.due = s.q + 1;
      if (s.cap.task && s.cap.task.due <= s.q) s.cap.task.due = s.q + 1; s.cap.next = Math.max(s.cap.next, s.q + 1);
    }
    if (s.shockAt?.term !== s.term) plan(s);
    if (!s.shock && s.shockAt.k && t >= s.shockAt.sign) { const p = s.shockAt; s.shockAt = { term: s.term }; if (t < p.hit) G.shockWarn(s, p.k, p.hit); }
  }
  function week(s) {
    if (s.week % QW === 1) turn(s);
    const H = s.shock; if (H?.stage !== 'hit') return;
    K[H.k].tick(s, H); H.wk++;
    if (H.wk === 7) add(s, s.out ? 'woeOutTwo' : 'woeCap', undefined, { k: H.k }); else if (!s.out && H.wk === 14) add(s, 'woeTwo', undefined, { k: H.k }); else if (!s.out && H.wk === 20) add(s, 'woeLaw', undefined, { k: H.k });
    if (H.wk >= LONG) finish(s);
  }
  function fit(s) { if (!s.shock?.k) s.shock = null; s.shocks ||= []; return s; }

  const make = G.new, equip = G.equip, tick = G.weekTick, ballot = G.ballot, view = G.view;
  G.new = (...a) => fit(make(...a)); G.equip = s => { equip(s); fit(s); }; G.weekTick = s => { tick(s); week(s); };
  G.ballot = s => { const L = ballot(s), v = score(s); return v && Math.abs(v[1]) >= .1 ? [...L, v] : L; };
  G.view = (s, a) => { const v = view(s, a); if (a.id === 'woeOne' || a.id === 'woeTwo') v.n = K[a.p?.k]?.[a.id === 'woeOne' ? 'one' : 'two'].n || v.n; return v; }; // имя дела зависит от беды
  Object.assign(G, { SHOCKS: K, SHORE, shockRisk: risk, shockReady: ready, shockRows: readyRows, shockPrep: prepCost, shockBuy: buyCost, shockAct: act, shockLeft: left26, shockWord: WORD, shockTone: TONE, shockScore: score, shockWarn: warn, shockRoll: s => rnd(s) * 100 < risk(s), shoreOf });
})();

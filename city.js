// Город живёт сам: клетки, население, предприятия, группы. Без DOM, состояние — чистый JSON.
const Gov = (() => {
  const N = 84, WEEK = 10, QW = 13, TERM = 16, CX = 44, CY = 42, OLD = 56, RIM = 14; // RIM — полоса новых земель вокруг прежней карты OLD на OLD
  const T = { MEADOW: 0, WATER: 1, FOREST: 2, FIELD: 3, ROAD: 4, HOUSE: 5, FLAT: 6, SHOP: 7, PLANT: 8, DACHA: 9, PARK: 10, HALL: 11, SCHOOL: 12, HOSP: 13, CLEAN: 14, SITE: 15, POWER: 16, WELL: 17, HEAT: 18, POLICE: 19, FIRE: 20, SOCIAL: 21, BIZ: 22, YARD: 23, PART: 24, MARK: 25 };
  const GROUPS = { w: { n: 'Рабочие', k: .4 }, p: { n: 'Бюджетники', k: .25 }, v: { n: 'Деревни', k: .2 }, b: { n: 'Бизнес', k: .15 } };
  const ENTS = [
    { n: 'Комбинат «Северный»', who: 'Глеб Рудаков', kind: 'metal', jobs: 1900, dirt: 44, health: 52, what: 'металл' },
    { n: 'Лесхоз «Сосна»', who: 'Тамара Лесина', kind: 'wood', jobs: 650, dirt: 5, health: 58, what: 'лес' },
    { n: 'Агрохолдинг «Нива»', who: 'Пётр Залесный', kind: 'agro', jobs: 750, dirt: 5, health: 60, what: 'зерно' },
    { n: 'Стройтрест «Монолит»', who: 'Артур Плиткин', kind: 'build', jobs: 600, dirt: 2, health: 60, what: 'стройку' },
    { n: 'Технопарк «Контур»', who: 'Инна Светлова', kind: 'tech', jobs: 450, dirt: 0, health: 55, what: 'приборы' },
  ];
  const LAWS = {
    forest: { n: 'Лес не трогаем', d: 'В лесу нельзя строить и рубить. Деревни за, лесопилка и строители против.' },
    holiday: { n: 'Налоговые каникулы', d: 'Бизнес оживает, но налогов с предприятий на 40% меньше.' },
    bus: { n: 'Бесплатный автобус', d: 'Меньше пробок, довольны рабочие и деревни. Стоит денег каждый квартал.' },
    eco: { n: 'Экоконтроль', d: 'Грязи вдвое меньше. Грязным предприятиям тяжело.' },
    dense: { n: 'Высотная застройка', d: 'Жильё растёт вверх, а не в лес. Дома строятся быстрее, пробок больше.' },
    dacha: { n: 'Дачная амнистия', d: 'Вокруг города растут дачи. Деревни довольны, лес тает.' },
    pay: { n: 'Надбавка бюджетникам', d: 'Врачи и учителя за тебя. Дорого, и чем больше город, тем дороже.' },
    local: { n: 'Нанимай местных', d: 'Безработица ниже, но бизнес ворчит, а при нехватке рук задыхается.' },
    open: { n: 'Открытые закупки', d: 'Бизнес доверяет, следов меньше. Но деньги на кампанию в обмен на услуги брать нельзя.' },
    quiet: { n: 'Закон о митингах', d: 'Влияния больше, скандалы тише. Бюджетники и рабочие недовольны.' },
    patrol: { n: 'Усиленные патрули', d: 'Преступность ниже, силовики довольны. Людям надоедают проверки, бюджет платит.' },
    aid: { n: 'Пособия малоимущим', d: 'Соцзащите нужно на треть меньше мест, спокойнее на улицах. Стоит денег каждый квартал.' },
  };
  // Службы: one — сколько даёт одно здание, need — сколько нужно городу сейчас, up — содержание в квартал.
  const SERV = {
    school: { n: 'Школы', one: 920, u: 'мест', need: s => s.pop * .131, miss: 'школ', cost: 14, up: 1.4, t: T.SCHOOL, b: 'Школа' },
    hosp: { n: 'Больницы', one: 120, u: 'коек', need: s => s.pop * .0086, miss: 'больниц', cost: 20, up: 2.2, t: T.HOSP, b: 'Больница' },
    power: { n: 'Свет', one: 14, u: 'МВт', need: (s, c) => s.pop / 1000 * 1.1 + c.entJobs / 1000 * 2.2, miss: 'подстанций', cost: 10, up: .8, t: T.POWER, b: 'Подстанция' },
    water: { n: 'Вода', one: 5.5, u: 'тыс. м³ в день', need: (s, c) => s.pop / 1000 * .25 + c.entJobs / 1000 * .28, miss: 'водозаборов', cost: 10, up: .8, t: T.WELL, b: 'Водозабор' },
    heat: { n: 'Газ и тепло', one: 30, u: 'Гкал, зимний пик', need: s => s.pop / 1000 * 1.9, miss: 'котельных', cost: 10, up: .9, t: T.HEAT, b: 'Котельная' },
    police: { n: 'Полиция', one: 48, u: 'сотрудников', need: s => s.pop / 300, miss: 'отделов', cost: 8, up: 1.1, t: T.POLICE, b: 'Отдел полиции' },
    fire: { n: 'Пожарные', one: 6, u: 'машин', need: s => s.pop / 2400, miss: 'частей', cost: 7, up: .7, t: T.FIRE, b: 'Пожарная часть' },
    social: { n: 'Соцзащита', one: 300, u: 'семей под опекой', need: (s, c) => s.pop * .015 * (1 + c.unemp * 3) * (law(s, 'aid') ? .65 : 1), miss: 'центров', cost: 6, up: .7, t: T.SOCIAL, b: 'Центр помощи' },
  };
  const FORCE = { n: 'Управление внутренних дел', who: 'Роман Щитов', kind: 'force', jobs: 0, dirt: 0, health: 60, what: 'порядок' };
  const PROJ = {
    homes: { n: 'Жилой квартал', cost: 22, t: T.FLAT, d: 'Несколько домов вокруг двора. Рабочие рады' },
    park: { n: 'Парк', cost: 8, t: T.PARK, d: 'Рабочим и бюджетникам приятно, участок никто не застроит' },
    clean: { n: 'Очистные', cost: 36, t: T.CLEAN, d: 'Ставь у реки: грязи в воде почти вдвое меньше' },
    biz: { n: 'Деловой квартал', cost: 24, t: T.BIZ, d: 'Приносит до 5 млн каждый квартал и 450 рабочих мест' },
    ring: { n: 'Объездная', cost: 42, d: 'Разгрузит улицы, место выбирать не нужно' },
  };
  // Большие проекты: по одному на город, открываются по мере роста. rank — с какой ступени.
  const RANKS = [{ n: 'Городок', pop: 0 }, { n: 'Город', pop: 20000 }, { n: 'Крупный город', pop: 26000 }, { n: 'Центр области', pop: 33000 }, { n: 'Столица края', pop: 42000 }];
  const MARKS = {
    stad: { n: 'Стадион', cost: 30, rank: 1, d: 'Подросткам есть куда идти: преступность ниже на 6. Рабочие довольны, билеты приносят деньги' },
    uni: { n: 'Университет', cost: 38, rank: 2, d: 'Молодёжь перестанет уезжать, город растёт быстрее. 600 рабочих мест, бюджетники за тебя' },
    tram: { n: 'Трамвай', cost: 46, rank: 2, d: 'Улицы выдержат ещё 9 тысяч жителей, пробки заметно меньше' },
    indu: { n: 'Промышленный парк', cost: 38, rank: 1, d: '2 200 рабочих мест сразу. Немного грязи в реку, деревни против' },
    air: { n: 'Аэропорт', cost: 62, rank: 3, d: 'Много денег каждый квартал, бизнес счастлив, люди едут. Деревням шумно. Ставь подальше от центра' },
    sky: { n: 'Высотный центр', cost: 70, rank: 3, d: 'Жильё на 5 000 человек, 2 000 рабочих мест и аренда в бюджет' },
    expo: { n: 'Всемирная выставка', cost: 95, rank: 4, d: 'Дело всей жизни: о городе узнает весь мир' },
    spa: { n: 'Санаторий на озере', cost: 34, rank: 0, land: 'e', d: 'Врачам, учителям и пенсионерам есть где отдохнуть: бюджетники за тебя. 400 рабочих мест и путёвки в бюджет' },
    sci: { n: 'Наукоград', cost: 48, rank: 0, land: 'e', d: 'Лаборатории на 1 300 рабочих мест, без грязи. С университетом работает лучше. Появится новый хозяин' },
    port: { n: 'Морской порт', cost: 52, rank: 0, land: 's', d: '1 500 рабочих мест и сборы с грузов в бюджет. Бизнес доволен. Появится новый хозяин' },
    beach: { n: 'Морской курорт', cost: 40, rank: 0, land: 's', d: 'Набережная и пляж: город расхваливают, люди едут, рабочие довольны. Туристы платят в бюджет' },
    oil: { n: 'Нефтепромысел', cost: 56, rank: 0, land: 'n', d: 'Больше всего денег в бюджет и 1 100 рабочих мест. Грязь идёт в реку, деревни против. Появится новый хозяин' },
    wild: { n: 'Заповедник', cost: 24, rank: 0, land: 'n', d: 'Деревни за тебя, река чище на десятую часть, в город охотнее едут. Денег почти не приносит' },
    ski: { n: 'Горнолыжный курорт', cost: 44, rank: 0, land: 'w', d: 'Туристы платят в бюджет круглый год, 500 рабочих мест, бизнес доволен' },
    mine: { n: 'Рудник', cost: 40, rank: 0, land: 'w', d: '1 500 рабочих мест, комбинату рядом сырьё. Немного грязи, деревни против. Появится новый хозяин' },
  };
  // Новые земли: x, y — где встанет посёлок. На каждой можно построить только одно из двух.
  const LANDS = {
    e: { n: 'Озеро Светлое', x: 75, y: 43, d: 'Чистая вода и тишина в часе от города', two: ['spa', 'sci'] },
    s: { n: 'Морской берег', x: 44, y: 71, d: 'Город выходит к морю', two: ['port', 'beach'] },
    n: { n: 'Северная тайга', x: 44, y: 8, d: 'Глухой лес, а под ним нефть', two: ['oil', 'wild'] },
    w: { n: 'Синие горы', x: 8, y: 42, d: 'Снег на вершинах и руда внутри', two: ['ski', 'mine'] },
  }, LANDPOP = [17000, 23000, 29000, 36000];
  const OWN = {
    sci: { n: 'Наукоград «Светлый»', who: 'Лев Формулов', jobs: 1300, dirt: 0, what: 'приборы' }, port: { n: 'Порт «Южный»', who: 'Марина Причалова', jobs: 1500, dirt: 5, what: 'грузы' },
    oil: { n: 'Промысел «Факел»', who: 'Руслан Черных', jobs: 1100, dirt: 18, what: 'нефть' }, mine: { n: 'Рудник «Синяя гора»', who: 'Захар Кремнев', jobs: 1500, dirt: 12, what: 'руду' },
  };
  const runs = (s, k) => has(s, k) && s.ents.some(e => e.mark === k && e.open), MK = Object.keys(MARKS), has = (s, k) => !!(s.marks && s.marks[k] != null), perk = (s, k) => !!(s.perks && s.perks.includes(k)), twist = (s, k) => !s.out && s.twist === k, maxLaws = s => perk(s, 'law4') ? 4 : 3;
  for (const k in MARKS) PROJ[k] = { ...MARKS[k], t: T.MARK, mark: true };
  for (const k in SERV) PROJ[k] = { n: SERV[k].b, cost: SERV[k].cost, t: SERV[k].t, serv: true };
  for (const k in LANDS) PROJ['land_' + k] = { n: LANDS[k].n, cost: 26, claim: k, d: LANDS[k].d };
  const LAND = Array.from({ length: N * N }, (_, i) => { const x = i % N, y = (i - x) / N, o = { w: RIM - x, e: x - N + RIM + 1, n: RIM - y, s: y - N + RIM + 1 }, k = Object.keys(o).sort((a, b) => o[b] - o[a])[0]; return o[k] > 0 ? k : ''; });
  const owned = (s, k) => !!(s.lands && s.lands.includes(k)), ours = (s, i) => !LAND[i] || owned(s, LAND[i]); // можно ли здесь распоряжаться
  const hub = (s, x, y) => (s.lands || []).reduce((a, k) => Math.min(a, Math.hypot(x - LANDS[k].x, y - LANDS[k].y)), 99), town = (s, x, y) => Math.min(cdist(x, y), hub(s, x, y) + 6); // town — насколько это центр: у посёлка на новой земле он свой
  const landStop = (s, k) => owned(s, k) ? 'Уже освоено' : s.sites.some(p => PROJ[p.k].claim === k) ? 'Уже осваиваем' : (n => s.pop < n ? `Нужно жителей: ${n / 1000} 000` : '')(LANDPOP[(s.lands || []).length + s.sites.filter(p => PROJ[p.k].claim).length] || 0);
  const idx = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cdist = (x, y) => Math.hypot(x - CX, y - CY);
  function rnd(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  function hash(x, y, k) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, k) {
    const a = Math.floor(x), b = Math.floor(y), f = v => v * v * (3 - 2 * v), u = f(x - a), v = f(y - b);
    const p = hash(a, b, k), q = hash(a + 1, b, k), r = hash(a, b + 1, k), t = hash(a + 1, b + 1, k);
    return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v;
  }
  const riverX = (s, y) => 17 + RIM + 4.5 * Math.sin((y - RIM) / 9 + s.seed % 6) + 1.5 * Math.sin((y - RIM) / 4);
  // Расстояние до середины воды: река, море на юге, озеро на востоке. Меньше 1.6 — вода. Та же формула в view.js для шейдера.
  const shore = x => 75.6 + 1.1 * Math.sin(x / 6) + .6 * Math.sin(x / 2.7), LAKE = [76.4, 30.5, 4.6, 7.4];
  const bed = (s, x, y) => Math.max(0, Math.min(Math.abs(x - riverX(s, y)), 1.75 + shore(x) - y, 1.75 + (Math.hypot((x - LAKE[0]) / LAKE[2], (y - LAKE[1]) / LAKE[3]) - 1) * 5));
  const isRiver = (s, x, y) => bed(s, x, y) < 1.6;
  const wild = (s, x, y) => { const a = x - RIM, b = y - RIM, l = LAND[idx(x, y)], f = noise(a / 7, b / 7, s.seed) * .7 + noise(a / 3, b / 3, s.seed + 5) * .3 - (cdist(x, y) < 9 ? .3 : 0); return isRiver(s, x, y) ? T.WATER : f > (l === 'n' ? .33 : l === 's' ? .6 : .46) && !(l === 's' && y > 72) ? T.FOREST : T.MEADOW; };
  const near4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const law = (s, k) => s.laws.includes(k);
  const fx = (s, k) => { const v = s.fx && s.fx[k]; return v ? v.n : 0; }; // принятые меры: сколько раз или действует ли сейчас
  const scale = s => Math.pow(s.pop / 12000, .55); // суммы растут вместе с городом
  const money = (s, v) => Math.max(1, Math.round(v * scale(s)));
  const left = s => TERM - s.q; // кварталов до выборов, считая текущий

  // ---------- карта ----------
  function put(s, x, y, t, lv = 0) { if (!inside(x, y)) return; s.t[idx(x, y)] = t; s.lv[idx(x, y)] = lv; s.rev++; }
  const at = (s, x, y) => inside(x, y) ? s.t[idx(x, y)] : -1;
  function road(s, x, y) { if (inside(x, y) && !(at(s, x, y) === T.PLANT || at(s, x, y) >= T.HALL)) put(s, x, y, T.ROAD); }
  function link(s, x, y) { for (let i = x; i !== CX; i += Math.sign(CX - x)) road(s, i, y); }
  function plant(s, e, x, y) { e.x = x; e.y = y; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) put(s, x + i, y + j, T.PLANT, e.id); link(s, x, y + 2); }
  // Большие здания: службы 2 на 2, заводы до 5 на 5. Главная клетка хранит здание, остальные — PART.
  function widen(s, x, y, w, n, all) { // куда расширить квадрат w до n: только пустое место и частные дома, чем меньше сноса, тем лучше
    let b = null, bs = 1e9;
    for (let j = 0; j <= n - w; j++) for (let i = 0; i <= n - w; i++) {
      const X = x - i, Y = y - j; let v = (i + j) * .01, ok = true;
      for (let c = Y; ok && c < Y + n; c++) for (let a = X; a < X + n; a++) { if (a >= x && a < x + w && c >= y && c < y + w) continue; const t = at(s, a, c); if (!inside(a, c) || s.zone[idx(a, c)] === 1 || !([T.MEADOW, T.FOREST, T.FIELD, T.HOUSE, T.DACHA].includes(t) || (all && (t === T.SHOP || (t === T.FLAT && !s.mine.some(m => m.cells.includes(idx(a, c)))))))) { ok = false; break; } v += t === T.HOUSE || t === T.DACHA ? 1 : t === T.SHOP ? 2 : t === T.FLAT ? 2 + s.lv[idx(a, c)] : 0; }
      if (ok && v < bs) { bs = v; b = [X, Y]; }
    }
    return b;
  }
  const square = ([x, y], n) => { const L = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L.push([x + i, y + j]); return L; };
  function enlarge(s, x, y, all) { // служба на одной клетке становится зданием 2 на 2
    const t = at(s, x, y), r = widen(s, x, y, 1, 2, all); if (!r || (s.big ||= {})[idx(x, y)]) return false;
    for (const [a, b] of square(r, 2)) { delete s.dead[idx(a, b)]; put(s, a, b, T.PART); } put(s, r[0], r[1], t); s.big[idx(r[0], r[1])] = 2;
    for (const e of s.ents) if (e.kind === 'force' && e.x === x && e.y === y) { e.x = r[0]; e.y = r[1]; }
    return true;
  }
  function spread(s, e) { // завод занимает землю вокруг себя
    if (e.kind === 'force' || e.box) return; for (const n of [5, 4]) { const r = widen(s, e.x - 1, e.y - 1, 3, n); if (!r) continue; for (const [a, b] of square(r, n)) if (at(s, a, b) !== T.PLANT) { delete s.dead[idx(a, b)]; put(s, a, b, T.PART); } e.box = [r[0], r[1], n]; return; }
  }
  function owner(s, x, y) { // чья это клетка: завод целиком или главная клетка службы
    for (const e of s.ents) if (e.box && x >= e.box[0] && y >= e.box[1] && x < e.box[0] + e.box[2] && y < e.box[1] + e.box[2]) return { ent: e.id, x, y };
    if (at(s, x, y) === T.PART) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (at(s, x + i, y + j) === T.MARK) return { x: x + i, y: y + j };
    if (at(s, x, y) === T.PART) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (inside(x - i, y - j) && s.big && s.big[idx(x - i, y - j)]) return { x: x - i, y: y - j };
    return { x, y };
  }
  function block(s, x, y, cells, n) { // дома вокруг двора: n этажей-секций по 260 мест
    const far = ([a, b]) => Math.abs(a - x) + Math.abs(b - y), B = cells.filter(q => far(q) || cells.length < 7).sort((a, b) => far(b) - far(a)), lv = B.map(() => 0); let got = 0;
    for (let i = 0; n > 0 && i < B.length * 6; i++, n--) lv[i % B.length]++;
    for (const [a, b] of cells) { delete s.dead[idx(a, b)]; put(s, a, b, T.YARD); } B.forEach(([a, b], i) => { if (lv[i]) put(s, a, b, T.FLAT, lv[i]); got += lv[i] * 260; }); return got;
  }
  function oldBlocks(s) { // кварталы из старых партий: высотка на окраине, хотя ближе к центру полно частных домов. Сам город так не строит
    const H = [], L = []; s.t.forEach((t, i) => { const d = cdist(i % N, Math.floor(i / N)); if (t === T.HOUSE) H.push(d); else if (t === T.FLAT && s.lv[i] >= 4 && !(s.mine || []).some(m => m.cells.includes(i))) L.push([i, d]); });
    return L.filter(([, d]) => H.filter(h => h < d - 1).length >= 12).map(([i]) => i);
  }
  function renew(s, i) { // старый квартал разворачивается на 3 на 3, жильё в нём не пропадает
    const X = i % N, Y = Math.floor(i / N), fit = (a, b) => inside(a, b) && s.zone[idx(a, b)] !== 1 && ([T.MEADOW, T.FOREST, T.FIELD, T.HOUSE].includes(at(s, a, b)) || (at(s, a, b) === T.FLAT && !s.mine.some(m => m.cells.includes(idx(a, b))))); let b = null, bs = -1;
    for (let y = Y - 1; y <= Y + 1; y++) for (let x = X - 1; x <= X + 1; x++) { const L = square([x - 1, y - 1], 3).filter(q => fit(...q)); if (L.length > bs && L.some(([a, c]) => a === x && c === y)) { bs = L.length; b = { x, y, L }; } }
    if (!b || bs < 3) return 0;
    const had = b.L.reduce((a, [x, y]) => a + (at(s, x, y) === T.FLAT ? s.lv[idx(x, y)] * 260 : at(s, x, y) === T.HOUSE ? 90 : 0), 0), was = s.c.housing, got = block(s, b.x, b.y, b.L, Math.max(Math.ceil(had / 260), 9)); drive(s, b.x, b.y); calc(s);
    s.mine.push({ k: 'homes', x: b.x, y: b.y, w: s.week, cells: b.L.map(([x, y]) => idx(x, y)), got, was, now: s.c.housing, need: s.pop * 1.05 }); return got - had;
  }
  function grand(s) { // один раз на партию: всё, что было маленьким, становится большим; жильё и природа для расчёта не меняются
    if (s.grand) return 0; s.grand = 1; s.mine ||= []; const c0 = calc(s), h0 = c0.housing, f0 = c0.forest, d0 = c0.field; let gift = 0, n = 0;
    for (const i of oldBlocks(s)) if (s.t[i] === T.FLAT && !s.mine.some(m => m.cells.includes(i))) { gift += renew(s, i); n++; }
    for (const e of s.ents) spread(s, e);
    const S = [T.CLEAN, ...Object.values(SERV).map(q => q.t)]; s.t.map((t, i) => S.includes(t) ? i : -1).filter(i => i >= 0).forEach(i => {
      const x = i % N, y = Math.floor(i / N); if (enlarge(s, x, y, true)) return; // не помещается: переезжает рядом, на старом месте двор
      const v = s.t[i], k = Object.keys(SERV).find(k => SERV[k].t === v), p = k ? autoLot(s, k, LOCAL.includes(k) ? distOf(s, x, y) : undefined) || autoLot(s, k) : null; if (!p || !widen(s, p.x, p.y, 1, 2)) return;
      put(s, x, y, T.YARD); put(s, p.x, p.y, v); for (const e of s.ents) if (e.kind === 'force' && e.x === x && e.y === y) { e.x = p.x; e.y = p.y; } enlarge(s, p.x, p.y);
    });
    for (let k = c0.shop - calc(s).shop; k > 0; k--) { let b = -1, bd = 1e9; s.t.forEach((t, i) => { const d = cdist(i % N, Math.floor(i / N)) + hash(i, 5, s.seed) * 6; if (t === T.HOUSE && !s.dead[i] && d < bd) { bd = d; b = i; } }); if (b < 0) break; put(s, b % N, Math.floor(b / N), T.SHOP, 1); } // магазины переезжают в соседние дома
    calc(s); for (let i = 0; i < 400 && s.c.housing < h0 + gift; i++) { taller(s); calc(s); }
    if (f0) s.forest0 *= s.c.forest / f0; if (d0) s.field0 *= s.c.field / d0; calc(s); return n;
  }
  function create(seed, way = {}) { // way — особое начало из starts.js: свои хозяева, места, размер города
    const R = way.r || 6.3, D = Math.floor(R), s = { v: 1, seed, rng: seed, rev: 0, week: 0, acc: 0, q: 0, term: 1, phase: 'play', t: [], lv: [], dead: {}, zone: {}, sites: [],
      pop: 12000, budget: 40, fund: 3, inf: 30, press: 0, komp: 0, river: 38, tax: 0, pay: 0, ring: 0, laws: [], debts: [], later: [], inbox: [], mem: {}, log: [], recent: [], shock: {},
      g: { w: 55, p: 52, v: 54, b: 52 }, ents: (way.ents || ENTS).map((e, id) => ({ id, ...e, size: 1, mood: 0, mk: 0, tb: 0, clean: false, open: true })), rivals: 0, news: [], ...way.s };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = wild(s, x, y); s.t.push(way.tile ? way.tile(s, x, y, t) : t); s.lv.push(0);
    }
    for (let i = RIM; i < N - RIM; i++) { road(s, CX, i); road(s, i, CY); }
    for (let y = CY - D; y <= CY + D; y++) for (let x = CX - D; x <= CX + D; x++) {
      if (cdist(x, y) > R || at(s, x, y) === T.WATER || at(s, x, y) === T.ROAD) continue;
      if ((x - CX) % 4 === 0 || (y - CY) % 4 === 0) road(s, x, y);
      else if (rnd(s) < .93) put(s, x, y, cdist(x, y) < 3.2 && rnd(s) < .45 ? T.FLAT : rnd(s) < .14 ? T.SHOP : T.HOUSE, 1);
    }
    put(s, CX + 1, CY + 1, T.HALL); put(s, CX - 1, CY + 3, T.SCHOOL); put(s, CX + 5, CY - 1, T.SCHOOL); put(s, CX + 3, CY + 5, T.HOSP); put(s, CX - 2, CY - 2, T.PARK);
    for (const [x, y] of [[CX + 9, 61], [Math.round(riverX(s, 60)) - 6, 59], [61, 27]]) { // деревни
      link(s, x, y);
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        const t = at(s, x + i, y + j), d = Math.hypot(i, j);
        if (t !== T.MEADOW && t !== T.FOREST) continue;
        if (d < 2.6 && Math.abs(j) < 3 && rnd(s) < .6) put(s, x + i, y + j, T.DACHA); else if (d < 5.4 && rnd(s) < .85) put(s, x + i, y + j, T.FIELD);
      }
    }
    [[Math.round(riverX(s, 24)) + 4, 24], [21, 34], [55, 54], [57, 37], [50, 30]].forEach((p, i) => plant(s, s.ents[i], ...(way.at && way.at[i] || p)));
    s.forest0 = s.t.filter((t, i) => t === T.FOREST && !LAND[i]).length; s.field0 = s.t.filter(t => t === T.FIELD).length;
    equip(s); grand(s); s.start = { pop: s.pop, rating: rating(s) }; s.prev = snap(s);
    return s;
  }

  function stretch(s) { // старая карта 56 на 56 ложится в середину новой, всё, что помнит место, переезжает вместе с ней
    if (s.t.length !== OLD * OLD) return false; const M = i => (Math.floor(i / OLD) + RIM) * N + i % OLD + RIM, keys = o => Object.fromEntries(Object.entries(o || {}).map(([i, v]) => [M(+i), v])), t0 = s.t, lv0 = s.lv, xy = p => { if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) { p.x += RIM; p.y += RIM; } };
    s.t = []; s.lv = Array(N * N).fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s.t.push(wild(s, x, y)); t0.forEach((t, i) => { s.t[M(i)] = t; s.lv[M(i)] = lv0[i] || 0; });
    for (const k of ['dead', 'zone', 'big']) if (s[k]) s[k] = keys(s[k]); for (const k in s.marks || {}) s.marks[k] = M(s.marks[k]);
    const seen = new Set(); for (const p of [...(s.mine || []), s.opened, ...s.sites, ...s.ents, s.fire]) { if (!p || seen.has(p)) continue; seen.add(p); xy(p); if (p.cells) p.cells = p.cells.map(c => Array.isArray(c) ? [c[0] + RIM, c[1] + RIM] : M(c)); if (p.box) p.box = [p.box[0] + RIM, p.box[1] + RIM, p.box[2]]; }
    s.rev++; return s.wide = true;
  }
  function settle(s, k) { // новая земля: тракт от города, посёлок на перекрёстке
    const L = LANDS[k], dx = Math.sign(L.x - CX), dy = Math.sign(L.y - CY); (s.lands ||= []).push(k);
    const lay = (x, y) => { if ([T.MEADOW, T.FOREST, T.FIELD].includes(at(s, x, y))) put(s, x, y, T.ROAD); }; for (let i = 0; i < 40; i++) { const x = CX + dx * i, y = CY + dy * i; if (Math.hypot(x - CX, y - CY) > Math.hypot(L.x - CX, L.y - CY) + 4) break; lay(x, y); }
    let shop = 0; for (let y = L.y - 6; y <= L.y + 6; y++) for (let x = L.x - 6; x <= L.x + 6; x++) { const d = Math.hypot(x - L.x, y - L.y); if (d > 5.6 || ![T.MEADOW, T.FOREST].includes(at(s, x, y))) continue;
      if ((x - CX) % 4 === 0 || (y - CY) % 4 === 0) put(s, x, y, T.ROAD); else if (rnd(s) < .6 - d * .05) put(s, x, y, d < 3 && shop < 2 && rnd(s) < .3 ? (shop++, T.SHOP) : T.HOUSE, 1); else if (at(s, x, y) === T.FOREST && d < 4) put(s, x, y, T.MEADOW); }
    bump(s, { w: 3, b: 3, v: -1 });
  }

  // Службы и силовики. Этим же путём старая партия получает то, чего в ней не было.
  function equip(s) {
    s.crime ??= 24; s.cops ??= 0; s.v = 2; calc(s);
    for (const k in SERV) for (let i = 0; i < 9 && s.c.sv[k].have < s.c.sv[k].need * 1.18; i++) { if (k === 'school' || k === 'hosp') break; const p = autoLot(s, k); if (!p) break; put(s, p.x, p.y, SERV[k].t); calc(s); }
    if (!s.ents.some(e => e.kind === 'force')) { const p = autoLot(s, 'police') || { x: CX + 2, y: CY + 9 }; put(s, p.x, p.y, T.POLICE); s.ents.push({ id: s.ents.length, ...FORCE, ...p, size: 1, mood: 5, mk: 0, tb: 0, clean: false, open: true, honest: .25 + rnd(s) * .7, hook: 0, kept: 0, deals: 0, blind: 0 }); }
    calc(s);
  }
  // Районы: центр, четыре стороны и деревни. mix — чьи там голоса.
  const DIST = { c: { n: 'Центр', x: CX, y: CY, mix: { p: .5, b: .3, w: .2 } }, n: { n: 'Заводской', x: CX - 6, y: CY - 6, mix: { w: .75, p: .15, b: .1 } }, e: { n: 'Восточный', x: CX + 6, y: CY - 6, mix: { b: .45, p: .35, w: .2 } }, s: { n: 'Южный', x: CX + 6, y: CY + 6, mix: { w: .55, p: .35, b: .1 } }, z: { n: 'Заречный', x: CX - 6, y: CY + 6, mix: { w: .5, p: .2, v: .3 } }, v: { n: 'Деревни', x: CX + 9, y: 61, mix: { v: 1 } } };
  const LOCAL = ['school', 'hosp', 'police', 'fire'];
  const side = (x, y) => cdist(x, y) <= 4 ? 'c' : y < CY ? (x < CX ? 'n' : 'e') : x < CX ? 'z' : 's';
  const distOf = (s, x, y) => at(s, x, y) === T.DACHA || (cdist(x, y) > 9 && touches(s, x, y, t => t === T.DACHA, 3)) ? 'v' : side(x, y);
  function districts(s) {
    const D = {}, by = {}; for (const k of LOCAL) by[SERV[k].t] = k; const smoke = s.ents.filter(e => e.open && e.dirt > 30 && !e.clean);
    for (const k in DIST) D[k] = { k, n: DIST[k].n, cap: 0, homes: 0, dead: 0, smoke: 0, park: 0, count: { school: 0, hosp: 0, police: 0, fire: 0 } };
    for (let i = 0; i < s.t.length; i++) { const t = s.t[i], x = i % N, y = (i - x) / N;
      if (t === T.HOUSE || t === T.FLAT || t === T.DACHA) { const d = D[t === T.DACHA ? 'v' : side(x, y)]; d.cap += t === T.HOUSE ? 90 : t === T.FLAT ? 260 * s.lv[i] : 25; d.homes++; if (s.dead[i]) d.dead++; if (smoke.some(e => Math.hypot(e.x - x, e.y - y) < 11)) d.smoke++; }
      else if (t === T.PARK) D[distOf(s, x, y)].park++; else if (by[t]) D[distOf(s, x, y)].count[by[t]]++; }
    const all = Object.values(D).reduce((a, d) => a + d.cap, 0) || 1;
    for (const k in D) { const d = D[k], mix = DIST[k].mix; d.share = d.cap / all; d.pop = Math.round(s.pop * d.share); d.b = s.ds?.[k] || 0; d.sv = {}; let r = 0;
      for (const q of LOCAL) { const need = s.c.sv[q].need * d.share, have = d.count[q] * SERV[q].one, own = need > 0 ? Math.min(1, have / need) : 1; d.sv[q] = { have, need, r: Math.max(own, .6 * Math.min(1, s.c.sv[q].r)) }; r += d.sv[q].r / LOCAL.length; }
      d.why = { 'службы рядом': (r - .78) * 26, 'парки': Math.min(4, d.park * 2), 'дым заводов': d.homes ? -8 * d.smoke / d.homes : 0, 'пустые дома': d.homes ? -Math.min(8, 30 * d.dead / d.homes) : 0, 'твои дела здесь': d.b };
      d.local = clamp(Object.values(d.why).reduce((a, b) => a + b, 0), -18, 18); d.mood = clamp(Object.keys(mix).reduce((a, g) => a + mix[g] * s.g[g], 0) + d.local, 0, 100); }
    return D;
  }
  function autoLot(s, k, d) { // место выбирает город: водозабор у реки, станции с краю, остальное рядом с людьми
    let b = null, bs = -1e9; const far = k === 'power' || k === 'heat';
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      if (!free(s, x, y) || s.zone[idx(x, y)] === 1 || (x - CX) % 4 === 0 || (y - CY) % 4 === 0) continue;
      if (d && distOf(s, x, y) !== d) continue; const wet = touches(s, x, y, t => t === T.WATER, 2); if (k === 'water' ? !wet : !touches(s, x, y, t => t === T.ROAD, 2)) continue;
      const v = -Math.abs(cdist(x, y) - (d ? (d === 'c' ? 2 : 7) : far ? 11 : k === 'water' ? 8 : 5)) - (at(s, x, y) === T.FOREST ? 1 : 0) + hash(x, y, s.rev) * 2 - (v0 => v0 ? square(v0, 2).filter(([a, c]) => at(s, a, c) === T.HOUSE).length * .7 : 5)(widen(s, x, y, 1, 2)); if (v > bs) { bs = v; b = { x, y }; }
    }
    return b;
  }

  // ---------- расчёт положения дел ----------
  function calc(s) {
    const c = { housing: 0, forest: 0, field: 0, school: 0, hosp: 0, park: 0, clean: 0, shop: 0, biz: 0, dacha: 0, power: 0, water: 0, heat: 0, police: 0, fire: 0, social: 0 }, by = {};
    for (const k in SERV) by[SERV[k].t] = k;
    for (let i = 0; i < s.t.length; i++) {
      const t = s.t[i], on = !s.dead[i];
      if (t === T.HOUSE) c.housing += 90; else if (t === T.FLAT) c.housing += 260 * s.lv[i]; else if (t === T.DACHA) { c.housing += 25; c.dacha++; }
      else if (t === T.FOREST) { if (!LAND[i]) c.forest++; } else if (t === T.FIELD) c.field++; else if (by[t]) c[by[t]]++;
      else if (t === T.PARK) c.park++; else if (t === T.CLEAN) c.clean++; else if (t === T.BIZ) c.biz++; else if (t === T.SHOP && on) c.shop++;
    }
    c.housing += fx(s, 'dorm') * 450 + (has(s, 'sky') ? 5000 : 0); c.work = s.pop * .5 * (1 + fx(s, 'bring') * .05); c.entJobs = s.ents.reduce((a, e) => a + (e.open ? jobs(e) : 0), 0);
    c.jobs = c.entJobs + Math.min(c.shop * 110, s.pop * .207) + (c.school * 220 + c.hosp * 420) + s.pop * .02 + c.biz * 450 + (law(s, 'local') ? s.pop * .015 : 0) + fx(s, 'market') * 260 + s.pop * (fx(s, 'works') * .02 + fx(s, 'fair') * .012) + (has(s, 'uni') ? 600 : 0) + (has(s, 'indu') ? 2200 : 0) + (has(s, 'sky') ? 2000 : 0) + has(s, 'spa') * 400 + has(s, 'beach') * 400 + has(s, 'ski') * 500 + has(s, 'wild') * 80;
    const X = s.from && Gov.sagaCalc ? Gov.sagaCalc(s, c) : {}; // особое начало: свои места, жильё, деньги
    c.unemp = clamp(1 - c.jobs / c.work, .015, .6); c.lack = clamp(c.jobs / c.work - 1, 0, .4);
    c.tight = clamp((s.pop * 1.02 - c.housing) / s.pop, 0, .3); c.empty = clamp((c.housing - s.pop * 1.08) / c.housing, 0, .6);
    c.sv = {};
    for (const k in SERV) { const S = SERV[k], need = S.need(s, c) * (k === 'water' && twist(s, 'dry') ? 1.3 : 1), have = (c[k] + fx(s, 'ext_' + k) * .4) * S.one * (k === 'water' ? 1 - Math.max(0, s.river - 45) / 110 : 1) + (k === 'police' ? s.cops : 0) + fx(s, 'tmp_' + k) * need * .15 + (X.sv && X.sv[k] || 0); c.sv[k] = { have, need, r: have / need, gap: Math.max(0, 1 - have / need) }; }
    const V = c.sv, cold = (s.q + 1) % 4 === 0 ? 1 : .15;
    c.cover = Math.min(V.school.r, V.hosp.r); c.cold = V.heat.gap * cold;
    const force = s.ents.find(e => e.kind === 'force'), lazy = force && force.mood < -30 ? .7 : 1;
    c.crimeBy = { 'безработица': c.unemp * 170, 'мало полиции': Math.max(0, 1 - V.police.r * lazy) * 55, 'бедность без помощи': V.social.gap * 38, 'пустые дома': c.empty * 60, 'дань и свои люди': (s.shadow || 0) * 7, 'брошенные цеха': ruins(s).reduce((a, e) => a + Math.min(9, 2 + (s.week - (e.shut ?? s.week)) / 13), 0) };
    c.crimeTo = clamp(9 + Object.values(c.crimeBy).reduce((a, b) => a + b, 0) - (law(s, 'patrol') ? 11 : 0) - (has(s, 'stad') ? 6 : 0) + (twist(s, 'wave') ? 6 : 0) - (c.crimeCut = fx(s, 'cams') * 4 + fx(s, 'clubs') * 3 + fx(s, 'watch') * 6), 0, 100);
    c.jam = clamp((s.pop / (17000 + s.ring * 14000 + (has(s, 'tram') ? 9000 : 0) + fx(s, 'lanes') * 2500) - .62) * 75 * (law(s, 'bus') ? .7 : 1) * (law(s, 'dense') ? 1.12 : 1) * .92 ** fx(s, 'lights') * (fx(s, 'park') ? .87 : 1) * (fx(s, 'shift') ? .85 : 1) + (X.jam || 0), 0, 100);
    c.lost = clamp(1 - c.forest / s.forest0, 0, 1);
    c.dirt = s.ents.reduce((a, e) => a + (e.open ? e.dirt * e.size * (e.clean ? .3 : 1) : 0), 0) * (law(s, 'eco') ? .5 : 1) * Math.pow(.6, c.clean) * (fx(s, 'fine') ? .8 : 1) * (fx(s, 'pipe') ? .8 : 1) * (has(s, 'wild') ? .9 : 1) + Math.max(0, s.pop - 15000) / 1500 + (has(s, 'indu') ? 5 : 0);
    // Откуда деньги и куда уходят, млн в квартал: те же строки видит игрок.
    const calmTown = (1 - c.jam / 150) * (1 - s.crime / 140), S1 = (k, v) => law(s, k) ? v * scale(s) : 0;
    c.inBy = { 'Налоги с зарплат': c.work * (1 - c.unemp) / 1000 * 3.3 * (1 + s.tax * .22) * (perk(s, 'tax') ? 1.1 : 1), 'Предприятия': s.ents.reduce((a, e) => a + (e.open && !e.tb && !e.city ? jobs(e) / 1000 * e.health / 15 * (1 + s.tax * .3) : 0), 0) * (law(s, 'holiday') ? .6 : 1), 'Магазины и малый бизнес': s.pop / 1000 * .6 * calmTown * (twist(s, 'dear') ? 1.4 : 1), 'Деловые кварталы': c.biz * 6 * calmTown * (twist(s, 'dear') ? 1.25 : 1), 'Большие проекты': (has(s, 'stad') * 1.5 + has(s, 'air') * 13 + has(s, 'sky') * 4 + has(s, 'expo') * 6 + has(s, 'spa') * 1.8 + runs(s, 'sci') * 1.2 + runs(s, 'port') * 3 + has(s, 'beach') * 3 + runs(s, 'oil') * 6.5 + has(s, 'wild') * .8 + has(s, 'ski') * 4 + runs(s, 'mine') * 1) * scale(s), 'Платные парковки': fx(s, 'park') * 2 * scale(s), 'Рынки': fx(s, 'market') * .5, 'Городские предприятия': Math.max(0, cityPay(s)), ...X.in };
    c.outBy = { 'Улицы, дома, уборка': s.pop / 1000 * 1.3, 'Школы, больницы и другие службы': Object.keys(SERV).reduce((a, k) => a + (c[k] + fx(s, 'ext_' + k) * .4) * SERV[k].up, 0) + s.cops * .02, 'Прибавка бюджетникам': s.pop / 1000 * Math.max(0, s.pay) * .035 + S1('pay', 4), 'Закон: бесплатный автобус': S1('bus', 3), 'Закон: усиленные патрули': S1('patrol', 2.5), 'Закон: пособия': S1('aid', 3), 'Содержание больших проектов': MK.filter(k => has(s, k)).length * .7 * scale(s), 'Городские предприятия в убыток': Math.max(0, -cityPay(s)), 'Зарплата директоров': mun(s).reduce((a, e) => a + (e.dir ? DIRS[e.dir].pay : 0), 0) * scale(s), 'Команда': s.out || !s.team ? 0 : ((s.team.eng ? 1.2 : 0) + (s.team.desk ? .8 : 0)) * scale(s), 'Выплаты по кредитам и рассрочкам': (s.loans || []).reduce((a, l) => a + l.p, 0), ...X.out };
    c.lostTrade = (s.pop / 1000 * .6 + c.biz * 6) * (1 - calmTown);
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0); c.income = sum(c.inBy); c.spend = sum(c.outBy);
    return s.c = c;
  }
  // ---------- городские предприятия: кто руководит и ради чего работают ----------
  const DIRS = {
    pro: { n: 'Профессионал со стороны', d: 'Дела пойдут заметно лучше. Зарплата большая, на выборах не помощник', goal: 14, pay: 1.2, inf: 8, who: ['Марк Дельный', 'Нина Расчётова', 'Олег Толков'] },
    shop: { n: 'Главный инженер с завода', d: 'Дела чуть лучше, рабочие довольны', goal: 5, pay: .4, inf: 5, g: { w: 1 }, who: ['Захар Гайкин', 'Лида Токарева', 'Фёдор Резцов'] },
    own: { n: 'Свой человек', d: 'Каждый квартал несёт деньги в твой штаб, а к выборам приводит голоса. Дела хуже, и будет воровать', goal: -9, pay: .4, inf: 2, who: ['Эдик Верный', 'Жанна Своякова', 'Стас Другов'] },
    kin: { n: 'Родня хозяина', d: 'Спишет один твой долг. Дела хуже, и будет воровать', goal: -12, pay: .4, inf: 0, who: ['Ян Зятьков', 'Элла Кумова', 'Рома Сватов'], no: s => s.debts.length ? '' : 'Ты никому не должен' },
  };
  const RUN = {
    even: { n: 'Как есть', d: 'Без перекосов', jobs: 1, pay: 0 },
    gain: { n: 'Ради денег', d: 'Больше в бюджет, но рабочих мест на пятую часть меньше', jobs: .8, pay: 3.5, g: { w: -1 } },
    hire: { n: 'Ради работы', d: 'Рабочих мест на четверть больше, но дохода меньше', jobs: 1.25, pay: -3, g: { w: 1 } },
    cheap: { n: 'Дёшево людям', d: 'Продаёт жителям по низкой цене: бюджетники и деревни довольны, доход меньше', jobs: 1, pay: -4, g: { p: 1, v: 1 } },
  };
  const run = e => RUN[e.city && e.run || 'even'], payOf = e => jobs(e) / 1000 * ((e.health - 42) / 6 + run(e).pay), mun = s => s.ents.filter(e => e.open && e.city);
  function unseat(e) { e.dir = null; e.who = 'Временный директор'; delete e.told; }
  const few = (have, need, u) => have < need ? `Не хватает: ${Math.ceil(need - have)} ${u}` : '';
  const dirNo = (s, k) => (DIRS[k].no ? DIRS[k].no(s) : '') || few(s.inf, DIRS[k].inf, 'влияния');
  function seat(s, id, k) { const e = s.ents[id], D = DIRS[k]; if (!e || !e.open || !e.city || s.out || e.dir === k || dirNo(s, k)) return false; s.inf -= D.inf; if (k === 'kin') { const d = [...s.debts].sort((a, b) => b.size - a.size)[0]; s.debts = s.debts.filter(x => x !== d); } const n = s.seats = (s.seats || 0) + 1; e.dir = k; e.who = D.who[(n + s.seed) % D.who.length]; e.mood = 15; calc(s); return true; }
  function steer(s, id, k) { const e = s.ents[id]; if (!e || !e.open || !e.city || s.out || (e.run || 'even') === k || s.inf < 3) return false; s.inf -= 3; e.run = k; calc(s); return true; }
  function munQuarter(s) { // раз в квартал: что принесли директора и чем довольны люди
    if (s.out) return;
    for (const e of mun(s)) { for (const g of [run(e).g, e.dir && DIRS[e.dir].g]) if (g) bump(s, g); if (e.dir === 'own') { s.fund += money(s, 2); s.komp += .3; if (left(s) <= 1) s.camp += 1.5; } }
  }
  const cityPay = s => mun(s).reduce((a, e) => a + payOf(e), 0); // городское предприятие кормит бюджет или живёт за его счёт
  const jobs = e => Math.round(e.jobs * e.size * (.35 + e.health / 100) * run(e).jobs);
  const rating = s => Object.keys(GROUPS).reduce((a, k) => a + s.g[k] * GROUPS[k].k, 0);
  function targets(s) { // к чему сами собой сползают настроения
    const c = s.c, V = c.sv, tired = (s.out ? s.out.age * 1.3 : Math.max(0, (s.row ?? s.term - 1) - (s.kept || 0)) * 3 + s.komp * .5), broke = s.budget < 0;
    return {
      w: 71 - c.unemp * 170 - c.tight * 70 - s.river * .08 - c.jam * .14 + (law(s, 'bus') ? 6 : 0) + (law(s, 'local') ? 5 : 0) + Math.min(6, c.park * 1.5) - (law(s, 'quiet') ? 5 : 0) - s.tax * 5 - fx(s, 'park') * 3 + has(s, 'stad') * 3 + has(s, 'tram') * 2 + has(s, 'expo') * 3 + has(s, 'beach') * 3 + fx(s, 'clubs') - (V.power.gap + V.water.gap) * 30 - c.cold * 50 - V.social.gap * 8 - Math.max(0, s.crime - 18) * .16 + (law(s, 'aid') ? 4 : 0) - (law(s, 'patrol') ? 3 : 0) - tired,
      p: 64 + has(s, 'uni') * 4 + has(s, 'spa') * 4 + runs(s, 'sci') * 2 + has(s, 'expo') * 3 + clamp((c.cover - 1) * 38, -24, 7) + s.pay + (law(s, 'pay') ? 11 : 0) - (law(s, 'quiet') ? 8 : 0) - (broke ? 26 : 0) - V.water.gap * 22 - c.cold * 40 - s.crime * .07 - (law(s, 'patrol') ? 3 : 0) + Math.min(4, c.park) - tired,
      v: 68 + has(s, 'wild') * 6 - runs(s, 'oil') * 3 - runs(s, 'mine') * 2 - s.river * .32 - c.lost * 42 - clamp(1 - c.field / s.field0, 0, 1) * 34 + (law(s, 'bus') ? 7 : 0) + (law(s, 'dacha') ? 9 : 0) + (law(s, 'forest') ? 6 : 0) - V.fire.gap * 14 - V.social.gap * 12 + (law(s, 'aid') ? 5 : 0) - tired,
      b: 63 + runs(s, 'port') * 3 + has(s, 'air') * 3 + has(s, 'ski') * 3 - s.tax * 11 - s.press * .4 - c.jam * .16 - c.lack * 90 + (law(s, 'holiday') ? 10 : 0) + (law(s, 'open') ? 8 : 0) - (law(s, 'local') ? 7 : 0) - V.power.gap * 45 - Math.max(0, s.crime - 18) * .28 + s.ents.reduce((a, e) => a + e.mood, 0) / 25 - tired * .5,
    };
  }
  // Что мешает городу расти: главный список игрока, самое тяжёлое сверху. now/need — цифры, по которым это видно.
  const f = v => (v < 20 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('ru-RU');
  const blockers = s => topics(s).filter(b => b.v > .05).sort((a, b) => b.v - a.v);
  function topics(s) { // всё, за чем следит город, даже если сейчас там порядок
    const c = s.c, L = [
      { k: 'homes', n: 'Негде жить', v: c.tight * 6, now: f(c.housing), need: f(s.pop * 1.05), u: 'мест в домах', d: 'Разреши застройку, прими закон о высотках или построй квартал' },
      { k: 'jobs', n: 'Нет работы', v: (c.unemp - .06) * 6, now: f(c.unemp * 100) + '%', need: 'до 6%', u: `без работы ${f(c.unemp * c.work)} человек`, d: 'Поддержи предприятия, снизь налоги, пусти инвестора' },
      { k: 'hands', n: 'Не хватает рук', v: c.lack * 7, now: f(c.work), need: f(c.jobs), u: 'работников', d: 'Нужны новые жители, а значит жильё, службы и чистая река' },
      { k: 'river', n: 'Грязная река', v: (s.river - 35) / 60, now: f(s.river), need: 'до 35', u: 'грязь из 100', d: 'Очистные, экоконтроль или разговор с хозяевами. Грязная вода ещё и бьёт по водозаборам' },
      { k: 'jam', n: 'Город стоит в пробках', v: (c.jam - 30) / 60, now: f(c.jam), need: 'до 30', u: 'загрузка улиц из 100', d: 'Светофоры, парковки, автобус или объездная' },
      { k: 'crime', n: 'Преступность', v: (s.crime - 30) / 45, now: f(s.crime), need: 'до 30', u: 'из 100', d: `Сильнее всего добавляет: ${Object.entries(c.crimeBy).sort((a, b) => b[1] - a[1])[0][0]}` },
      { k: 'broke', n: 'Бюджет пуст', v: s.budget < 0 ? 1 : 0, now: f(s.budget), need: 'от 0', u: 'млн', d: 'Зарплаты задерживают. Подними налоги или откажись от дорогих законов' },
    ];
    for (const k in SERV) { const q = c.sv[k]; L.push({ k, n: SERV[k].n, serv: true, v: k === 'heat' ? c.cold * 2.4 + q.gap * .6 : q.gap * (k === 'fire' || k === 'social' ? 1.2 : 1.7), now: f(q.have), need: f(q.need), u: SERV[k].u, d: lackText(s, k) }); }
    return L;
  }
  function lackText(s, k) { // «не хватает 540 мест, это ещё 1»
    const q = s.c.sv[k], S = SERV[k], soon = s.sites.filter(p => p.k === k).length, d = q.need - q.have, w = `Уже строится: ${soon}`;
    if (d <= 0) return `Запас ${f(-d)}${soon ? `. ${w}` : ''}`;
    return `Не хватает ${f(d)}. Нужно ещё ${S.miss}: ${Math.ceil(d / S.one)}${soon ? `. ${w}` : ''}${k === 'water' && s.river > 45 ? '. Часть воды теряем из-за грязной реки' : ''}`;
  }
  const attract = s => { const c = s.c; return 1.13 - Math.max(0, c.unemp - .03) * 4.5 - Math.max(0, 1 - c.cover) * 1.1 - s.river * .004 - c.jam * .0065 - (c.sv.power.gap + c.sv.water.gap) * .9 - c.cold * 1.2 - Math.max(0, s.crime - 25) * .007 + Math.min(.15, c.park * .04) + Math.min(.5, c.lack * 2) + fx(s, 'lure') * .15 + has(s, 'uni') * .14 + has(s, 'air') * .1 + has(s, 'expo') * .2 + has(s, 'beach') * .08 + has(s, 'wild') * .05 + has(s, 'ski') * .04 + has(s, 'spa') * .03 + (twist(s, 'wave') ? .2 : 0) - (twist(s, 'neigh') ? .12 : 0); };

  // ---------- рост на карте ----------
  const free = (s, x, y) => { const t = at(s, x, y); if (!inside(x, y) || !ours(s, idx(x, y))) return false; return t === T.MEADOW || t === T.FIELD || (t === T.FOREST && !law(s, 'forest')); };
  const touches = (s, x, y, f, r = 1) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.abs(i) + Math.abs(j) <= r && (i || j) && f(at(s, x + i, y + j))) return true; return false; };
  const built = t => t >= T.HOUSE && t !== T.DACHA && t !== T.PLANT && t !== T.CLEAN;
  const any = s => { const L = s.lands && s.lands.length && rnd(s) < .4 ? LANDS[pick(s, s.lands)] : null, q = L ? 19 : OLD; return [Math.floor(rnd(s) * q) + (L ? L.x - 9 : RIM), Math.floor(rnd(s) * q) + (L ? L.y - 9 : RIM)]; }; // случайная клетка там, где город уже хозяин
  function spot(s, tries, score) {
    let best = null, bs = -1e9;
    for (let i = 0; i < tries; i++) {
      const [x, y] = any(s), z = s.zone[idx(x, y)];
      if (!free(s, x, y) || z === 1) continue;
      const v = score(x, y, z);
      if (v > bs) { bs = v; best = { x, y }; }
    }
    return bs > -1e8 ? best : null;
  }
  const lot = s => (x, y, z) => !touches(s, x, y, t => t === T.ROAD, 2) || !touches(s, x, y, built, 2) ? -1e9
    : -town(s, x, y) * .5 + (z === 2 ? 14 : 0) - (at(s, x, y) === T.FOREST ? 1.5 : 0) - (at(s, x, y) === T.FIELD ? 4 : 0) - s.ents.reduce((a, e) => a + (e.open && !e.clean && e.dirt > 30 && Math.hypot(e.x - x, e.y - y) < 6 ? 4 : 0), 0) + rnd(s) * 3;
  function street(s) {
    const p = spot(s, 500, (x, y, z) => (((x - CX) % 4 && (y - CY) % 4) || !touches(s, x, y, t => t === T.ROAD) || !touches(s, x, y, built, 2)) ? -1e9 : -town(s, x, y) + (z === 2 ? 14 : 0) + rnd(s) * 3);
    if (p) put(s, p.x, p.y, T.ROAD);
  }
  function house(s) {
    if (rnd(s) < .3) street(s);
    const p = spot(s, 500, (x, y, z) => (x - CX) % 4 === 0 || (y - CY) % 4 === 0 ? -1e9 : lot(s)(x, y, z));
    if (p) put(s, p.x, p.y, T.HOUSE, 1);
    return !!p;
  }
  function taller(s) {
    let best = -1, bs = -1e9;
    for (let i = 0; i < 160; i++) {
      const [x, y] = any(s), k = idx(x, y), t = inside(x, y) ? s.t[k] : -1;
      if (!(t === T.HOUSE || (t === T.FLAT && s.lv[k] < 4))) continue;
      const v = -town(s, x, y) - (t === T.FLAT ? s.lv[k] * 2 : 0) + (s.zone[k] === 2 ? 5 : 0);
      if (v > bs) { bs = v; best = k; }
    }
    if (best >= 0) { if (s.t[best] === T.HOUSE) { s.t[best] = T.FLAT; s.lv[best] = 1; } else s.lv[best]++; s.rev++; }
  }
  function growMap(s) {
    const c = s.c, E = s.ents, bld = E[3].open ? .5 + E[3].health / 70 : .4;
    let n = (law(s, 'dense') ? 2.2 : 1.5) * bld * (fx(s, 'rush') ? 1.7 : 1) * (s.pop / 14000), gap = s.pop * 1.05 + 200 - c.housing;
    for (; n > 0 && gap > 0; n--) {
      if (rnd(s) > n) break;
      if (rnd(s) < (law(s, 'dense') ? .7 : .3)) { taller(s); gap -= 200; } else gap -= house(s) ? 90 : (taller(s), 200);
    }
    if (c.shop < s.pop / 580 && rnd(s) < .5) { const p = spot(s, 300, (x, y, z) => (x - CX) % 4 === 0 || (y - CY) % 4 === 0 ? -1e9 : lot(s)(x, y, z) + 2); if (p) put(s, p.x, p.y, T.SHOP, 1); }
    if (rnd(s) < (law(s, 'dacha') ? .9 : .12)) { const p = spot(s, 200, (x, y) => { const d = cdist(x, y); return d < 11 || at(s, x, y) === T.FIELD ? -1e9 : -Math.abs(d - 16) + (touches(s, x, y, t => t === T.FOREST) ? 3 : 0) + (touches(s, x, y, t => t === T.ROAD, 3) ? 5 : 0) + rnd(s) * 4; }); if (p) put(s, p.x, p.y, T.DACHA); }
    if (E[1].open && !law(s, 'forest') && rnd(s) < E[1].health / 230) { // «Сосна» рубит ближний лес
      let b = -1, bd = 1e9;
      for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.FOREST && s.zone[i] !== 1 && ours(s, i)) { const d = Math.hypot(i % N - E[1].x, Math.floor(i / N) - E[1].y) + hash(i, 1, s.seed) * 5; if (d < bd) { bd = d; b = i; } }
      if (b >= 0) { s.t[b] = T.MEADOW; s.lv[b] = 1; s.rev++; } // lv 1 = пни
    }
    if (rnd(s) < (law(s, 'forest') ? .9 : .45)) { const [x, y] = any(s); if (at(s, x, y) === T.MEADOW && touches(s, x, y, t => t === T.FOREST) && town(s, x, y) > 11) put(s, x, y, T.FOREST); }
    // пустые дома видно на карте, даже если отчёт бодрый
    const want = Math.round(c.empty * c.housing / 130), now = Object.keys(s.dead);
    if (now.length < want) { const k = Math.floor(rnd(s) * s.t.length); for (let j = 0; j < s.t.length; j++) { const i = (k + j * 37) % s.t.length; if ([T.HOUSE, T.FLAT, T.SHOP].includes(s.t[i]) && !s.dead[i]) { s.dead[i] = 1; s.rev++; break; } } }
    else if (now.length > want) { delete s.dead[pick(s, now)]; s.rev++; }
  }

  // ---------- жизнь предприятия ----------
  function pulse(s, e) { // к какому здоровью идёт предприятие и что его тянет: by — слагаемые, 57 — обычный год
    const c = s.c, by = {
      'мода и спрос': e.mk * .7 + (twist(s, 'neigh') ? 8 : 0) - (twist(s, 'crisis') ? 8 : 0), 'высокие налоги': -s.tax * 11 + (law(s, 'holiday') ? 11 : 0), 'льгота': e.tb ? 14 : 0, 'поддержка города': e.city ? 8 : 0, 'директор': e.city && e.dir ? DIRS[e.dir].goal : 0,
      'грязная река': e.kind === 'agro' ? -s.river * .32 : e.kind === 'tech' ? -s.river * .18 : 0, 'нехватка леса': e.kind === 'wood' ? law(s, 'forest') ? -32 : -c.lost * 25 : 0, 'мало полей': e.kind === 'agro' ? -(1 - c.field / s.field0) * 30 : 0,
      'спрос на жильё': e.kind === 'build' ? c.tight * 90 + (law(s, 'dense') ? 8 : 0) : 0, 'школы и больницы': e.kind === 'tech' ? (c.cover - 1) * 20 + 6 : 0, 'соседство с наукой и сырьём': ((e.kind === 'tech' || e.mark === 'sci') && has(s, 'uni') ? 10 : 0) + (e.kind === 'metal' && runs(s, 'mine') ? 8 : 0),
      'экоконтроль': law(s, 'eco') && e.dirt > 30 && !e.clean ? -16 : 0, 'не хватает рук': -c.lack * (law(s, 'local') ? 110 : 60), 'пробки': -c.jam * .1, 'проверки и давление': -s.press * .08, 'не хватает света': -c.sv.power.gap * 75, 'не хватает воды': -c.sv.water.gap * 25, 'преступность': -Math.max(0, s.crime - 30) * .2 };
    const goal = 57 + Object.values(by).reduce((a, b) => a + b, 0); return { by, goal, bad: Object.entries(by).filter(([, v]) => v < -1.5).sort((a, b) => a[1] - b[1]), weeks: e.open && !e.city && e.health < 48 && goal < 12 ? Math.max(1, Math.ceil(Math.log((13 - goal) / Math.max(13.1 - goal, e.health - goal)) / Math.log(.95))) : null };
  }
  const ruins = s => s.ents.filter(e => !e.open && !e.gone), PEOPLE = ['Виктор Новиков', 'Алла Верещагина', 'Борис Запашный', 'Зоя Крутова', 'Игнат Дельцов', 'Рита Оборотова', 'Семён Подъёмов', 'Эмма Цехова'];
  const FATE = { // что сделать с закрытым или городским предприятием
    owner: { n: 'Найти нового хозяина', d: 'Откроется сразу, но с льготой на год и третью рабочих мест меньше. Старых долгов и обещаний не помнит', cost: () => '12 влияния', no: (s, e) => pulse(s, { ...e, tb: 4 }).goal < 28 ? 'Никто не идёт: здесь снова всё закроется. Сначала исправь то, что душит' : few(s.inf, 12, 'влияния'), go: (s, e) => { s.inf -= 12; fresh(s, e); e.size = Math.max(.5, e.size * .67); e.tb = 4; bump(s, { b: 4, w: 3 }); } },
    city: { n: 'Выкупить городу', d: 'Больше не закроется, и просить никто не будет. В хорошие годы приносит деньги, в плохие содержишь ты', cost: s => money(s, 20) + ' млн', no: s => few(s.budget, money(s, 20), 'млн'), go: (s, e) => { s.budget -= money(s, 20); fresh(s, e); e.city = true; unseat(e); e.mood = 0; e.size = Math.max(.6, e.size * .85); bump(s, { w: 5, b: -4 }); } },
    buy: { n: 'Выкупить для города', d: 'Хозяин уйдёт, директора выберешь ты. Рабочие за, бизнес против', cost: s => money(s, 30) + ' млн', no: (s, e) => s.debts.some(d => d.ent === e.id) ? 'Сначала верни долг хозяину' : willing(s, e) ? few(s.budget, money(s, 30), 'млн') : `Хозяин не продаёт. Нужны тёплые отношения (сейчас ${Math.round(e.mood)}, надо 20), рычаг или невыполненное обещание тебе`, go: (s, e) => { s.budget -= money(s, 30); const h = e.health; fresh(s, e); e.health = h; e.city = true; unseat(e); e.mood = 0; bump(s, { w: 4, b: -7 }); } },
    raze: { n: 'Снести', d: 'Останется свободная земля: можно ставить квартал, парк или что-то большое', cost: s => money(s, 6) + ' млн', no: s => few(s.budget, money(s, 6), 'млн'), go: (s, e) => { s.budget -= money(s, 6); raze(s, e); bump(s, { p: 2, v: 1, w: -3 }); } },
    sell: { n: 'Продать в частные руки', d: 'Деньги сразу и новый хозяин, с которым придётся договариваться. Рабочие против', cost: s => '+' + money(s, 14) + ' млн', no: (s, e) => e.health < 35 ? 'Дела плохи, никто не купит' : '', go: (s, e) => { s.budget += money(s, 14); const h = e.health; fresh(s, e); e.health = h; bump(s, { b: 4, w: -5 }); } },
  };
  function fresh(s, e) { // предприятие открывается с новым человеком во главе
    const n = s.heads = (s.heads || 0) + 1; s.deals = (s.deals || []).filter(d => d.ent !== e.id); s.debts = s.debts.filter(d => d.ent !== e.id); s.inbox = (s.inbox || []).filter(a => a.ent !== e.id); Object.assign(e, { who: PEOPLE[(n - 1 + s.seed) % PEOPLE.length], open: true, city: false, dir: null, run: null, tools: 0, side: false, health: 50, mood: 15, tb: 0, mk: 0, hook: 0, kept: 0, blind: 0, honest: Math.min(.95, .3 + rnd(s) * .6 + (perk(s, 'word') ? .2 : 0)) }); delete e.shut; delete e.film; delete e.told; s.rev++;
  }
  function raze(s, e) {
    const b = e.box || [e.x - 1, e.y - 1, 3], C = square(b, b[2]).filter(([x, y]) => [T.PLANT, T.PART, T.MARK].includes(at(s, x, y))); for (const [x, y] of C) { delete s.dead[idx(x, y)]; put(s, x, y, T.MEADOW); }
    if (e.mark) delete s.marks[e.mark]; const I = C.map(([x, y]) => idx(x, y)); s.mine = (s.mine || []).filter(m => !m.cells.some(i => I.includes(i))); delete e.box; e.gone = true;
  }
  const willing = (s, e) => e.mood >= 20 || e.hook > 0 || e.health < 40 || (s.deals || []).some(d => d.ent === e.id); // продаст, если дружит, на крючке, прогорает или должен
  const fates = (s, e) => s.out || e.kind === 'force' || e.gone ? [] : e.open ? e.city ? ['sell'] : ['buy'] : ['owner', 'city', 'raze'];
  function fate(s, id, k) { const e = s.ents[id]; if (!e || !fates(s, e).includes(k) || FATE[k].no(s, e)) return false; FATE[k].go(s, e); calc(s); return true; }

  // ---------- неделя ----------
  function weekTick(s) {
    const c = calc(s);
    s.week++;
    for (const e of s.ents) if (e.open) {
      if (e.kind === 'force') { e.health = clamp(e.health + (32 + Math.min(1.2, c.sv.police.r) * 26 + (law(s, 'patrol') ? 10 : 0) - e.health) * .05, 20, 100); if (law(s, 'patrol')) e.mood = clamp(e.mood + .3, -100, 60); continue; }
      e.mk = clamp(e.mk * .985 + (rnd(s) - .5) * 9, -45, 45);
      const goal = pulse(s, e).goal;
      e.health = clamp(e.health + (goal - e.health) * .05, 0, 100);
      e.size = clamp(e.size * (1 + (e.health - 50) / 50 * .0065), .5, 5);
      if (e.city) e.health = Math.max(20, e.health); else if (e.health < 13) { e.open = false; e.shut = s.week; s.rev++; s.news.push(`${e.n} закрывается. Без работы осталось ${jobs(e)} человек`); }
    }
    for (const e of ruins(s)) { e.shut ??= s.week; const old = s.week - e.shut; if (old > 25 && old % 13 === 0 && s.rival && !s.out) { s.rival.str = Math.min(95, s.rival.str + 2); if (!e.film) { e.film = 1; s.news.push(`Соперник снял ролик у пустых цехов: ${e.n}`); } } }
    const a = attract(s), room = c.housing * 1.06 - s.pop;
    s.grow = clamp(a, -1, 1) * .0105; if (s.grow > 0) s.grow *= clamp(room / 400, 0, 1);
    s.pop = Math.round(clamp(s.pop * (1 + s.grow), 3000, 90000));
    s.river = clamp(s.river + (clamp(c.dirt, 0, 100) - s.river) * .05, 0, 100);
    s.crime = clamp(s.crime + (c.crimeTo - s.crime) * .06, 0, 100);
    s.budget += (c.income - c.spend) / QW * 1; s.pay = clamp(s.pay - .3, -14, 12);
    s.inf = clamp(s.inf + (s.out ? 9 + Math.max(0, 55 - rating(s)) / 2 : (rating(s) - 25) / 1.9 + (law(s, 'quiet') ? 5 : 0) + (perk(s, 'voice') ? 6 : 0)) / QW, 0, 100); s.press = Math.max(0, s.press - .55);
    const g = targets(s); for (const k in g) s.g[k] = clamp(s.g[k] + (g[k] - s.g[k]) * .045, 2, 98);
    for (const p of s.sites) p.w--;
    for (const p of s.sites.filter(p => p.w <= 0)) finish(s, p);
    s.sites = s.sites.filter(p => p.w > 0);
    calc(s);
  }
  function snap(s) { return { pop: s.pop, budget: s.budget, rating: rating(s), river: s.river, unemp: s.c.unemp, crime: s.crime, forest: s.c.forest, g: { ...s.g } }; }

  // ---------- действия руками ----------
  const onRing = (s, x, y) => { const r = Math.max(Math.abs(x - CX), Math.abs(y - CY)); return (s.ring > 0 && r === 11) || (s.ring > 1 && r === 17); };
  const cost = (s, k) => money(s, PROJ[k].cost * (PROJ[k].claim ? 1 + .3 * (s.lands || []).length : 1) * (perk(s, 'order') ? .88 : 1) * (twist(s, 'dear') ? 1.2 : twist(s, 'crisis') ? .82 : 1));
  // Большие стройки занимают квадрат 3 на 3: сколько клеток нужно самое меньшее. Чем больше город, тем больше квартал.
  const AREA = { homes: 6, park: 4, biz: 3, ...Object.fromEntries(MK.map(k => [k, 9])) }, seats = s => Math.round(2400 * scale(s) / 260) * 260;
  function lotOf(s, k, x, y) {
    if (!AREA[k]) { const r = widen(s, x, y, 1, 2); return r ? square(r, 2) : [[x, y]]; } const L = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (inside(a, b) && ours(s, idx(a, b)) && s.zone[idx(a, b)] !== 1 && ([T.MEADOW, T.FOREST, T.FIELD].includes(at(s, a, b)) || ((k === 'homes' || PROJ[k].mark) && at(s, a, b) === T.HOUSE))) L.push([a, b]); }
    return L;
  }
  function bestLot(s, k) { // ближе к центру, поровнее, у дороги и без лишнего сноса
    let b = null, bs = 1e9;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (canPlace(s, k, x, y)) { const L = lotOf(s, k, x, y), v = (PROJ[k].land ? hub(s, x, y) : town(s, x, y)) + (AREA[k] ? (9 - L.length) * 1.3 + L.filter(([a, c]) => at(s, a, c) === T.HOUSE).length * 1.2 + (touches(s, x, y, t => t === T.ROAD, 3) ? 0 : 5) : 0); if (v < bs) { bs = v; b = { x, y }; } }
    return b;
  }
  function drive(s, x, y) { // дорога от нового квартала до ближайшей улицы
    let b = null, bd = 1e9; for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.ROAD) { const d = Math.abs(i % N - x) + Math.abs(Math.floor(i / N) - y); if (d < bd) { bd = d; b = i; } }
    if (b == null || bd <= 2) return; const bx = b % N, by = Math.floor(b / N), lay = (a, c) => { if ([T.MEADOW, T.FOREST, T.FIELD].includes(at(s, a, c))) put(s, a, c, T.ROAD); };
    for (let a = x; a !== bx; a += Math.sign(bx - x)) lay(a, y); for (let c = y; c !== by; c += Math.sign(by - y)) lay(bx, c);
  }
  function canPlace(s, k, x, y) { if (AREA[k]) { const l = PROJ[k].land, L = inside(x, y) && (l ? LAND[idx(x, y)] === l && owned(s, l) && hub(s, x, y) < 13 && (!['port', 'beach'].includes(k) || touches(s, x, y, t => t === T.WATER, 3)) : ours(s, idx(x, y)) && (cdist(x, y) < 24 || hub(s, x, y) < 12)) ? lotOf(s, k, x, y) : []; return (k !== 'air' || cdist(x, y) > 11) && L.length >= AREA[k] && L.some(([a, b]) => a === x && b === y); } if (PROJ[k].serv) return free(s, x, y) && s.zone[idx(x, y)] !== 1; return [T.MEADOW, T.FOREST, T.FIELD].includes(at(s, x, y)) && ours(s, idx(x, y)) && s.zone[idx(x, y)] !== 1 && (k !== 'clean' || touches(s, x, y, t => t === T.WATER, 2)) && (k === 'clean' || cdist(x, y) < 24 || hub(s, x, y) < 12); }
  const bizFull = s => s.c.biz + s.sites.filter(p => p.k === 'biz').length >= Math.floor(s.pop / 5000); // больше контор городу не заполнить
  const markStop = (s, k) => s.from && Gov.sagaNo(s, k) ? Gov.sagaNo(s, k) : has(s, k) ? 'Уже есть' : s.sites.some(p => p.k === k) ? 'Уже строится' : PROJ[k].land && !owned(s, PROJ[k].land) ? `Сначала освой: ${LANDS[PROJ[k].land].n}` : PROJ[k].land && LANDS[PROJ[k].land].two.some(q => has(s, q) || s.sites.some(p => p.k === q)) ? 'Место занято другой стройкой' : PROJ[k].rank > (s.rank || 0) ? `Нужно жителей: ${RANKS[PROJ[k].rank].pop / 1000} 000` : '';
  function build(s, k, x, y) {
    const claim = PROJ[k].claim; if (claim) { if (landStop(s, claim)) return false; x = LANDS[claim].x; y = LANDS[claim].y; }
    if (PROJ[k].mark && markStop(s, k)) return false;
    const c = cost(s, k);
    if (s.budget < c || (k === 'ring' && (s.ring >= 2 || s.sites.some(p => p.k === 'ring'))) || (k === 'biz' && bizFull(s))) return false;
    if (k !== 'ring' && !claim) { if (!canPlace(s, k, x, y)) return false; }
    const cells = k === 'ring' || claim ? undefined : lotOf(s, k, x, y), m = k === 'homes' ? seats(s) : undefined; for (const [a, b] of cells || []) { delete s.dead[idx(a, b)]; put(s, a, b, T.SITE); }
    if (cells && !AREA[k]) [x, y] = cells[0];
    s.budget -= c; s.sites.push({ k, x, y, cells, m, w: claim ? 10 : k === 'expo' ? 39 : PROJ[k].mark ? 26 : k === 'park' ? 4 : PROJ[k].serv && k !== 'hosp' && k !== 'school' ? 6 : 9 });
    return true;
  }
  function serve(s, k, d) { const p = autoLot(s, k, d); return !!p && build(s, k, p.x, p.y); }
  function finish(s, p) {
    const c0 = s.c, was = p.k === 'homes' ? c0.housing : PROJ[p.k].serv ? c0.sv[p.k].have : c0.jam, cells = p.cells || [[p.x, p.y]]; let got = 0;
    if (p.k === 'ring') { s.ring++; const r = s.ring === 1 ? 11 : 17; for (let i = -r; i <= r; i++) for (const [x, y] of [[CX + i, CY - r], [CX + i, CY + r], [CX - r, CY + i], [CX + r, CY + i]]) road(s, x, y); }
    else if (PROJ[p.k].claim) settle(s, PROJ[p.k].claim);
    else if (PROJ[p.k].mark) { for (const [a, b] of cells) put(s, a, b, T.PART); put(s, p.x, p.y, T.MARK, MK.indexOf(p.k)); (s.marks ||= {})[p.k] = idx(p.x, p.y); drive(s, p.x, p.y); bump(s, { w: 4, p: 4, b: 4, v: ['air', 'indu', 'oil', 'mine'].includes(p.k) ? -5 : p.k === 'wild' ? 7 : 2 }); if (OWN[p.k]) s.ents.push({ id: s.ents.length, ...OWN[p.k], kind: 'edge', mark: p.k, x: p.x, y: p.y, box: [p.x - 1, p.y - 1, 3], health: 62, size: 1, mood: 12, mk: 0, tb: 0, clean: false, open: true, honest: .3 + rnd(s) * .6, hook: 0, kept: 0, deals: 0, blind: 0 }); if (p.k === 'expo') s.final = 1; }
    else if (p.k === 'homes' && cells.length > 1) {
      got = block(s, p.x, p.y, cells, Math.round(p.m / 260)); drive(s, p.x, p.y);
    } else { if (AREA[p.k]) cells.forEach(([a, b], i) => put(s, a, b, T.YARD, p.k === 'biz' && i % 2 ? 1 : 0)); else if (cells.length === 4) { for (const [a, b] of cells) put(s, a, b, T.PART); (s.big ||= {})[idx(p.x, p.y)] = 2; } put(s, p.x, p.y, PROJ[p.k].t, p.k === 'homes' ? 4 : 0); if (AREA[p.k]) drive(s, p.x, p.y); }
    if (p.k === 'homes') { bump(s, { w: 4 }); if (cells.length < 2) for (const [i, j] of near4) if (free(s, p.x + i, p.y + j) && s.zone[idx(p.x + i, p.y + j)] !== 1) { put(s, p.x + i, p.y + j, T.FLAT, 2); break; } }
    if (p.k === 'school' || p.k === 'hosp') bump(s, { p: 4, w: 1 }); else if (PROJ[p.k].serv) bump(s, { w: 1, p: 1, v: 1 });
    if (p.k === 'park') bump(s, { w: 1.5, p: 1.5 });
    s.news.push(`${PROJ[p.k].claim ? 'Освоено' : 'Открыто'}: ${PROJ[p.k].n.toLowerCase()}`); const c = calc(s);
    const o = { k: p.k, x: p.x, y: p.y, w: s.week, cells: cells.map(([a, b]) => idx(a, b)), got, was, now: p.k === 'homes' ? c.housing : PROJ[p.k].serv ? c.sv[p.k].have : c.jam, need: p.k === 'homes' ? s.pop * 1.05 : PROJ[p.k].serv ? c.sv[p.k].need : 30 };
    s.opened = o; if (p.k !== 'ring' && !PROJ[p.k].claim) { (s.mine ||= []).push(o); if (s.mine.length > 60) s.mine.shift(); }
  }
  function hurry(s, i) { const p = s.sites[i]; if (!p || s.inf < 10) return false; s.inf -= 10; s.press += 4; p.w = Math.min(p.w, 1); return true; }
  function bump(s, g) { for (const k in g) s.g[k] = clamp(s.g[k] + g[k], 2, 98); }
  function setLaw(s, k) {
    if (s.laws.includes(k)) { s.laws = s.laws.filter(x => x !== k); calc(s); return true; }
    if (s.laws.length >= maxLaws(s) || s.inf < 10 || (s.from && Gov.sagaNo(s, k))) return false;
    s.inf -= 10; s.laws.push(k); calc(s); return true;
  }
  function setTax(s, v) { if (v === s.tax) return false; bump(s, v > s.tax ? { b: -5, w: -3 } : { b: 4, w: 2 }); s.tax = v; calc(s); return true; }
  function zone(s, x, y, z) { // 1 — беречь, 2 — под застройку, 0 — снять
    const c = z === 1 ? 8 : z === 2 ? 4 : 0;
    if (s.inf < c || (z && s.zone[idx(x, y)] === z)) return false; // уже отмечено
    s.inf -= c;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 10 && inside(x + i, y + j)) { if (z) s.zone[idx(x + i, y + j)] = z; else delete s.zone[idx(x + i, y + j)]; }
    if (z === 1) bump(s, { v: 2, b: -1 });
    s.rev++; return true;
  }
  const DEALS = {
    meet: { n: 'Встретиться', d: 'Отношения теплее', can: (s, e) => s.inf >= 5 && e.mood < 100, cost: () => '5 влияния', go: (s, e) => { s.inf -= 5; e.mood = clamp(e.mood + 12, -100, 100); } },
    check: { n: 'Устроить проверку', d: 'Штраф в бюджет, но хозяин запомнит, а бизнес напряжётся', can: s => s.inf >= 12, show: e => e.kind !== 'force', cost: () => '12 влияния', go: (s, e) => { s.inf -= 12; s.press += 12; s.budget += money(s, 5); e.mood = clamp(e.mood - 26, -100, 100); e.health = Math.max(14, e.health - 7); bump(s, { v: e.dirt > 30 ? 3 : 0, b: -3 }); } },
    filter: { n: 'Добиться очистки', d: 'Давишь лично: грязи станет втрое меньше', can: (s, e) => s.inf >= 25 && !e.clean, show: e => e.dirt > 30 && !e.clean, cost: () => '25 влияния', go: (s, e) => { s.inf -= 25; s.press += 8; e.clean = true; e.mood = clamp(e.mood - 20, -100, 100); e.health = Math.max(14, e.health - 10); bump(s, { v: 5 }); } },
    aid: { n: 'Дать субсидию', d: 'Предприятию легче, хозяин благодарен', can: s => s.budget >= money(s, 9), show: e => e.kind !== 'force', cost: s => money(s, 9) + ' млн', go: (s, e) => { s.budget -= money(s, 9); e.health = clamp(e.health + 14, 0, 100); e.mood = clamp(e.mood + 14, -100, 100); bump(s, { p: -2 }); } },
  };
  function deal(s, k, id) { const e = s.ents[id], d = DEALS[k]; if (!e.open || !d.can(s, e)) return false; d.go(s, e); calc(s); return true; }

  return { settle, DIRS, RUN, payOf, mun, unseat, dirNo, seat, steer, munQuarter, pulse, ruins, FATE, fates, fate, cityPay, LANDS, LANDPOP, LAND, LAKE, shore, bed, owned, ours, hub, town, landStop, stretch, RANKS, MARKS, MK, has, perk, twist, maxLaws, markStop, topics, onRing, grand, enlarge, spread, owner, AREA, seats, lotOf, bestLot, bizFull, fx, riverX, N, WEEK, QW, TERM, CX, CY, T, GROUPS, LAWS, PROJ, SERV, DIST, LOCAL, districts, distOf, autoLot, equip, serve, lackText, fmt: f, DEALS, idx, inside, clamp, rnd, pick, hash, noise, isRiver, law, scale, money, left, at, put, create, calc, jobs, rating, targets, blockers, attract, growMap, weekTick, snap, cost, canPlace, build, finish, hurry, bump, setLaw, setTax, zone, deal, free, touches, cdist };
})();

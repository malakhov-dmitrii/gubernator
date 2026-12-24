// Политика: дела, договорённости в обе стороны, кварталы и выборы. Дополняет Gov.
(() => {
  const G = Gov, { T, clamp, rnd, pick, law, money, left, bump, rating } = G;
  const near = s => left(s) <= 4;
  const pct = v => Math.round(v * 100) + '%';

  // ---------- договорённости ----------
  // Что могут пообещать мне. full/half — что происходит, если сделали всё или половину.
  const ASKS = {
    clean: { n: 'поставить очистку', v: 26, can: (s, e) => e.dirt > 30 && !e.clean, full: (s, e) => { e.clean = true; bump(s, { v: 5 }); return 'Очистка работает'; }, half: (s, e) => { e.dirt *= .75; return 'Поставили один фильтр из трёх'; } },
    school: { n: 'построить школу за свой счёт', v: 28, can: (s, e) => e.kind !== 'force' && e.health > 35, full: s => { const p = lotFor(s); if (p) { G.put(s, p.x, p.y, T.SCHOOL); G.enlarge(s, p.x, p.y); } bump(s, { p: 6, w: 2 }); return 'Школа открыта'; }, half: s => { s.budget += money(s, 7); return `Вместо школы перевели в бюджет ${money(s, 7)} млн`; } },
    jobs: { n: 'открыть новый цех', v: 18, can: (s, e) => e.kind !== 'force' && e.health > 30, full: (s, e) => { e.size *= 1.18; bump(s, { w: 4 }); s.rev++; return 'Новый цех набирает людей'; }, half: (s, e) => { e.size *= 1.06; return 'Наняли, но втрое меньше обещанного'; } },
    fund: { n: 'помочь деньгами на кампанию', v: 20, can: (s, e) => e.kind !== 'force' && !law(s, 'open'), full: s => { s.fund += money(s, 10); s.komp++; return `В штаб пришло ${money(s, 10)} млн`; }, half: s => { s.fund += money(s, 4); s.komp++; return `В штаб пришло только ${money(s, 4)} млн`; } },
    raid: { n: 'прижать банды', v: 18, can: (s, e) => e.kind === 'force' && s.crime > 20, full: s => { s.crime = Math.max(5, s.crime - 18); s.shadow = Math.max(0, (s.shadow || 0) - 1); bump(s, { w: 3, b: 4 }); return 'Главарей взяли, на улицах тише'; }, half: s => { s.crime = Math.max(5, s.crime - 6); return 'Взяли мелочь, главари ушли'; } },
    hush: { n: 'потерять папку с бумагами', v: 24, can: (s, e) => e.kind === 'force' && s.komp >= 1, full: s => { s.komp = Math.max(0, s.komp - 4); return 'Папка потерялась. Следов стало меньше'; }, half: s => { s.komp = Math.max(0, s.komp - 1.5); return 'Часть бумаг потерялась, часть нет'; } },
    vote: { n: 'поддержать на выборах', v: 14, can: () => true, full: (s, e) => { s.allies += 3; return `${e.who} зовёт голосовать за тебя`; }, half: s => { s.allies += 1; return 'Сказали пару добрых слов, не больше'; } },
  };
  // Что могу дать я.
  const GIVES = {
    tax: { n: 'льгота на год', v: 22, can: (s, e) => e.kind !== 'force', go: (s, e) => { e.tb = 4; bump(s, { p: -4 }); } },
    land: { n: 'земля под расширение', v: 24, can: (s, e) => e.kind !== 'force' && !law(s, 'forest'), go: (s, e) => { grab(s, e, 14); e.size *= 1.1; bump(s, { v: -6 }); } },
    blind: { n: 'проверок не будет', v: 14, go: (s, e) => { e.blind = 4; s.komp++; } },
    gear: { n: 'люди и машины', v: 22, can: (s, e) => e.kind === 'force' && s.budget >= money(s, 9), go: (s, e) => { s.budget -= money(s, 9); s.cops += 15; e.health = clamp(e.health + 8, 0, 100); } },
    cash: { n: 'субсидия', v: 18, can: (s, e) => e.kind !== 'force' && s.budget >= money(s, 10), go: (s, e) => { s.budget -= money(s, 10); e.health = clamp(e.health + 14, 0, 100); bump(s, { p: -2 }); } },
    owe: { n: '«буду должен»', v: 17, go: (s, e) => owe(s, e.id) },
  };
  const owe = (s, id, size = 1) => s.debts.push({ ent: id, size, due: s.q + 2 + Math.floor(rnd(s) * 3) });
  const promise = (s, id, what) => s.deals.push({ ent: id, what, due: s.q + 2 });
  const lotFor = s => { let b = null, bd = 1e9; for (let i = 0; i < 900; i++) { const x = Math.floor(rnd(s) * G.N), y = Math.floor(rnd(s) * G.N), d = G.cdist(x, y); if (d < bd && G.free(s, x, y) && s.zone[G.idx(x, y)] !== 1 && G.touches(s, x, y, t => t === T.ROAD, 2)) { b = { x, y }; bd = d; } } return b; };
  function grab(s, e, n) { // предприятие занимает землю вокруг: лес и поле исчезают
    const c = []; for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.FOREST || s.t[i] === T.FIELD) c.push([Math.hypot(i % G.N - e.x, Math.floor(i / G.N) - e.y), i]);
    c.filter(([, i]) => G.ours(s, i)).sort((a, b) => a[0] - b[0]).slice(0, n).forEach(([, i]) => { s.t[i] = T.MEADOW; s.lv[i] = 1; delete s.zone[i]; }); s.rev++;
  }
  // Согласится ли хозяин: выгода против просьбы, отношения, прижат ли он.
  const weigh = (s, e, ask, give) => GIVES[give].v - ASKS[ask].v + e.mood * .22 + (e.health < 40 ? 7 : 0) + e.hook * 6 - (near(s) ? -2 : 0) - (s.broke || 0) * 4 - (e.side ? 9 : 0);
  const canAsk = (s, e, k) => e.open && !e.city && ASKS[k].can(s, e) && !s.deals.some(d => d.ent === e.id && d.what === k);
  const canGive = (s, e, k) => (!GIVES[k].can || GIVES[k].can(s, e)) && !(k === 'tax' && e.tb) && !(k === 'blind' && e.blind);
  function propose(s, id, ask, give) {
    const e = s.ents[id];
    if (!e.open || s.inf < 4 || !canAsk(s, e, ask) || !canGive(s, e, give)) return null;
    s.inf -= 4;
    if (weigh(s, e, ask, give) < 0) { e.mood -= 3; return false; }
    GIVES[give].go(s, e); promise(s, id, ask); e.mood = clamp(e.mood + 5, -100, 100); G.calc(s);
    return true;
  }
  // Сколько у меня рычагов против хозяина и у него против меня.
  const myGrip = (s, e) => s.inf / 100 + e.hook * .3 + (e.health < 40 ? .2 : 0) + (rating(s) - 50) / 100;
  const theirGrip = (s, e) => (e.health - 40) / 90 + (e.size - 1) * .15 + (near(s) ? .25 : 0) + s.komp * .05 - (rating(s) - 50) / 80 - e.hook * .25;
  function settle(s, d) {
    const e = s.ents[d.ent], a = ASKS[d.what];
    if (!e.open) { say(s, `${e.n} закрыт, обещание сгорело`); return; }
    const p = clamp(e.honest * .65 + e.mood / 220 + e.health / 400 + Math.min(.18, s.inf / 350), .05, .96), r = rnd(s);
    e.deals++;
    if (r < p) { e.kept++; say(s, `${e.who} держит слово. ${a.full(s, e)}`, 'good'); return; }
    const half = r < p + .3, got = half ? a.half(s, e) : '';
    say(s, half ? `${e.who}: сделано наполовину. ${got}` : `${e.who}: обещание не выполнено (${a.n})`, 'bad');
    add(s, 'broken', d.ent, { what: d.what, half, got });
  }
  const say = (s, t, tone = '') => { s.log.unshift({ q: s.q, term: s.term, t, tone }); if (s.log.length > 40) s.log.pop(); s.news.push(t); };

  // ---------- применение решения ----------
  // e: g группы, bud, fund, inf, press, komp, mood, health, size, tb, owe, ask, hook, go(s,e)
  const boost = (s, v) => (near(s) ? 1.35 : 1) * (s.from && v > 0 && G.belief ? G.belief(s) : 1); // перед выборами всё воспринимают острее
  function apply(s, a, o) {
    const f = o.e, e = a.ent != null ? s.ents[a.ent] : null;
    if (f.g) { const g = {}; for (const k in f.g) g[k] = f.g[k] * boost(s, f.g[k]); bump(s, g); }
    if (f.bud) s.budget += f.bud; if (f.fund) s.fund = Math.max(0, s.fund + f.fund); if (f.inf) s.inf = clamp(s.inf + f.inf, 0, 100);
    if (f.press) s.press = Math.max(0, s.press + f.press); if (f.komp) s.komp = Math.max(0, s.komp + f.komp);
    if (e) { if (f.mood) e.mood = clamp(e.mood + f.mood, -100, 100); if (f.health) e.health = clamp(e.health + f.health, 5, 100); if (f.size) e.size = clamp(e.size * f.size, .4, 5); if (f.tb) e.tb = f.tb; if (f.owe) owe(s, e.id, f.owe); if (f.ask) promise(s, e.id, f.ask); if (f.hook) e.hook = clamp(e.hook + f.hook, 0, 3); }
    if (f.riv) G.riv(s, f.riv); if (f.cap && s.cap) s.cap.trust = clamp(s.cap.trust + f.cap, 0, 100); if (f.camp) s.camp += f.camp; if (f.ds) s.ds[f.ds[0]] = clamp((s.ds[f.ds[0]] || 0) + f.ds[1], -14, 14);
    if (f.sg) G.sway(s, ...f.sg); if (f.go) f.go(s, e);
    if (f.later) s.later.push({ q: s.q + f.later[0], id: f.later[1], ent: f.later[2] ?? a.ent, p: f.later[3] || {} });
    s.rev++;
  }
  const can = (s, o) => (!(o.e.bud < 0) || s.budget >= -o.e.bud) && (!(o.e.fund < 0) || s.fund >= -o.e.fund) && (!(o.e.inf < 0) || s.inf >= -o.e.inf);

  // ---------- дела ----------
  // w — вес сейчас, ent — кого касается, text и opts зависят от положения дел. Последний вариант = молчание.
  const O = (n, e, d) => ({ n, e, d });
  const live = (s, f = () => true) => s.ents.filter(e => e.open && !e.city && e.kind !== 'force' && f(e)).map(e => e.id);
  const cop = s => s.ents.find(e => e.kind === 'force'), forceId = s => [cop(s).id], sv = (s, k) => s.c.sv[k], enough = (s, k) => sv(s, k).have >= sv(s, k).need, now = (s, k) => { const q = sv(s, k), S = G.SERV[k], u = S.u.split(',')[0]; return enough(s, k) ? `Хотя по норме хватает: ${u} ${G.fmt(q.have)}, нужно ${G.fmt(q.need)}.` : `Не хватает: ${u} ${G.fmt(q.have)}, а нужно ${G.fmt(q.need)}.`; };
  const buildNow = (k, d) => s => { s.budget += G.cost(s, k); if (!(d && G.serve(s, k, d)) && !G.serve(s, k)) say(s, `${G.SERV[k].b}: для здания нет места, деньги вернулись в бюджет. Сними заповедник или запрет на лес`, 'bad'); };
  const own = (s, ...L) => live(s, e => L.includes(e.mark)), lands = (s, ...L) => L.some(k => G.owned(s, k));
  const muns = (s, f) => G.mun(s).filter(f).map(e => e.id), thief = e => !e.dir || e.dir === 'own' || e.dir === 'kin';
  const A = {
    // дела городских предприятий
    loot: { n: 'Директор строит себе дом', w: s => muns(s, thief).length ? 1.8 : 0, ent: s => muns(s, thief), text: (s, e) => `${e.n}: зарплата у директора как у всех, а дом в три этажа и с башенкой. Рабочие принесли накладные. ${e.dir === 'own' ? 'Неловко: это твой человек.' : e.dir === 'kin' ? 'Неловко: это родня, которую просили пристроить.' : 'Директор тут временный, спешит.'}`,
      opts: (s, e) => [O('Уволить и отдать бумаги следователям', { inf: -8, bud: money(s, 4), g: { p: 4, w: 3 }, press: 2, go: (s, e) => { if (e.dir === 'own') s.komp += 1; G.unseat(e); } }, e.dir === 'own' ? 'Часть денег вернётся. Но твой человек много знает' : 'Часть денег вернётся, директора надо искать заново'), O('Пусть вернёт половину и работает', { bud: money(s, 3), g: { w: -1, p: -1 } }, 'Скоро возьмётся за старое'), ...(law(s, 'open') ? [] : [O('Половину в твой штаб', { fund: money(s, 5), komp: 2, health: -6 })]), O('Не заметить', { health: -8, g: { w: -3, p: -2 } }, 'Дела на предприятии пойдут хуже')] },
    tools: { n: 'Станкам сорок лет', w: s => muns(s, e => !e.tools).length ? 1 : 0, ent: s => muns(s, e => !e.tools), text: (s, e) => `${e.n}: половина цеха стоит, вторую половину чинят деталями от первой. ${e.who} просит решить, что дальше.`,
      opts: s => [O('Купить новые', { bud: -money(s, 12), size: 1.15, health: 14, g: { w: 3 }, go: (s, e) => { e.tools = 1; } }, 'Рабочих мест станет больше, дела пойдут лучше'), O('Починить старые', { bud: -money(s, 4), health: 5 }, 'Хватит ненадолго'), O('Работайте на том, что есть', { health: -7, g: { w: -3 } })] },
    lure: { n: 'Директора зовут в столицу', w: s => muns(s, e => e.dir === 'pro').length ? 1 : 0, ent: s => muns(s, e => e.dir === 'pro'), text: (s, e) => `${e.n}: там заметили, что дела идут, и ${e.who} получает письмо с хорошей зарплатой и видом на реку.`,
      opts: s => [O('Прибавить зарплату', { bud: -money(s, 6), mood: 15 }, 'Точно останется'), O('Отпустить и напомнить столице, кто вырастил', { cap: 8, go: (s, e) => G.unseat(e) }, 'Доверие столицы вырастет, директора искать заново'), O('Попросить остаться ради города', { inf: -6, go: (s, e) => { if (rnd(s) < .6) say(s, `${e.who} остаётся`, 'good'); else { say(s, `${e.n}: директор всё-таки уезжает`, 'bad'); G.unseat(e); } } }, 'Может и не согласиться'), O('Промолчать', { health: -5, go: (s, e) => G.unseat(e) }, 'Уедет')] },
    // дела новых земель
    settlers: { n: 'Новосёлы просят внимания', w: s => (s.lands || []).length * .8, text: s => `${(s.lands || []).map(k => G.LANDS[k].n).join(', ')}: люди переехали, а врача и автобуса нет. До города ${s.budget < 0 ? 'пешком, потому что бюджет пуст' : 'час по разбитой дороге'}.`,
      opts: s => [O('Пустить автобус и фельдшера', { bud: -money(s, 7), g: { w: 5, v: 4, p: 2 } }), O('Приехать самому и поговорить', { inf: -7, g: { w: 3, v: 2 } }, 'Денег не надо, но обещаниями долго не прокормишь'), O('Сами выбрали, пусть терпят', { g: { w: -5, v: -4 } })] },
    villa: { n: 'Забор до самой воды', w: s => lands(s, 'e', 's') ? 1.3 : 0, ent: s => live(s), text: (s, e) => `${e.who} ставит дом на берегу, и к воде теперь не пройти. По закону берег общий, но сторожа с этим не согласны.`,
      opts: (s, e) => [O('Снести забор', { inf: -10, mood: -22, g: { w: 5, p: 5, v: 3, b: -3 } }), O('Пусть откроет проход, а дом оставит', { inf: -4, mood: -5, g: { w: 2, p: 1 } }, 'Никто не рад, но все ходят'), ...(law(s, 'open') ? [] : [O('Не заметить за взнос в штаб', { fund: money(s, 7), komp: 1.5, mood: 16, g: { w: -4, p: -5 } }, 'Останется след')]), O('Разбирайтесь через суд', { g: { w: -3, p: -2 } })] },
    spill: { n: 'Чёрная плёнка на воде', w: s => own(s, 'oil', 'port').length ? 1.8 : 0, ent: s => own(s, 'oil', 'port'), text: (s, e) => `${e.n}: утечка. Птиц отмывают школьники, а в отчёте написано «незначительное происшествие».`,
      opts: (s, e) => [O('Пусть убирает за свой счёт', { inf: -12, mood: -16, health: -7, g: { v: 5, p: 3 } }), O('Убрать за счёт города', { bud: -money(s, 10), mood: 8, g: { v: 3, p: -1 } }), O('Согласиться с отчётом', { komp: 1, mood: 12, g: { v: -8, p: -4 }, go: s => { s.river = Math.min(100, s.river + 9); } }, 'Грязь останется в воде')] },
    slide: { n: 'Горы пошли вниз', w: s => lands(s, 'w') ? 1.2 : 0, text: s => `Сошёл сель, дорогу к посёлку перекрыло. ${G.has(s, 'mine') ? 'Геологи говорят, что склон подточил рудник.' : G.has(s, 'ski') ? 'Отдыхающие застряли и снимают всё на телефон.' : 'Там люди и три магазина с пустыми полками.'}`,
      opts: s => [O('Бросить туда всю технику', { bud: -money(s, 9), g: { w: 5, b: 2, v: 2 } }), O('Поставить защитную стену', { bud: -money(s, 16), g: { w: 6, b: 5, v: 3 } }, 'Дорого, зато запомнят'), O('Ждать, пока само подсохнет', { g: { w: -6, b: -4 } })] },
    hunt: { n: 'Охота в тайге', w: s => lands(s, 'n') ? 1.2 : 0, ent: s => forceId(s), text: (s, e) => `В тайге подстрелили лося${G.has(s, 'wild') ? ' прямо в заповеднике' : ''}. На фото люди из ведомства, где начальник ${e.who}, и вертолёт.`,
      opts: (s, e) => [O('Наказать всех, кто на фото', { inf: -9, mood: -22, g: { v: 8, p: 4 } }), O('Оштрафовать одного егеря', { mood: 4, g: { v: -4, p: -3 } }, 'Все всё поймут'), O('Спрятать фото, а он запомнит услугу', { komp: 1.5, hook: 1, mood: 14, g: { v: -5 } }, 'Останется след')] },
    season: { n: 'Туристов больше, чем жителей', w: s => G.has(s, 'beach') || G.has(s, 'ski') || G.has(s, 'spa') ? 1.4 : 0, text: s => `Разгар сезона: квартиры сдают приезжим, цены в магазинах выросли, на набережных не протолкнуться. ${s.c.tight > .04 ? 'А своим жить негде.' : 'Торговля в восторге, соседи нет.'}`,
      opts: s => [O('Ввести сбор с приезжих', { bud: money(s, 9), g: { b: -5, w: 3 } }), O('Устроить большой фестиваль', { bud: -money(s, 6), g: { b: 6, w: 4, p: 2 } }), O('Ничего не менять', { g: { b: 2, w: -4 } })] },
    tax: { n: 'Просит льготу', w: () => 2.4, ent: s => live(s, e => !e.tb), text: (s, e) => s.c.unemp > .1 ? `«Мы кормим ${G.jobs(e)} семей. Не поможете, начну сокращать». Безработица ${pct(s.c.unemp)}, и на этом весь расчёт.` : e.health > 62 ? `Дела идут отлично, но ${e.who} всё равно просит льготу: «У соседей дают». Рабочих рук в городе и так мало.` : `«Рынок просел, дайте год передохнуть». Проверить это трудно, а люди там работают.`,
      opts: (s, e) => [O('Дать льготу на год', { tb: 4, mood: 18, health: 9, g: { w: s.c.unemp > .08 ? 6 : 1, p: -5 } }),
        O(ASKS.clean.can(s, e) ? 'Льгота, если поставит очистку' : 'Льгота, если построит школу', { tb: 4, mood: 6, health: 6, inf: -8, g: { p: -2 }, ask: ASKS.clean.can(s, e) ? 'clean' : 'school' }, 'Обещание через полгода. Сдержит ли, зависит от человека'),
        ...(law(s, 'open') ? [] : [O('Льгота за помощь кампании', { tb: 4, mood: 14, health: 8, fund: money(s, 7), komp: 1, g: { p: -5 } })]),
        O('Отказать', { mood: -16, g: { p: 3 }, ...(e.health < 48 ? { later: [1, 'layoff'] } : {}) }, e.health < 48 ? 'Может дойти до увольнений' : 'Предприятие справится и само')] },
    layoff: { n: 'Готовит увольнения', w: s => live(s, e => e.health < 42).length ? 2.5 : 0, ent: s => live(s, e => e.health < 50), text: (s, e) => `${e.n} собирается уволить треть людей. ${s.c.lack > .03 ? 'Зато другим не хватает рук, работу найдут быстро.' : `Идти им некуда: безработица ${pct(s.c.unemp)}.`}`,
      opts: (s, e) => [O('Спасти деньгами', { bud: -money(s, 11), health: 18, mood: 12, g: { w: 7, p: -3 } }), O('Надавить, чтобы никого не трогали', { inf: -14, press: 8, health: -6, mood: -14, g: { w: 7, b: -4 } }, 'Людей сохранят, предприятию станет хуже'),
        O('Пусть увольняет', { size: .72, health: 14, g: { w: s.c.lack > .03 ? -3 : -11, b: 3 } }, s.c.lack > .03 ? 'Рынок труда их подхватит' : 'Город это запомнит')] },
    land: { n: 'Просит землю', w: s => s.ents[3].open ? 1.6 + s.c.tight * 12 : 0, ent: () => [3], text: s => `«Дайте участок у леса, к зиме заселим людей». ${s.c.tight > .06 ? 'Жить в городе правда негде, цены растут.' : s.c.empty > .05 ? 'Хотя в городе хватает пустых домов.' : 'Жильё пока есть, но впритык.'}`,
      opts: (s, e) => [O('Отдать лес под дома', { mood: 16, g: { w: s.c.tight > .05 ? 6 : 1, v: -9 }, go: s => estate(s, 13) }), O('Дать меньше, а взамен школа', { inf: -6, mood: 4, g: { v: -4, w: 2 }, ask: 'school', go: s => estate(s, 6) }), ...(law(s, 'open') ? [] : [O('Отдать лес за взнос в штаб', { mood: 18, fund: money(s, 8), komp: 1, g: { v: -9, w: 2 }, go: s => estate(s, 13) })]), O('Отказать', { mood: -14, g: { v: 4, w: s.c.tight > .06 ? -5 : 0 } })] },
    river: { n: 'Рыба всплыла брюхом', w: s => Math.max(0, s.river - 32) / 9, ent: s => live(s, e => e.dirt > 30), text: (s, e) => `Ниже по реке мор рыбы, поля поливать нельзя. Все называют одно имя: ${e.n}${e.clean ? ', хотя очистка там стоит. Дело, похоже, в разросшемся городе' : ''}. В отчёте написано «естественные причины».`,
      opts: (s, e) => [O('Наказать и заставить чистить', { inf: -16, bud: money(s, 5), mood: -24, health: -8, press: 6, g: { v: 9, b: -4, w: s.c.unemp > .1 ? -5 : 0 }, go: (s, e) => { e.clean = true; } }), O('Заплатить деревням', { bud: -money(s, 8), g: { v: 6 } }, 'Река чище не станет'), O('Согласиться с отчётом', { komp: 1, mood: 10, g: { v: -8 } }, 'Останется след')] },
    school: { n: 'Очереди и три смены', w: s => s.c.cover < 1 ? 1.2 + (1 - s.c.cover) * 6 : 0, text: s => { const k = sv(s, 'school').r < sv(s, 'hosp').r ? 'school' : 'hosp'; return `${k === 'school' ? 'Дети учатся в три смены, родители стоят у мэрии.' : 'К врачу запись на полтора месяца.'} ${now(s, k)}`; },
      opts: s => { const k = sv(s, 'school').r < sv(s, 'hosp').r ? 'school' : 'hosp'; return [O(k === 'school' ? 'Строить школу' : 'Строить больницу', { bud: -G.cost(s, k), g: { p: 5, w: 3 }, go: buildNow(k) }), O('Собрать с бизнеса', { inf: -12, press: 8, bud: money(s, 6), g: { b: -7, p: 3 } }), O('Просить потерпеть', { g: { p: -7, w: -4 } })]; } },
    dark: { n: 'Город сидел без света', w: s => sv(s, 'power').gap * 14, text: s => `Веерные отключения третий день, цеха стоят. ${now(s, 'power')}`, opts: s => [O('Строить подстанцию', { bud: -G.cost(s, 'power'), g: { w: 3, b: 3 }, go: buildNow('power') }), O('Отключить заводы, а не дома', { inf: -8, g: { w: 5, p: 3, b: -9 }, go: s => { for (const e of s.ents) if (e.kind !== 'force') e.health = Math.max(15, e.health - 5); } }), O('Отключать всех по очереди', { g: { w: -6, p: -5, b: -4 } })] },
    cold: { n: 'Холодные батареи', w: s => (s.q + 1) % 4 === 0 ? sv(s, 'heat').gap * 22 : 0, text: s => `В домах плюс двенадцать, лопнула магистраль. ${now(s, 'heat')}`, opts: s => [O('Срочно ставить котельную', { bud: -G.cost(s, 'heat'), g: { w: 5, p: 4 }, go: s => { buildNow('heat')(s); const p = s.sites.find(p => p.k === 'heat'); if (p) p.w = 2; } }), O('Раздать обогреватели', { bud: -money(s, 4), g: { w: 1, p: 1 } }, 'До весны перетерпят, но тепла в городе больше не станет'), O('Валить на прошлого губернатора', { g: s.term > 1 || s.q > 6 ? { w: -11, p: -9 } : { w: -4, p: -3 } }, s.term > 1 || s.q > 6 ? 'Прошлый губернатор уже давно ты' : 'Пока ещё поверят')] },
    fire: { n: 'Сгорел квартал', w: s => .25 + sv(s, 'fire').gap * 12, text: s => `Машины ехали двадцать минут. ${now(s, 'fire')}`, opts: s => [O('Новое жильё и пожарная часть', { bud: -G.cost(s, 'fire') - money(s, 5), g: { w: 7, v: 4 }, go: s => { burn(s, 3); buildNow('fire')(s); } }), O('Расселить погорельцев', { bud: -money(s, 5), g: { w: 4 }, go: s => burn(s, 5) }), O('Соболезнования', { g: { w: -8, v: -4 }, go: s => burn(s, 6) })] },
    gang: { n: 'Рынок платит дань', w: s => Math.max(0, s.crime - 24) / 8, text: s => `Лавочники показали, кому и сколько платят. Преступность ${Math.round(s.crime)} из 100. ${cop(s).mood < -20 ? 'Полиция разводит руками, начальник на тебя зол.' : 'Полиция ждёт твоего слова.'}`,
      opts: s => [O('Дать силовикам команду', { inf: -10, g: { b: 4, w: 2 }, go: s => { const f = cop(s); if (rnd(s) < .45 + f.mood / 160 + f.health / 300) { s.crime = Math.max(5, s.crime - 14); say(s, 'Банду взяли с поличным', 'good'); } else { s.crime += 3; say(s, 'Облава сорвалась: их предупредили', 'bad'); } } }, cop(s).mood < -20 ? 'С таким отношением могут и провалить' : 'Скорее всего, справятся'),
        O('Договориться: тихо на улицах, доля в штаб', { fund: money(s, 8), komp: 2, go: s => { s.crime = Math.max(5, s.crime - 6); s.shadow = Math.min(4, (s.shadow || 0) + 1); }, g: { b: -5 } }, 'Сейчас станет тише, потом хуже'), O('Помочь торговцам охраной', { bud: -money(s, 5), g: { b: 5 }, go: s => { s.crime = Math.max(5, s.crime - 5); } }), O('Это дело полиции', { g: { b: -6, w: -4 }, go: s => { s.crime += 4; } })] },
    gear: { n: 'Силовики просят людей и машины', w: s => (enough(s, 'police') && s.crime <= 32 ? .35 : 1) + sv(s, 'police').gap * 5, ent: forceId, text: s => { const ok = enough(s, 'police'), calm = s.crime <= 32, n = `сотрудников ${G.fmt(sv(s, 'police').have)}, нужно ${G.fmt(sv(s, 'police').need)}`; return ok && calm ? `«Дайте ещё людей, лишними не будут». Просит про запас, по норме и так хватает: ${n}. На улицах спокойно.` : ok ? `«Дайте людей, порядок не удержу». По норме хватает: ${n}. Но преступность высокая: ${G.fmt(s.crime)} из 100, терпимо до 30.` : `«С тем, что есть, порядок не удержу». Людей мало: ${n}. ${calm ? 'Пока на улицах терпимо.' : `Преступность ${G.fmt(s.crime)} из 100, терпимо до 30.`}`; },
      opts: s => [O('Дать всё', { bud: -money(s, 10), mood: 18, go: s => { s.cops += 18; }, g: { p: -3 } }, 'Ещё 18 сотрудников'), O('Дать половину, но пусть прижмут банды', { bud: -money(s, 5), mood: 5, inf: -4, ask: 'raid', go: s => { s.cops += 9; } }, 'Ещё 9 сотрудников'), O('Отказать', { mood: -17, g: { p: 2 } }, 'Обиженная полиция работает спустя рукава')] },
    raid: { n: 'Силовики пришли к хозяину', w: s => s.crime < 45 ? 1.1 : .5, ent: s => live(s), text: (s, e) => `${cop(s).who} хочет посадить человека: ${e.who}, ${e.n}. Говорит, бумаги есть. ${e.mood < -20 ? 'Этот хозяин тебе враг, и соблазн велик.' : 'Без хозяина встанет работа: ' + G.jobs(e) + ' мест.'}`,
      opts: (s, e) => [O('Не мешать следствию', { health: -14, mood: -45, hook: 1, g: { b: -9, p: 4, w: -2 }, go: s => { cop(s).mood = clamp(cop(s).mood + 14, -100, 100); } }), O('Заступиться, а за это попросить помощи', { inf: -12, mood: 26, ask: law(s, 'open') || near(s) ? 'vote' : 'fund', go: s => { cop(s).mood = clamp(cop(s).mood - 16, -100, 100); } }), O('Оставить папку у себя', { komp: 1, hook: 2, mood: -10 }, 'Сильный рычаг, но и след'), O('Пусть решает суд', { health: -8, mood: -8, g: { p: 3, b: -2 } })] },
    beaten: { n: 'Задержанный попал в больницу', w: s => (law(s, 'patrol') ? 1.6 : .4) + (cop(s).blind ? 1 : 0), ent: forceId, text: (s, e) => `Парня задержали ошибочно, в отделе его избили. Город закипает. ${e.who} просит не раздувать. ${s.crime > 35 ? 'Преступность высокая, и ссориться с полицией страшно.' : ''}`,
      opts: (s, e) => [O('Открытое расследование', { mood: -26, inf: -5, g: { p: 8, w: 6 } }), O('Наказать исполнителя, остальных не трогать', { mood: -7, g: { p: 1, w: -1 } }), O('Замять', { mood: 16, komp: 1.5, g: { p: -8, w: -7 }, hook: 1 }, 'Начальник будет знать, что ты знаешь')] },
    poor: { n: 'Семьи без помощи', w: s => sv(s, 'social').gap * 9 + s.c.unemp * 4, text: s => `Мать троих детей пришла на приём с плиткой: газ отключили за долги. Таких много. ${now(s, 'social')}`, opts: s => [O('Открыть центр помощи', { bud: -G.cost(s, 'social'), g: { w: 4, v: 5, p: 3 }, go: buildNow('social') }), O('Списать долги', { bud: -money(s, 6), g: { w: 6, v: 5, p: -1, b: -1 } }), O('Попросить бизнес скинуться', { inf: -7, g: { w: 4, v: 4, b: -5 } }), O('Помощь тем, кто работает', { g: { w: s.c.unemp > .09 ? -8 : -3, v: -6 }, go: s => { s.crime += 3; } }, 'Кому-то придётся воровать')] },
    kids: { n: 'Подростки держат район', w: s => s.crime > 18 ? .9 + s.c.unemp * 4 : .3, text: s => `Драки у гаражей каждый вечер. Учителя просят секции, полиция просит рейды. ${s.c.unemp > .09 ? 'У половины родители без работы.' : 'Родители на работе до ночи.'}`, opts: s => [O('Открыть секции', { bud: -money(s, 6), g: { p: 5, w: 3 }, later: [3, 'champ'], go: s => { s.crime = Math.max(5, s.crime - 4); } }, 'Отдача придёт не сразу'), O('Устроить рейды', { press: 2, g: { p: -4, w: -2 }, go: s => { s.crime = Math.max(5, s.crime - 7); s.wild = 1; }, later: [4, 'back'] }, 'Быстро, но дети запомнят'), O('Сами перебесятся', { g: { w: -3, p: -2 }, go: s => { s.crime += 4; } })] },
    champ: { n: 'Те самые подростки взяли кубок', w: () => 0, text: () => 'Секции, которые ты открыл, выиграли область. Просят остаться и дальше.'.replace('которые ты открыл', 'открытые по твоему решению'), opts: s => [O('Поздравить и продлить', { bud: -money(s, 3), g: { p: 5, w: 5 }, go: s => { s.crime = Math.max(5, s.crime - 7); } }), O('Поздравить и закрыть', { g: { p: -4, w: -2 }, go: s => { s.crime += 3; } })] },
    back: { n: 'Выросли и вернулись', w: () => 0, text: () => 'Подростки из тех рейдов отсидели и собрали свою компанию. Теперь это взрослая банда.', opts: s => [O('Дать работу через предприятия', { inf: -9, g: { w: 3, b: -3 }, go: s => { s.crime = Math.max(5, s.crime - 3); } }), O('Снова сажать', { g: { p: -2 }, go: s => { s.crime += 4; } })] },
    wages: { n: 'Врачи и учителя просят прибавку', w: s => s.pay < 1 && !law(s, 'pay') ? 1.4 + (-s.pay) * .14 : 0, text: s => `Последняя прибавка давно съедена ценами. ${s.budget > money(s, 40) ? 'Они знают, что в бюджете есть деньги.' : 'Денег в обрез.'}${near(s) ? ' И они же считают голоса на участках.' : ''}`,
      opts: s => [O('Поднять как просят', { bud: -money(s, 8), g: { p: 9 }, go: s => { s.pay = 9; } }, 'Дальше бюджет платит больше каждый квартал'), O('Половину сейчас, половину пообещать', { bud: -money(s, 3), g: { p: 3 }, go: s => { s.pay = Math.max(s.pay, 2); }, later: [3, 'wageDue'] }, 'Обещание придётся вспомнить'), O('Отказать', { g: { p: s.budget > money(s, 40) ? -10 : -6 } })] },
    wageDue: { n: 'Прибавка была обещана', w: () => 0, text: s => `Прошло время, бюджетники ждут вторую половину. ${s.budget < 0 ? 'Но казна пуста.' : ''}`, opts: s => [O('Выполнить обещание', { bud: -money(s, 6), g: { p: 7 }, go: s => { s.pay = 8; } }), O('Дать разовую премию', { bud: -money(s, 2), g: { p: -2 } }), O('Сделать вид, что обещания не было', { g: near(s) || s.g.p < 50 ? { p: -13 } : { p: -4 } }, near(s) || s.g.p < 50 ? 'Они злы и готовы шуметь' : 'Сейчас они спокойны, может и пронести')] },
    jam: { n: 'Город встал в пробке', w: s => Math.max(0, s.c.jam - 28) / 14, text: () => 'Скорая ехала сорок минут. Видео смотрит вся область.', opts: s => [O('Срочно чинить развязки', { bud: -money(s, 9), g: { w: 4, b: 3 }, go: s => { s.ring += .3; } }), O('Велеть бизнесу сдвинуть смены', { inf: -9, press: 5, g: { w: 3, b: -5 }, go: s => { s.ring += .1; } }), O('Обещать разобраться', { g: { w: -6, b: -3 } })] },
    strike: { n: 'Рабочие вышли на площадь', w: s => Math.max(0, 43 - s.g.w) / 4, text: s => `Требуют ${s.c.unemp > .1 ? 'работы' : s.c.tight > .06 ? 'жилья' : 'зарплат и чистого воздуха'}. ${near(s) ? `${s.rival.n} уже там, раздаёт чай.` : 'Пока мирно.'}`,
      opts: s => [O('Выйти к людям', { inf: -8, g: { w: rating(s) > 42 ? 10 : 3 } }, rating(s) > 42 ? 'Тебя пока готовы слушать' : 'Тебя могут освистать'), O('Раздать выплаты', { bud: -money(s, 9), g: { w: 10, p: -4 } }), O('Разогнать', { press: 18, komp: 1, inf: 4, g: { w: -7, p: -7, b: -2 } }), O('Переждать', { g: { w: -6 } })] },
    invest: { n: 'Приехал инвестор', w: s => s.ents.filter(e => e.kind === 'plant').length < 3 ? 1.6 + s.c.unemp * 16 : 0, text: s => `Хочет завод на 700 мест. ${s.c.lack > .03 ? 'Но рук и так не хватает: он переманит людей у твоих.' : s.c.unemp > .1 ? 'Для города это спасение.' : 'Место просит на полях.'}`,
      opts: s => [O('Пустить на поля', { g: { w: s.c.unemp > .08 ? 8 : 2, v: -7, b: s.c.lack > .03 ? -6 : 3 }, go: s => plantNew(s, true) }), O('Пустить, но с очисткой', { inf: -10, g: { w: s.c.unemp > .08 ? 7 : 2, v: -2, b: s.c.lack > .03 ? -5 : 2 }, go: s => plantNew(s, false) }), O('Отказать', { g: { w: s.c.unemp > .1 ? -6 : 0, v: 2, b: s.c.lack > .03 ? 3 : -2 } })] },
    yard: { n: 'Пустырь у школы', w: () => 0, text: () => 'Рядом со школой пустует участок. Учителя просят сквер, торговцы хотят поставить магазины.', opts: s => [O('Разбить сквер', { bud: -money(s, 3), g: { p: 5, w: 3 } }), O('Отдать под магазины', { bud: money(s, 4), g: { b: 6, p: -4 } }), O('Оставить как есть', { g: { p: -2, b: -2 } })] },
    fest: { n: 'День города', w: s => s.budget > money(s, 22) ? 1 : .3, text: s => `Оргкомитет просит салют и певца. ${s.g.w < 45 || s.g.p < 45 ? 'Люди злые, праздник могут не понять.' : 'Настроение хорошее, люди ждут.'}`, opts: s => { const bad = s.g.w < 45 || s.g.p < 45; return [O('Гулять с размахом', { bud: -money(s, 7), g: bad ? { w: -3, p: -4 } : { w: 6, v: 3, p: 2 }, go: s => { s.salute = s.week + 2; } }), O('Деньги отдать школам', { bud: -money(s, 5), g: { p: 6 } }), O('Пусть платит бизнес, потом сочтёмся', { inf: -3, owe: 1, g: { w: 4, b: -1 } }, 'За тобой останется долг'), O('Отметить скромно', { g: bad ? { p: 1 } : { w: -2 } })]; }, ent: s => live(s) },
    flood: { n: 'Паводок', w: s => s.q % 4 === 0 ? 1.2 + s.c.lost * 5 : 0, text: s => s.c.lost > .22 ? 'Вода пришла там, где раньше стоял лес. Деревни подтоплены сильно.' : 'Река вышла из берегов, но лес удержал большую часть воды.', opts: s => { const k = s.c.lost > .22 ? 2 : 1; return [O('Помочь всем', { bud: -money(s, 6 * k), g: { v: 7 * k, w: 1 } }), O('Послать технику предприятий', { inf: -7 * k, press: 4, g: { v: 5 * k, b: -3 } }), O('Сослаться на страховки', { g: { v: -7 * k } })]; } },
    center: { n: 'Столица просит цифры', w: s => s.cap.task ? 0 : .8, text: s => `Нужен отчёт о жизни города. Правда такая: безработица ${pct(s.c.unemp)}, река ${s.river > 45 ? 'грязная' : 'терпимая'}. ${s.c.unemp < .07 && s.river < 40 ? 'Хвастаться есть чем.' : 'За красивый отчёт дадут денег.'}`, opts: s => { const ok = s.c.unemp < .07 && s.river < 40; return [O('Приукрасить', { bud: money(s, 11), komp: 1, inf: 4, go: s => { s.cap.fake++; } }, 'Останется след'), O('Показать как есть', ok ? { bud: money(s, 8), inf: 8 } : { inf: -4, g: { p: 3, v: 3 } })]; } },
    tender: { n: 'Большой подряд', w: s => law(s, 'open') ? 0 : 1.3, ent: s => live(s, e => e.mood > -30), text: (s, e) => `Ремонт центра. ${e.who} намекает, что умеет быть благодарным. Есть и фирма дешевле.`, opts: (s, e) => [O('Отдать своему', { bud: -money(s, 6), fund: money(s, 5), komp: 1, mood: 14, g: { b: -5, w: 2 } }), O('Отдать своему, но пусть поддержит на выборах', { bud: -money(s, 6), mood: 12, inf: -3, ask: 'vote', g: { b: -4, w: 2 } }), O('Честный конкурс', { bud: -money(s, 3), mood: -6, g: { b: 6, w: 2, p: 1 } }), O('Отложить ремонт', { mood: -3, g: { w: -2 } })] },
    sponsor: { n: 'Предлагает деньги на выборы', w: s => near(s) && !law(s, 'open') ? 3 : .5, ent: s => live(s, e => e.health > 45 && e.mood > -45), text: (s, e) => `«Кампания дело дорогое. Я помогу, а вы не забудьте». В штабе сейчас ${Math.round(s.fund)} млн. Условий ${e.who} не называет.`, opts: s => [O('Взять всё', { fund: money(s, 13), owe: 2, komp: 1 }, 'Большой долг, напомнят не вовремя'), O('Взять немного', { fund: money(s, 5), owe: 1 }, 'Долг поменьше'), O('Поблагодарить и отказаться', { mood: -4, g: { p: 1 } })] },
    press: { n: 'Журналист что-то нашёл', w: s => s.komp * .55, text: s => `У редакции документы о твоих договорённостях. ${s.komp > 4 ? 'Материала хватит на сериал.' : 'Пока одна история.'}${law(s, 'quiet') ? ' Но закон о митингах их пугает.' : ''}`, opts: s => { const k = law(s, 'quiet') ? .6 : 1; return [O('Признать и извиниться', { komp: -3, g: { w: -4 * k, p: -5 * k, v: -3 * k } }, 'Больно, зато дальше чисто'), O('Купить молчание', { fund: -money(s, 6), komp: -1 }), O('Надавить на редакцию', { inf: -15, press: 14, komp: -1, g: { p: -5 } }), O('Не отвечать', { g: { w: -3 * k - s.komp, p: -4 * k - s.komp, v: -3 * k - s.komp } })]; } },
    dacha: { n: 'Деревни против стройки', w: s => s.c.lost * 7, text: () => 'Город подошёл к околице, леса рядом почти не осталось. Просят остановиться.', opts: s => [O('Посадить лес', { bud: -money(s, 6), g: { v: 7 }, go: plantTrees }), O('Пообещать, что дальше не пойдём', { g: { v: 4 }, later: [3, 'woods'] }, 'Через год спросят'), O('Город важнее', { g: { v: -7, b: 3 } })] },
    woods: { n: 'Обещание не трогать лес', w: () => 0, text: s => law(s, 'forest') ? 'Деревни приехали сказать спасибо: закон работает.' : 'Рубка не остановилась. Деревни приехали спросить, чего стоит твоё слово.', opts: s => law(s, 'forest') ? [O('Принять благодарность', { g: { v: 8 }, inf: 5 })] : [O('Посадить новый', { bud: -money(s, 7), g: { v: 4 }, go: plantTrees }), O('Развести руками', { g: { v: s.g.v < 48 || near(s) ? -12 : -4 } }, s.g.v < 48 ? 'Они и так злы' : 'Сейчас могут и простить')] },
    // мои долги: спрашивают с меня
    debt: { n: 'Пришло время платить', w: () => 0, text: (s, e, a) => `«Вы помните, кто вам помогал?» ${demand(s, e).t} ${theirGrip(s, e) > .35 ? `Рычаги против тебя есть${near(s) ? ', и выборы рядом' : ''}.` : 'Но давить на тебя сейчас особо нечем.'}`,
      opts: (s, e, a) => { const d = demand(s, e), sz = a.p.size || 1; return [O(d.n, d.e, d.d), O('Сделать половину', { mood: -8, ...(theirGrip(s, e) > .35 ? { owe: 1 } : {}), g: { b: 1 }, health: 4 }, theirGrip(s, e) > .35 ? 'Примут, но остаток запомнят' : 'Скорее всего, этого хватит'), O('Откупиться из штаба', { fund: -money(s, 7 * sz), mood: 4 }), O('Отказать', { mood: -38, go: (s, e) => revenge(s, e, sz) }, theirGrip(s, e) > .35 ? 'Жди мести' : 'Может ничего не случиться')]; } },
    // их обещания: спрашиваю я
    broken: { n: 'Слово не сдержано', w: () => 0, text: (s, e, a) => `Срок вышел. Тебе обещали ${ASKS[a.p.what].n}. ${a.p.half ? `Сделано наполовину${a.p.got ? `: ${a.p.got[0].toLowerCase() + a.p.got.slice(1)}` : ''}. Это останется у тебя. Остального не будет, если не добиться.` : 'Не сделано ничего.'}`,
      opts: (s, e, a) => [O('Надавить как следует', { inf: -14, press: 7, go: (s, e) => { if (rnd(s) < clamp(myGrip(s, e) + .1, .05, .95)) { e.mood -= 14; say(s, `Нажим сработал. ${ASKS[a.p.what].full(s, e)}`, 'good'); } else { e.mood -= 20; s.broke = Math.min(3, (s.broke || 0) + 1); say(s, `${e.who} только пожимает плечами. Все видели, что нажим не сработал`, 'bad'); } } }, `Шанс ${Math.round(clamp(myGrip(s, e) + .1, .05, .95) * 100)}%: сделают сразу и целиком. Не выйдет, и другие хозяева станут несговорчивее`),
        O('Дать время, но под запись', { mood: 5, hook: 1, go: (s, e) => { s.deals.push({ ent: e.id, what: a.p.what, due: s.q + 2 }); } }, 'Через полгода проверим снова: сделают, схалтурят или опять ничего. А у тебя появится рычаг'),
        O('Рассказать всем', { mood: -26, g: { w: 3, p: 3, b: -3 } }, 'На обещании крест, зато люди увидят, кто виноват'), O('Проглотить', { mood: 6, go: s => { s.broke = Math.min(3, (s.broke || 0) + 1); } }, 'На обещании крест. Другие решат, что с тобой так можно')] },
    vote: { n: 'Последний квартал перед выборами', w: () => 0, text: s => `Рейтинг ${Math.round(rating(s))} из 100. ${G.foe(s) ? `Против тебя ${s.rival.n}, сила ${Math.round(s.rival.str)} из 100.` : 'Сильного соперника нет.'} В штабе ${Math.round(s.fund)} млн, союзников ${s.allies}. ${s.rivals ? `Хозяев, которые платят сопернику: ${s.rivals}.` : 'Хозяева сопернику не платят.'} В ночь подсчёта пригодится влияние, от 10 до 40.`,
      opts: s => [O('Потратить весь штаб на кампанию', { go: s => { s.camp += Math.min(14, Math.sqrt(s.fund / G.scale(s)) * 2.6); s.fund = 0; } }), O('Раздать выплаты из бюджета', { bud: -money(s, 15), komp: 1, go: s => { s.camp += 5; }, g: { w: 3, v: 3, p: 2 } }), O('Копать под соперника', { inf: -22, press: 10, komp: 1, go: s => { const ok = rnd(s) < .65; s.camp += ok ? 3 : -4; G.riv(s, ok ? -12 : 5); } }, 'Может ударить по тебе же'), O('Просто работать', { go: s => { s.camp += s.komp < 2 ? 3 : 0; } }, s.komp < 2 ? 'Репутация чистая, это заметят' : 'Репутация так себе')] },
  };
  function burn(s, n) { // пожар выжигает соседние дома
    const H = []; for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.HOUSE) H.push(i); if (!H.length) return;
    const b = pick(s, H), X = b % G.N, Y = Math.floor(b / G.N); s.fire = { x: X, y: Y, till: s.week + 2 }; H.sort((a, c) => Math.hypot(a % G.N - X, Math.floor(a / G.N) - Y) - Math.hypot(c % G.N - X, Math.floor(c / G.N) - Y)).slice(0, n).forEach(i => { s.t[i] = T.MEADOW; s.lv[i] = 1; delete s.dead[i]; }); s.rev++;
  }
  function demand(s, e) { // просьба по долгу зависит от хозяина и момента
    if (e.kind === 'force') return { t: 'Просит не вмешиваться в одно дело.', n: 'Не вмешиваться', d: 'Кого-то посадят ни за что', e: { mood: 14, komp: 1, g: { p: -6, b: -4 } } };
    if (e.kind === 'wood' && law(s, 'forest')) return { t: 'Просит отменить закон о лесе.', n: 'Отменить закон', d: 'Лес снова начнут рубить', e: { mood: 14, g: { v: -9 }, go: s => { s.laws = s.laws.filter(l => l !== 'forest'); } } };
    if (e.dirt > 30 && law(s, 'eco')) return { t: 'Просит отменить экоконтроль.', n: 'Отменить закон', d: 'Река снова помутнеет', e: { mood: 14, g: { v: -7, p: -3 }, go: s => { s.laws = s.laws.filter(l => l !== 'eco'); } } };
    if (e.kind === 'build') return { t: 'Хочет лес у города под застройку.', n: 'Отдать лес', d: 'Там вырастет квартал', e: { mood: 14, g: { v: -9, w: 2 }, go: s => estate(s, 14) } };
    if (e.dirt > 30 && e.clean) return { t: 'Очистка дорогая, хочет её выключить.', n: 'Закрыть глаза', d: 'Грязь пойдёт в реку', e: { mood: 14, health: 10, komp: 1, g: { v: -5 }, go: (s, e) => { e.clean = false; } } };
    if (e.kind === 'agro') return { t: 'Требует выкупить урожай по своей цене.', n: 'Выкупить урожай', e: { mood: 14, health: 12, bud: -money(s, 11), g: { v: 3, p: -4 } } };
    return { t: 'Требует госзаказ без конкурса.', n: 'Дать заказ', d: 'Останется след', e: { mood: 14, health: 14, bud: -money(s, 10), komp: 1, g: { b: -5, p: -3 } } };
  }
  function revenge(s, e, sz) {
    if (theirGrip(s, e) + rnd(s) * .3 < .45) { say(s, `${e.who} злится, но сделать ничего не может`, 'good'); return; }
    s.komp += sz; bump(s, { w: -4, b: -4 });
    if (e.kind === 'force') { s.crime = clamp(s.crime + 10, 0, 100); say(s, `${e.who} мстит: патрули исчезли с улиц, а в газету ушли бумаги`, 'bad'); return; }
    e.size *= .9;
    say(s, `${e.who} мстит: часть цехов встала, а в газету ушли бумаги`, 'bad');
  }
  function estate(s, n) { // застройщик сводит кусок ближайшего леса под жильё
    let b = -1, bd = 1e9; for (let i = 0; i < s.t.length; i++) if (s.t[i] === T.FOREST && G.ours(s, i)) { const d = G.cdist(i % G.N, Math.floor(i / G.N)); if (d < bd) { bd = d; b = i; } }
    if (b < 0) return;
    const X = b % G.N, Y = Math.floor(b / G.N), c = [];
    for (let x = X - 4; x <= X + 4; x++) for (let y = Y - 4; y <= Y + 4; y++) if ([T.FOREST, T.MEADOW].includes(G.at(s, x, y))) c.push([Math.hypot(x - X, y - Y), x, y]);
    c.sort((a, b) => a[0] - b[0]).slice(0, n * 1.6).forEach(([, x, y]) => { delete s.zone[G.idx(x, y)]; if ((x - G.CX) % 4 === 0 || (y - G.CY) % 4 === 0) G.put(s, x, y, T.ROAD); else G.put(s, x, y, rnd(s) < .35 ? T.FLAT : T.HOUSE, 1); });
  }
  function plantTrees(s) { let n = 45; for (let i = 0; i < 4000 && n; i++) { const x = Math.floor(rnd(s) * G.N), y = Math.floor(rnd(s) * G.N); if (G.at(s, x, y) === T.MEADOW && !G.LAND[G.idx(x, y)] && G.cdist(x, y) > 9) { G.put(s, x, y, T.FOREST); n--; } } }
  const NEW = [['Завод «Прогресс»', 'Олег Токарев'], ['Фабрика «Заря»', 'Нина Ткач'], ['Склады «Вектор»', 'Марат Ящиков']];
  function plantNew(s, dirty) {
    let b = null, bs = -1e9;
    for (let i = 0; i < 1500; i++) { const x = 4 + Math.floor(rnd(s) * (G.N - 9)), y = 4 + Math.floor(rnd(s) * (G.N - 9)); let ok = true, f = 0; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const t = G.at(s, x + a, y + c); if (![T.MEADOW, T.FIELD, T.FOREST].includes(t) || !G.ours(s, G.idx(x + a, y + c))) ok = false; if (t === T.FIELD) f++; } const v = f - Math.abs(G.cdist(x, y) - 14); if (ok && v > bs) { bs = v; b = { x, y }; } }
    if (!b) return;
    const [n, who] = NEW[s.ents.filter(e => e.kind === 'plant').length], id = s.ents.length;
    s.ents.push({ id, n, who, kind: 'plant', jobs: 700, dirt: dirty ? 38 : 8, health: 62, what: 'товар', size: 1, mood: 10, mk: 0, tb: 0, clean: false, open: true, honest: .3 + rnd(s) * .6, hook: 0, kept: 0, deals: 0, blind: 0, ...b });
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) G.put(s, b.x + a, b.y + c, T.PLANT, id); G.spread(s, s.ents[id]);
  }

  const prCost = s => money(s, 6);
  function pr(s) { // хвалебная пресса за свой счёт: раз в квартал, слабее, если город в беде
    if (s.fund < prCost(s) || s.prQ === s.q + s.term * 100) return false;
    s.fund -= prCost(s); s.prQ = s.q + s.term * 100; const k = G.blockers(s).some(b => b.v > .5) ? 3 : 5;
    bump(s, { w: k, p: k * .7, v: k, b: k * .5 }); return true;
  }

  // ---------- очередь дел ----------
  function add(s, id, ent, p = {}) { s.inbox.push({ uid: s.uid = (s.uid || 0) + 1, id, ent, p, ttl: ['vote', 'outVote', 'debate'].includes(id) ? 9 : 5 }); (s.asked ||= {})[id] = s.t0 + s.q; if (came(s).q !== s.t0 + s.q) s.came = { q: s.t0 + s.q, n: 0 }; s.came.n++; if (!G.clerk(s, s.inbox[s.inbox.length - 1])) s.fresh = true; }
  // Чтобы дел не становилось слишком много: не больше двух случайных за квартал, вместе с обязательными.
  const came = s => s.came && s.came.q === s.t0 + s.q ? s.came : { q: -1, n: 0 };
  const SITE = { river: ['clean'], school: ['school', 'hosp'], dark: ['power'], cold: ['heat'], fire: ['fire'], poor: ['social'], jam: ['ring'], gear: ['police'], gang: ['police'] };
  const calm = (s, k) => (s.asked && s.t0 + s.q - s.asked[k] < 5 ? .2 : 1) * (SITE[k] && s.sites.some(p => SITE[k].includes(p.k)) ? .15 : 1); // недавно решали или уже строится
  function draw(s) {
    const L = Object.keys(A).filter(k => !!A[k].out === !!s.out && !(s.guide && G.early(s, k)) && !s.recent.includes(k) && !s.inbox.some(a => a.id === k)).map(k => [k, A[k].w(s) * calm(s, k), A[k].ent ? A[k].ent(s) : null]).filter(([, w, e]) => w > 0 && (!e || e.length));
    let r = rnd(s) * L.reduce((a, l) => a + l[1], 0);
    for (const [k, w, e] of L) if ((r -= w) <= 0) { s.recent.push(k); if (s.recent.length > 3) s.recent.shift(); add(s, k, e ? pick(s, e) : undefined); return; }
  }
  const view = (s, a) => { const d = A[a.id], e = a.ent != null ? s.ents[a.ent] : null, m = s.mem[a.id + (a.ent ?? '')]; return { n: d.n, e, text: d.text(s, e, a), opts: d.opts(s, e, a), was: m }; };
  // Что ответ сделает с рекой, преступностью и предприятием: считаем на копии. Если исход решает случай, молчим, чтобы не выдать его.
  function foresee(s, a, i) {
    const o = view(s, a).opts[i], b = JSON.parse(JSON.stringify(s)); b.inbox = b.inbox.filter(x => x.uid !== a.uid); const e = a.ent != null ? b.ents[a.ent] : null, was = JSON.stringify(b.rng); const o2 = view(b, a).opts[i]; if (!o || !o2) return {};
    apply(b, a, o2); if (JSON.stringify(b.rng) !== was) return {}; const r = { river: b.river - s.river, crime: b.crime - s.crime }; if (e) r.health = e.health - s.ents[a.ent].health; return r;
  }
  function decide(s, uid, i, silent) {
    const a = s.inbox.find(a => a.uid === uid); if (!a) return false; a.mute = !!silent;
    const o = view(s, a).opts[i]; if (!o || (!silent && !can(s, o))) return false;
    s.inbox = s.inbox.filter(x => x !== a); s.mem[a.id + (a.ent ?? '')] = { a: s.t0 + s.q, n: o.n };
    const e = a.ent != null ? s.ents[a.ent] : null;
    s.log.unshift({ q: s.q, term: s.term, t: `${A[a.id].n}${e ? ` (${e.who})` : ''}: ${silent ? 'осталось без ответа' : o.n.toLowerCase()}`, tone: '' });
    apply(s, a, o); if (silent) s.out ? s.camp -= 1 : bump(s, { w: -2, p: -2, v: -2, b: -2 });
    G.calc(s); return true;
  }

  // ---------- время ----------
  function step(s, dt) {
    if (s.phase !== 'play') return;
    const b = s.acc; s.acc += dt;
    if (Math.floor(b / 2.5) !== Math.floor(s.acc / 2.5)) G.growMap(s);
    if (s.acc < G.WEEK) return;
    s.acc -= G.WEEK; G.weekTick(s);
    for (const a of s.inbox) a.ttl--;
    for (const a of s.inbox.filter(a => a.ttl <= 0)) decide(s, a.uid, view(s, a).opts.length - 1, true);
    const w = s.week % G.QW;
    if (w === 1) { // начало квартала: созревшие обещания и долги
      for (const d of s.deals.filter(d => d.due <= s.q)) settle(s, d); s.deals = s.deals.filter(d => d.due > s.q);
      const l = s.later.filter(l => l.q <= s.q); s.later = s.later.filter(l => l.q > s.q); for (const x of l) if (!!A[x.id].out === !!s.out) if (x.ent == null || s.ents[x.ent].open) add(s, x.id, x.ent, x.p);
      G.dawn(s);
      const d = !s.out && (came(s).n < 2 || left(s) < 2) && s.debts.find(d => d.due <= s.q || (left(s) <= 2 && d.size > 1)); if (d) { s.debts = s.debts.filter(x => x !== d); if (s.ents[d.ent].open) add(s, 'debt', d.ent, { size: d.size }); }
      if (left(s) === 1) add(s, s.out ? 'outVote' : 'vote');
    }
    if ((w === 3 || w === 8) && (!s.guide || G.know(s, 'inf'))) { if (s.inbox.length < 3 && came(s).n < 2) (G.folkCall && (!s.guide || G.know(s, 'folk')) && G.folkCall(s)) || draw(s); }
    G.weekly(s);
    if (w === 0) endQuarter(s);
  }
  function endQuarter(s) {
    G.munQuarter(s);
    for (const e of s.ents) { if (e.tb) e.tb--; if (e.blind) e.blind--; e.mood *= .94; }
    s.broke = Math.max(0, (s.broke || 0) - .5);
    const now = G.snap(s), p = s.prev; s.report = { q: s.q, term: s.term, now, prev: p, news: s.news.splice(0).slice(-6), top: G.blockers(s)[0] || null };
    s.hist.push({ q: s.t0 + s.q, pop: s.pop, r: Math.round(rating(s)) }); G.dusk(s); s.prev = now; s.q++;
    if (s.q >= G.TERM) return election(s);
    s.phase = 'paper';
  }
  function election(s) {
    const parts = G.ballot(s), v = clamp(50 + parts.reduce((a, p) => a + p[1], 0), 12, 88);
    s.vote = { v: v < 50 ? Math.min(49.9, Math.round(v * 10) / 10) : Math.round(v * 10) / 10, parts: parts.map(([n, x]) => [n, Math.round(x * 10) / 10]) }; s.phase = v >= 50 ? 'won' : 'lost'; s.best = Math.max(s.best || 0, s.pop);
  }
  function next(s) { if (s.phase === 'won') G.triumph(s); else if (s.phase === 'lost') G.oppose(s); s.phase = 'play'; }
  function portrait(s) { // кем ты остался
    const good = s.pop / s.start.pop > 1.7 && s.river < 45 && s.c.unemp < .1, dirty = s.komp + s.debts.length;
    return good ? (dirty > 5 ? 'Город вырос, но все знают, какой ценой' : 'Хозяин, которого будут вспоминать добром') : dirty > 6 ? 'Человек, который никому не отказывал' : s.press > 30 ? 'Тяжёлая рука' : 'Обычный начальник: что-то построил, что-то обещал';
  }
  function create(seed, way) {
    const s = G.create(seed, way); Object.assign(s, { deals: [], allies: 0, camp: 0, hist: [{ q: -1, pop: s.pop, r: Math.round(rating(s)) }], uid: 0 });
    for (const e of s.ents) Object.assign(e, { honest: .25 + rnd(s) * .7, hook: 0, kept: 0, deals: 0, blind: 0 });
    return s;
  }
  const oldDeal = G.deal;
  Object.assign(G, { O, grab, call: draw, add, say, live, cop, sv, owe, promise, buildNow, plantTrees, ASKS, GIVES, AFFAIRS: A, new: create, step, next, view, can, foresee, decide, propose, weigh, canAsk, canGive, myGrip, theirGrip, portrait, near, boost, pr, prCost,
    deal: (s, k, id) => k === 'check' && s.ents[id].blind ? (oldDeal(s, k, id) && (s.ents[id].mood = clamp(s.ents[id].mood - 25, -100, 100), s.ents[id].blind = 0, say(s, `Слово нарушено: ${s.ents[id].who} ждёт объяснений за проверку`, 'bad'), true)) : oldDeal(s, k, id) });
})();

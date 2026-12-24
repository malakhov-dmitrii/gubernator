// Люди вокруг власти: соперник, столица, районы и жизнь в оппозиции. Дополняет Gov после politics.js.
(() => {
  const G = Gov, { clamp, rnd, pick, law, money, left, bump, rating, O, add, say, live, sv, fmt, near } = G, A = G.AFFAIRS;
  const abs = s => s.t0 + s.q;

  // ---------- соперник ----------
  // sore — насколько больна его тема (0..1), fact — цифра, которой он бьёт, fix — что он требует.
  const worst = s => sv(s, 'school').r < sv(s, 'hosp').r ? 'school' : 'hosp';
  const CAST = {
    med: { n: 'Вера Громова', who: 'бывший главврач', col: '#1d8a8a', love: 'школы, больницы и помощь людям', care: ['school', 'hosp', 'social'], good: 'p', bad: 'b', laws: ['pay', 'aid'], tax: 1,
      sore: s => clamp((1 - s.c.cover) * 2.2 + Math.max(0, -s.pay) * .035 + sv(s, 'social').gap, 0, 1), fact: s => { const k = worst(s); return `${G.SERV[k].n}: ${fmt(sv(s, k).have)} ${G.SERV[k].u} при нужных ${fmt(sv(s, k).need)}`; },
      fix: s => { const k = worst(s); return O(`Построить: ${G.SERV[k].b.toLowerCase()}`, { bud: -G.cost(s, k), riv: -13, g: { p: 4 }, go: G.buildNow(k) }); } },
    biz: { n: 'Кирилл Баринов', who: 'хозяин торговой сети', col: '#b06a10', love: 'низкие налоги, дороги и порядок', care: ['power', 'police'], good: 'b', bad: 'p', laws: ['holiday', 'dense'], tax: -1,
      sore: s => clamp(Math.max(0, s.c.jam - 15) / 90 + sv(s, 'power').gap * 2 + s.press / 60 + Math.max(0, s.tax) * .25 + Math.max(0, s.crime - 25) / 90, 0, 1), fact: s => `Пробки ${fmt(s.c.jam)} из 100, преступность ${fmt(s.crime)}, налоги ${s.tax > 0 ? 'высокие' : s.tax < 0 ? 'низкие' : 'обычные'}`,
      fix: s => O('Оставить бизнес в покое и починить дороги', { bud: -money(s, 9), riv: -13, g: { b: 6 }, go: s => { s.press *= .4; s.ring += .25; } }) },
    land: { n: 'Степан Лугов', who: 'фермер', col: '#4d7d22', love: 'реку, лес и деревни', care: ['water', 'fire'], good: 'v', bad: 'b', laws: ['forest', 'eco'], tax: 0,
      sore: s => clamp((s.river - 32) / 55 + s.c.lost * 1.2, 0, 1), fact: s => `Грязь в реке ${fmt(s.river)} при норме до 35, леса вырублено ${fmt(s.c.lost * 100)}%`,
      fix: s => O('Засыпать стоки и посадить лес', { bud: -money(s, 10), riv: -13, g: { v: 6 }, go: s => { G.plantTrees(s); s.river = Math.max(10, s.river - 10); } }) },
    law: { n: 'Марина Отт', who: 'бывший следователь', col: '#a02f56', love: 'честные закупки и порядок', care: ['police', 'school'], good: 'w', bad: 'v', laws: ['open', 'patrol'], tax: 0,
      sore: s => clamp(s.komp / 9 + (s.crime - 25) / 60, 0, 1), fact: s => `Преступность ${fmt(s.crime)} из 100${s.komp >= 1 ? ', и есть бумаги о твоих сделках' : ''}`,
      fix: s => O('Открыть все договоры самому', { komp: -2.5, riv: -13, g: { p: 3, w: -3, b: -2 } }, 'Больно, зато бить будет нечем') },
  };
  const who = s => CAST[s.rival.k], foe = s => !s.out && s.rival.state === 'free', sore = s => who(s).sore(s);
  const riv = (s, v) => { s.rival.str = clamp(s.rival.str + v, 5, 95); };
  function challenger(s, k) { k ||= pick(s, Object.keys(CAST).filter(x => x !== s.rival?.k)); s.rival = { k, n: CAST[k].n, str: 24, mood: 0, dirt: 0, truce: 0, state: 'free' }; }
  function quit(s, why) { const r = s.rival; r.state = 'free'; r.str = clamp(Math.max(r.str, 42) + 10, 0, 95); r.mood = -30; r.truce = 0; s.komp += 1; say(s, `${r.n} больше не твой заместитель: ${why}. Теперь это соперник, который знает твои дела`, 'bad'); }
  function enlist(s) { const r = s.rival; r.state = 'deputy'; r.mood = 15; r.str *= .6; r.since = abs(s); say(s, `${r.n} теперь твой заместитель`, 'good'); }
  function jail(s) { const f = G.cop(s), ok = rnd(s) < .28 + f.mood / 220 + s.rival.dirt * .22; f.mood = clamp(f.mood - 5, -100, 100); if (ok) { const n = s.rival.n; challenger(s); bump(s, { p: -4, w: -3 }); say(s, `${n} под следствием. На освободившееся место уже метит ${s.rival.n}`, 'good'); } else { riv(s, 16); s.rival.mood -= 40; s.komp += 1; say(s, `Дело развалилось в суде. ${s.rival.n} теперь герой`, 'bad'); } }
  const hireCost = s => Math.round(20 + s.rival.str * .5);
  const RIVAL = { // что можно сделать самому
    meet: { n: 'Встретиться с глазу на глаз', d: 'Отношения теплее', cost: () => '6 влияния', can: s => s.inf >= 6 && s.rival.mood < 100, need: s => s.rival.mood < 100 ? '' : 'Теплее некуда', go: s => { s.inf -= 6; s.rival.mood = clamp(s.rival.mood + 14, -100, 100); } },
    dig: { n: 'Собрать папку', d: 'Чаще находят, но могут и попасться', cost: s => money(s, 4) + ' млн из штаба', can: s => s.fund >= money(s, 4) && s.rival.dirt < 3, once: true, go: s => { s.fund -= money(s, 4); if (rnd(s) < .65) { s.rival.dirt++; say(s, `В папке на соперника стало на историю больше`, 'good'); } else { riv(s, 5); s.rival.mood -= 12; say(s, `Твоих людей поймали у чужого забора. ${s.rival.n} рассказывает об этом всем`, 'bad'); } } },
    leak: { n: 'Отдать папку в газету', d: 'Сопернику больно, но дверь для сделок закроется', cost: s => `историй: ${s.rival.dirt}`, can: s => s.rival.dirt > 0, show: s => s.rival.dirt > 0, go: s => { riv(s, -9 * s.rival.dirt); s.rival.mood = clamp(s.rival.mood - 30 * s.rival.dirt, -100, 100); s.rival.dirt = 0; say(s, `${s.rival.n} оправдывается на первой полосе`, 'good'); } },
    truce: { n: 'Договориться о мире на год', d: 'Ни нападок, ни переманивания. Останется след', cost: () => '10 влияния', can: s => s.inf >= 10 && !s.rival.truce && s.rival.mood + s.rival.dirt * 25 >= 10, need: 'Нужны тёплые отношения или папка', go: s => { s.inf -= 10; s.rival.truce = 4; s.rival.dirt = Math.max(0, s.rival.dirt - 1); s.komp += .5; } },
    hire: { n: 'Позвать в заместители', d: 'Соперника не станет, но своё дело потребует сразу. Чем соперник сильнее, тем дороже', cost: s => `${hireCost(s)} влияния`, can: s => s.inf >= hireCost(s) && s.rival.mood >= 12 && left(s) > 2, need: s => s.rival.mood < 12 ? 'Нужны тёплые отношения' : left(s) <= 2 ? 'Перед самыми выборами не согласится' : '', go: s => { s.inf -= hireCost(s); enlist(s); } },
  };

  Object.assign(A, {
    rivalHit: { n: 'Соперник бьёт по больному', w: s => foe(s) && !s.rival.truce ? .5 + sore(s) * 2.6 : 0, text: s => `${s.rival.n}, ${who(s).who}, собирает зал: «${who(s).fact(s)}». ${sore(s) > .45 ? 'Цифры верные, и люди кивают.' : 'Цифры на самом деле неплохие, но звучит грозно.'}`,
      opts: s => [who(s).fix(s), O('Выйти на спор с цифрами', { inf: -5, go: s => { const ok = sore(s) < .4; riv(s, ok ? -11 : 8); bump(s, ok ? { w: 3, p: 3 } : { w: -3, p: -3 }); say(s, ok ? `Спор за тобой. ${s.rival.n} уходит без аплодисментов` : `Спор проигран: ${who(s).fact(s).toLowerCase()}`, ok ? 'good' : 'bad'); } }, sore(s) < .4 ? 'Цифры за тебя' : 'Цифры против тебя'), O('Согласиться и обещать исправить', { riv: -3, g: { p: 2 }, later: [3, 'rivalDue', undefined, { was: sore(s) }] }, 'Через три квартала сравнят'), O('Не отвечать', { riv: 7, g: { w: -2 } })] },
    rivalDue: { n: 'Соперник проверяет обещание', w: () => 0, text: (s, e, a) => { const ok = sore(s) < a.p.was - .08 || sore(s) < .25; return `${s.rival.n} снова называет цифры: «${who(s).fact(s)}». ${ok ? 'Стало лучше, и спорить трудно.' : 'Лучше не стало.'}`; }, opts: (s, e, a) => { const ok = sore(s) < a.p.was - .08 || sore(s) < .25; return ok ? [O('Поблагодарить за внимание', { riv: -12, g: { p: 4, w: 3 } }), O('Позвать работать вместе', { inf: -6, riv: -6, go: s => { s.rival.mood = clamp(s.rival.mood + 25, -100, 100); } })] : [O('Попросить ещё время', { riv: 6, g: { p: -4 } }), O('Обвинить столицу', { cap: -10, riv: 2, g: { p: -1 } }), O('Промолчать', { riv: 10, g: { p: -5, w: -3 } })]; } },
    poach: { n: 'Соперник переманивает хозяина', w: s => foe(s) && !s.rival.truce ? s.rival.str / 32 : 0, ent: s => live(s, e => !e.side && e.mood < 12), text: (s, e) => `${s.rival.n} обещает: ${e.who} после выборов получит всё, чего не даёшь ты. ${e.mood < -15 ? 'Обид накопилось достаточно, чтобы согласиться.' : 'Ответа пока нет, ждут твоего хода.'}`,
      opts: (s, e) => [O('Перебить предложение деньгами', { bud: -money(s, 8), mood: 18, health: 6, g: { p: -2 } }), ...(e.hook > 0 ? [O('Напомнить, что ты знаешь', { inf: -5, hook: -1, mood: -8 }, 'Рычаг сработает, но станет слабее')] : []), O('Пообещать быть в долгу', { owe: 1, mood: 12 }), O('Пусть идёт', { mood: -12, go: (s, e) => { e.side = true; } }, 'Будет платить сопернику')] },
    pact: { n: 'Соперник пришёл сам', w: s => foe(s) && s.rival.str > 38 && !s.rival.truce && s.q > 3 && !near(s) ? 1.6 : 0, text: s => `«Можно воевать до выборов, а можно договориться». ${s.rival.n} хочет одного: ${who(s).love}. ${G.cop(s).mood > 10 ? 'Начальник полиции намекает, что есть и другой способ.' : ''}`,
      opts: s => [O('Позвать в заместители', { inf: -8, go: enlist }, 'Соперника не станет, пока дело движется'), O('Мир на год за взнос', { fund: -money(s, 6), komp: 1, go: s => { s.rival.truce = 4; s.rival.mood += 10; } }), O('Попросить полицию найти дело', { inf: -14, press: 6, komp: 1, go: jail }, `${G.cop(s).mood > 10 || s.rival.dirt ? 'Может получиться' : 'Скорее всего, развалится в суде'}`), O('Выставить за дверь', { riv: 5, go: s => { s.rival.mood -= 20; } })] },
    deputy: { n: 'Заместитель требует дела', w: s => s.rival.state === 'deputy' ? .8 + sore(s) * 3 : 0, text: s => `${s.rival.n} кладёт на стол: «${who(s).fact(s)}. Ради этого я здесь». ${s.rival.mood < 0 ? 'Терпение на исходе.' : ''}`,
      opts: s => { const f = who(s).fix(s), was = f.e.go; return [{ ...f, e: { ...f.e, riv: 0, go: s => { was && was(s); s.rival.mood = clamp(s.rival.mood + 16, -100, 100); } } }, O('Дать полномочия вместо денег', { inf: -9, g: { b: -2 }, go: s => { s.rival.mood += 7; riv(s, 6); } }, 'Заместитель станет заметнее'), O('Сейчас не до того', { go: s => { s.rival.mood -= 22; if (s.rival.mood < -18) quit(s, 'надоело ждать'); } }, s.rival.mood < 4 ? 'Может хлопнуть дверью' : 'Пока потерпит')]; } },
    debate: { n: 'Дебаты', w: () => 0, text: s => `Прямой эфир. Твой соперник: ${s.rival.n}. Тему выбираешь ты. Соперник отстаивает ${who(s).love}.`,
      opts: s => { const T = topics(s); return [...T.map(t => O(t.n, { go: s => { const x = topics(s).find(q => q.k === t.k); s.camp += x.ok ? 5 : -4; riv(s, x.ok ? -9 : 7); say(s, x.ok ? `Раунд за тобой: ${x.f}` : `Раунд проигран: ${x.f}`, x.ok ? 'good' : 'bad'); } }, t.f)), O('Не приходить', { camp: -3, riv: 5 }, 'Пустой стул покажут крупно')]; } },

    // ---------- столица ----------
    capTask: { n: 'Столица ставит задачу', w: () => 0, text: (s, e, a) => { const q = QUOTA[a.p.k]; return `На линии ${CAP}: «${q.n}. Сейчас ${q.f(q.v(s))}, через год ${q.up ? 'не меньше' : 'не больше'} ${q.f(a.p.goal)}. Деньги дадим вперёд». ${s.cap.trust < 35 ? 'Тон холодный, прошлого не забыли.' : ''}`; },
      opts: (s, e, a) => { const q = QUOTA[a.p.k], soft = q.v(s) + (a.p.goal - q.v(s)) * .6; return [O('Взяться', { bud: money(s, 12), go: s => { s.cap.task = { k: a.p.k, goal: a.p.goal, due: s.q + 4, pay: 12 }; } }, 'Не выйдет, спросят и деньги, и доверие'), O(`Выторговать цель помягче: ${q.f(soft)}`, { inf: -9, bud: money(s, 7), cap: -2, go: s => { s.cap.task = { k: a.p.k, goal: soft, due: s.q + 4, pay: 8 }; } }), O('Отказаться', { cap: -13, g: { p: 1 } }, 'Столица начнёт присматриваться к другим')]; } },
    capDue: { n: 'Столица спрашивает результат', w: () => 0, text: (s, e, a) => { const q = QUOTA[a.p.k]; return `${q.n}: цель ${q.f(a.p.goal)}, на деле ${q.f(q.v(s))}. ${met(s, a.p) ? 'Сделано честно.' : 'Не дотянули. В отчёте, правда, можно написать что угодно.'}`; },
      opts: (s, e, a) => met(s, a.p) ? [O('Доложить', { cap: 14, bud: money(s, a.p.pay), inf: 6 }), O('Доложить и попросить за город', { cap: 6, bud: money(s, a.p.pay * 1.6), g: { p: 3, w: 2 } })] : [O('Приписать', { cap: 7, bud: money(s, a.p.pay * .6), komp: .5, go: s => { s.cap.fake += 2; } }, 'Может приехать проверка'), O('Отправить подарок проверяющему', { fund: -money(s, 5), komp: 1 }), O('Признать и вернуть половину', { bud: -Math.min(money(s, a.p.pay * .5), Math.max(0, Math.floor(s.budget))), cap: -9, g: { p: 2 } })] },
    capCheck: { n: 'Комиссия из столицы', w: s => s.cap.fake * .8, text: s => `${CAP} прислал людей с линейкой. Приписок в отчётах: ${s.cap.fake}. ${foe(s) ? `${s.rival.n} уже показывает им настоящий город.` : 'Городские молчат.'}`,
      opts: s => [O('Покрасить фасады по маршруту', { bud: -money(s, 6), go: s => { if (rnd(s) < .72 - s.cap.fake * .09) { s.cap.fake = 0; say(s, 'Комиссия довольна и уехала с подарками', 'good'); } else { s.cap.trust = clamp(s.cap.trust - 28, 0, 100); s.cap.fake = 0; s.komp += 1.5; bump(s, { p: -5, w: -3 }); say(s, 'За покрашенным фасадом нашли пустырь. Скандал на всю страну', 'bad'); } } }, `Чем больше приписок, тем хуже шансы`), O('Показать всё как есть', { cap: -15, bud: -Math.min(money(s, 5), Math.max(0, Math.floor(s.budget))), g: { p: 3 }, go: s => { s.cap.fake = 0; } }), O('Сказать, что считали другие', { cap: -9, press: 5, g: { p: -5 }, go: s => { s.cap.fake = Math.floor(s.cap.fake / 2); } })] },
    capGift: { n: 'Столица довольна тобой', w: s => s.cap.trust > 66 ? 1.2 : 0, text: () => 'Область ставят в пример. Можно попросить что-нибудь одно.', opts: s => [O('Денег городу', { bud: money(s, 16), cap: -12 }), O('Поддержку на выборах', { camp: 4, cap: -14 }), O('Закрыть глаза на старое', { komp: -3, cap: -12 }), O('Ничего не просить', { cap: 5 })] },
    capCold: { n: 'Столица присматривает замену', w: s => s.cap.trust < 28 && foe(s) ? 2.2 : 0, text: s => `${s.rival.n} выходит с закрытого совещания с улыбкой и папкой. Говорят, фотографировались.`, opts: s => [O('Поехать мириться', { inf: -10, cap: 14 }), O('Сделать вид, что так и надо', { riv: 8 }), O('Сказать людям, что столица мешает', { cap: -10, g: { w: 5, v: 4, p: -2 } })] },

    // ---------- районы ----------
    quarter: { n: 'Район вышел к мэрии', w: s => { const d = gloom(s); return d ? Math.max(0, 50 - d.mood) / 7 + .4 : 0; }, text: s => { const d = gloom(s), k = lackIn(s, d); return `${d.n}: ${num(d.pop)} жителей, настроение ${Math.round(d.mood)} из 100. ${d.sv[k].have < d.sv[k].need ? `Рядом с домом не хватает: ${G.SERV[k].n.toLowerCase()}, ${G.SERV[k].u} ${fmt(d.sv[k].have)}, а нужно ${fmt(d.sv[k].need)}` : 'Службы рядом есть, но люди злы и просят внимания'}. «Нас видят только перед выборами».`; },
      opts: s => { const d = gloom(s), k = lackIn(s, d), P = { d: d.k, s: k, was: d.count[k] }; return [O(`Построить там: ${G.SERV[k].b.toLowerCase()}`, { bud: -G.cost(s, k), ds: [d.k, 6], go: G.buildNow(k, d.k) }), O('Приехать и слушать до ночи', { inf: -9, ds: [d.k, 8] }), O('Пообещать построить', { ds: [d.k, 4], later: [4, 'quarterDue', undefined, P] }, 'Через год придут посмотреть'), O('Район подождёт', { ds: [d.k, -8], ...(foe(s) ? { riv: 4 } : {}) })]; } },
    quarterDue: { n: 'Район пришёл за обещанным', w: () => 0, text: (s, e, a) => { const d = G.districts(s)[a.p.d], ok = d.count[a.p.s] > a.p.was; return `${d.n}. Обещано было: ${G.SERV[a.p.s].b.toLowerCase()}. ${ok ? 'Построено, люди принесли пироги.' : 'На том месте по-прежнему пустырь.'}`; },
      opts: (s, e, a) => G.districts(s)[a.p.d].count[a.p.s] > a.p.was ? [O('Попробовать пироги', { ds: [a.p.d, 7], g: { w: 2, v: 1 } })] : [O('Начать стройку сегодня', { bud: -G.cost(s, a.p.s), ds: [a.p.d, 2], go: G.buildNow(a.p.s, a.p.d) }), O('Развести руками', { ds: [a.p.d, -12], ...(foe(s) ? { riv: 5 } : {}) })] },

    // ---------- оппозиция ----------
    outPeople: { out: true, n: 'Люди пришли к тебе', w: () => 2.4, text: s => { const b = G.blockers(s)[0]; return b ? `«В кабинет нас не пускают». Жалуются: ${b.n.toLowerCase()}, ${b.now} ${/^(до|от)/.test(b.need) ? 'при норме' : 'из'} ${b.need}. Правит теперь ${gov(s)}, но помнят тебя.` : `Жалоб почти нет, просят помочь по мелочи. ${gov(s)} пока справляется.`; },
      opts: s => [O('Помочь деньгами штаба', { fund: -money(s, 3), camp: 3, g: { w: 1 } }), O('Собрать их на площади', { inf: -8, camp: 2.5, g: { w: -4, p: -3 }, go: rally }, 'Губернатору хуже, городу беспокойно'), O('Подсказать губернатору решение', { inf: -6, camp: 1.5, go: s => fixCity(s) }, 'Город выиграет, но и губернатор тоже'), O('Развести руками: власть не у тебя', { camp: -1.5 })] },
    outLeak: { out: true, n: 'Чиновник принёс бумаги', w: () => 1.5, text: s => `Ночью, без звонка. ${gov(s)} ведёт дела с хозяевами не бескорыстно. Бумаги настоящие.`, opts: s => [O('Напечатать', { camp: 3, g: { w: -4, p: -5 } }), O('Приберечь до выборов', { go: s => { s.paper++; } }, 'В последний квартал ударит вдвое сильнее, если не найдут раньше'), O('Продать обратно', { fund: money(s, 8), komp: 1.5, camp: -1 }), O('Не связываться', { camp: .5 })] },
    outMoney: { out: true, n: 'Хозяин ищет дружбы заранее', w: () => 1.3, ent: s => live(s, e => e.mood > -30), text: (s, e) => `${e.who}: «Власть меняется, а завод стоит». ${e.mood > 20 ? 'Старая дружба помнится.' : 'Просто расчёт.'} В штабе ${Math.round(s.fund)} млн.`, opts: (s, e) => [O('Взять и быть в долгу', { fund: money(s, 9), owe: 1, mood: 4 }, 'Спросят, когда вернёшься'), O('Попросить только голоса', { ask: 'vote', mood: 2 }), O('Отказаться', { camp: 1, mood: -5 })] },
    outOffer: { out: true, n: 'Губернатор предлагает мир', w: s => s.camp > 3 ? 1.6 : .5, text: s => `${gov(s)} зовёт на чай. Должность с машиной и без власти, взамен тишина до выборов.`, opts: s => [O('Взять должность', { fund: money(s, 7), inf: 14, camp: -6 }), O('Взять, но говорить как раньше', { fund: money(s, 5), komp: 1, camp: -2, g: { p: -2 } }), O('Отказаться при камерах', { camp: 3.5, inf: -4 })] },
    outCase: { out: true, n: 'Пришли за старым', w: s => s.komp * .5, text: s => `${G.cop(s).who} вежливо раскладывает твои прошлые договоры. Следов набралось: ${fmt(s.komp)}. ${G.cop(s).mood > 10 ? 'По старой памяти готов помочь.' : 'Сочувствия на лице нет.'}`, opts: s => [O('Признать и заплатить', { fund: -Math.min(Math.floor(s.fund), money(s, 6)), komp: -3, camp: -2 }), O('Вспомнить старую дружбу', { inf: -8, komp: G.cop(s).mood > 10 ? -2 : 0, camp: G.cop(s).mood > 10 ? 0 : -2 }, G.cop(s).mood > 10 ? 'Дружба ещё жива' : 'Дружбы не было'), O('Назвать это местью', rating(s) < 48 ? { camp: 3 } : { camp: -4 }, rating(s) < 48 ? 'Губернатора не любят, тебе поверят' : 'Губернатора любят, поверят не тебе')] },
    outQuarter: { out: true, n: 'Район без внимания', w: s => gloom(s) ? 1.4 : 0, text: s => { const d = gloom(s), k = lackIn(s, d); return `${d.n}: новой власти не до этого района. ${G.SERV[k].n}: ${fmt(d.sv[k].have)} из ${fmt(d.sv[k].need)}. Жители зовут на собрание.`; }, opts: s => { const d = gloom(s); return [O('Провести там неделю', { inf: -8, ds: [d.k, 9], camp: 1 }), O('Оплатить ремонт из штаба', { fund: -money(s, 4), ds: [d.k, 11] }), O('Передать привет', { ds: [d.k, -3] })]; } },
    outVote: { out: true, n: 'Последний квартал перед выборами', w: () => 0, text: s => `Губернатор ${gov(s)}, рейтинг ${Math.round(rating(s))} из 100. Твоя кампания: ${sign(s.camp)}. Папок в столе: ${s.paper}, в штабе ${Math.round(s.fund)} млн. В ночь подсчёта пригодится влияние, от 10 до 40.`,
      opts: s => [O('Потратить весь штаб', { go: s => { s.camp += Math.min(13, Math.sqrt(s.fund / G.scale(s)) * 2.6); s.fund = 0; } }, `Кампания +${fmt(Math.min(13, Math.sqrt(s.fund / G.scale(s)) * 2.6))}, штаб опустеет`), ...(s.paper ? [O('Выложить папки', { go: s => { s.camp += s.paper * 4.5; bump(s, { w: -3 * s.paper, p: -3 * s.paper }); s.paper = 0; } }, `Кампания +${fmt(s.paper * 4.5)}, рабочие и бюджетники отвернутся от губернатора`)] : []), O('Обойти каждый двор', { inf: -20, camp: 5 }), O('Просто ждать', {})] },
  });
  const num = n => Math.round(n).toLocaleString('ru-RU'), sign = v => (v > 0 ? '+' : '') + fmt(v), gov = s => s.rival.n;
  const gloom = s => { const L = Object.values(G.districts(s)).filter(d => d.pop > 250).sort((a, b) => a.mood - b.mood); return L[0]; };
  const lackIn = (s, d) => [...G.LOCAL].sort((a, b) => d.sv[a].r - d.sv[b].r || d.sv[a].have / d.sv[a].need - d.sv[b].have / d.sv[b].need)[0];
  function topics(s) { const lacks = Object.keys(G.SERV).filter(k => s.c.sv[k].r < .97), up = s.pop / s.start.pop; return [
    { k: 'grow', n: 'Город растёт', ok: up > 1.12 && s.c.unemp < .1, f: `Жителей стало ${up >= 1 ? 'больше' : 'меньше'} на ${fmt(Math.abs(up - 1) * 100)}% (зал ждёт 12%), без работы ${fmt(s.c.unemp * 100)}% (терпимо до 10%)` },
    { k: 'serv', n: 'Всё работает', ok: lacks.length <= 1, f: lacks.length ? `Нехватка: ${lacks.map(k => G.SERV[k].n.toLowerCase()).join(', ')}. Простят только одну` : 'Нехваток нет ни в одной службе' },
    { k: 'order', n: 'На улицах спокойно', ok: s.crime < 28, f: `Преступность ${fmt(s.crime)} из 100, зал поверит до 28` },
    { k: 'hands', n: 'Чистые руки', ok: s.komp < 2, f: s.komp < 2 ? 'Серьёзных следов за тобой нет' : 'Следы есть, и соперник о них знает' }]; }

  // ---------- столица: чего требует ----------
  const CAP = 'Лев Державин из министерства', pc = v => fmt(v) + '%';
  const QUOTA = {
    jobs: { n: 'Снизить безработицу', v: s => s.c.unemp * 100, f: pc, w: s => Math.max(0, s.c.unemp - .07) * 30, goal: v => Math.max(5, v - 4) },
    crime: { n: 'Навести порядок на улицах', v: s => s.crime, f: v => fmt(v) + ' из 100', w: s => Math.max(0, s.crime - 24) / 10, goal: v => Math.max(16, v - 9) },
    river: { n: 'Очистить реку', v: s => s.river, f: v => fmt(v) + ' из 100', w: s => Math.max(0, s.river - 38) / 14, goal: v => Math.max(25, v - 12) },
    pop: { n: 'Привлечь жителей', up: true, v: s => s.pop, f: num, w: () => .8, goal: v => Math.round(v * 1.1 / 100) * 100 },
    beds: { n: 'Добавить больничных коек', up: true, v: s => s.c.sv.hosp.have, f: num, w: s => s.c.sv.hosp.r < 1.1 ? 1.5 : 0, goal: v => v + 120 },
    desks: { n: 'Добавить мест в школах', up: true, v: s => s.c.sv.school.have, f: num, w: s => s.c.sv.school.r < 1.1 ? 1.5 : 0, goal: v => v + 920 },
  };
  const met = (s, t) => { const q = QUOTA[t.k], v = q.v(s); return q.up ? v >= t.goal * .995 : v <= t.goal * 1.02; };
  const quota = s => { const t = s.cap.task; if (!t || s.out) return null; const q = QUOTA[t.k]; return { n: q.n, now: q.f(q.v(s)), goal: q.f(t.goal), up: !!q.up, ok: met(s, t), left: Math.max(0, t.due - s.q) }; };

  // ---------- оппозиция: губернатором стал другой ----------
  let ai = false; // городом управляет игра, а не игрок
  const byGov = f => { ai = true; try { return f(); } finally { ai = false; } };
  const rally = s => { s.rally = s.week + 5; };
  function fixCity(s) { const b = G.blockers(s).find(b => b.serv); return byGov(() => b && s.budget >= G.cost(s, b.k) ? G.serve(s, b.k) : (bump(s, { w: 2, p: 2 }), false)); }
  function shift(s, q) { const d = s.q - q; for (const L of [s.deals, s.debts]) for (const x of L) x.due -= d; for (const x of s.later) x.q -= d; if (s.cap.task) s.cap.task.due -= d; s.t0 += d; s.q = q; }
  function oppose(s) {
    const again = !!s.out, r = s.rival, k = CAST[r.k]; if (r.state === 'deputy') challenger(s);
    shift(s, 8); if (s.aim) { const a = aimNow(s); (s.deeds ||= []).push({ term: s.term, n: a.n, ok: a.ok }); } s.term++; s.aim = s.offer = s.twist = null; s.row = 0; s.out = { age: 0, again }; s.rival.state = 'gov'; s.inbox = []; s.recent = []; s.cap.task = null; s.camp = 0; s.allies = 0; s.paper = 0; s.did = {}; s.inf = Math.max(25, s.inf * .6); s.fund += money(s, 3);
    for (const g in s.g) s.g[g] = s.g[g] * .4 + 56 * .6; const c = CAST[s.rival.k]; s.laws = [...c.laws]; s.tax = c.tax; G.calc(s);
    say(s, `В кабинет въезжает ${s.rival.n}`);
  }
  function triumph(s) {
    const back = !!s.out; if (!back) reckon(s); shift(s, 0); s.term++; s.camp = 0; s.allies = 0; s.did = {}; s.inf = clamp(s.inf + 15, 0, 100); s.row = back ? 0 : (s.row ?? 0) + 1; s.start = { pop: s.pop, rating: rating(s) };
    s.salute = s.week + 2;
    if (back) { s.out = null; s.paper = 0; s.komp *= .5; for (const g in s.g) s.g[g] = s.g[g] * .4 + 54 * .6; s.inbox = []; s.rival.state = 'free'; s.rival.str = 26; s.rival.mood = -15; s.cap.trust = 50; s.cap.fake = 0; s.cap.next = 2; }
    else if (s.rival.state === 'free') { if (s.rival.str < 45) challenger(s); else { s.rival.str -= 18; s.rival.mood -= 10; } }
    newTerm(s);
  }
  function govern(s) { // чужое правление: своё чинит всегда, остальное как придётся
    const k = CAST[s.rival.k];
    byGov(() => {
      let n = 0; for (const b of G.blockers(s)) if (b.serv && !s.sites.some(p => p.k === b.k) && (k.care.includes(b.k) || rnd(s) < .4) && G.serve(s, b.k) && ++n > 1) break;
      if (s.c.tight > .04 && rnd(s) < .5 && s.budget > G.cost(s, 'homes')) { const p = G.bestLot(s, 'homes'); if (p) G.build(s, 'homes', p.x, p.y); }
      if (s.budget < 0 && s.tax < 1) G.setTax(s, s.tax + 1);
    });
    s.budget -= Math.min(Math.max(0, s.budget), money(s, 3)); bump(s, { [k.good]: 1.5, [k.bad]: -1.5 });
  }
  const OUT = {
    rally: { n: 'Вывести людей на площадь', d: 'Губернатору хуже, твоя кампания сильнее', cost: () => '12 влияния', can: s => s.inf >= 12, once: true, go: s => { s.inf -= 12; s.camp += 2; bump(s, { w: -3, p: -2, b: -1 }); rally(s); } },
    probe: { n: 'Разобраться в чужих закупках', d: 'Может принести папку на губернатора', cost: s => money(s, 3) + ' млн из штаба', can: s => s.fund >= money(s, 3), once: true, go: s => { s.fund -= money(s, 3); if (rnd(s) < .6) { s.paper++; say(s, 'Нашлась папка на губернатора', 'good'); } else say(s, 'Закупки как закупки, деньги потрачены', 'bad'); } },
    help: { n: 'Помочь городу через голову власти', d: 'Служба, которой не хватает больше всего, появится за счёт бюджета', cost: () => '14 влияния', can: s => s.inf >= 14 && G.blockers(s).some(b => b.serv && s.budget >= G.cost(s, b.k)), need: 'Сейчас нет нехватки или в казне пусто', once: true, go: s => { s.inf -= 14; s.camp += 2.5; fixCity(s); } },
    dues: { n: 'Собрать взносы', d: 'Сторонники скинутся, кто сколько может', cost: s => `+${money(s, 3)} млн`, can: () => true, once: true, go: s => { s.fund += money(s, 3); } },
  };
  // Где взять деньги в бюджет, когда налогов мало.
  const loan = s => { const sum = money(s, 30); return { sum, p: Math.round(sum * 1.2 / 8 * 10) / 10 }; };
  const PURSE = {
    own: { n: 'Вложить деньги штаба', d: 'Свои деньги на нужды города. Рабочие и бюджетники это оценят', cost: s => `+${money(s, 8)} млн`, can: s => s.fund >= money(s, 8), get need() { return 'В штабе столько нет'; }, go: s => { const v = money(s, 8); s.fund -= v; s.budget += v; bump(s, { w: 1.5, p: 1.5 }); say(s, `Из штаба в бюджет ушло ${v} млн`, 'good'); } },
    beg: { n: 'Попросить у столицы', d: 'Раз в год. Минус 10 влияния, и доверие столицы упадёт', cost: s => `+${money(s, 16)} млн`, can: s => s.inf >= 10 && s.cap.trust >= 40 && !(abs(s) - s.begQ < 4), need: 'Нужно 10 влияния, доверие столицы от 40, и не чаще раза в год', go: s => { s.inf -= 10; s.cap.trust = clamp(s.cap.trust - 10, 0, 100); s.begQ = abs(s); s.budget += money(s, 16); say(s, `Столица дала ${money(s, 16)} млн`, 'good'); } },
    land: { n: 'Продать землю у города', d: 'Лес и поля рядом уйдут под застройку, деревни обидятся', cost: s => `+${money(s, 12)} млн`, can: s => s.c.forest + s.c.field > 80 && !law(s, 'forest'), need: 'Мешает закон о лесе, или продавать уже нечего', once: true, go: s => { const a = rnd(s) * 6.28, r = 13; G.grab(s, { x: G.CX + Math.cos(a) * r, y: G.CY + Math.sin(a) * r }, 12); s.budget += money(s, 12); bump(s, { v: -5, b: 2 }); say(s, `Продана земля у города: ${money(s, 12)} млн`, ''); } },
    loan: { n: 'Взять кредит', get d() { return 'Деньги сразу, отдавать два года, выйдет на пятую часть дороже'; }, cost: s => `+${loan(s).sum} млн`, can: s => (s.loans || []).filter(l => !l.k).length < 2, need: 'Два кредита уже есть, больше не дадут', go: s => { const L = loan(s); (s.loans ||= []).push({ p: L.p, n: 8 }); s.budget += L.sum; say(s, `Взят кредит: ${L.sum} млн, отдавать по ${fmt(L.p)} млн в квартал`, ''); } },
  };

  // Меры помельче для каждой проблемы: своя цена, свой срок, свои недовольные.
  // f проблема, bud млн, inf влияние, max сколько раз, t кварталов действует, tog можно отменить, g кого трогает, go что ещё.
  const dirty = s => s.ents.filter(e => e.open && !e.clean && e.dirt > 30).sort((a, b) => b.dirt * b.size - a.dirt * a.size)[0];
  const FIX = {
    lights: { f: 'jam', n: 'Умные светофоры', d: 'Ставятся по частям, до трёх раз', bud: 7, max: 3 },
    park: { f: 'jam', n: 'Платные парковки', d: 'Ещё и приносят деньги. Рабочие ворчат', inf: 6, tog: true, g: { w: -2 } },
    shift: { f: 'jam', n: 'Развести смены на заводах', d: 'Люди едут в разное время. Бизнесу неудобно', inf: 5, t: 4, g: { b: -3 } },
    lanes: { f: 'jam', n: 'Расширить улицы', d: 'Дешевле объездной, но и помогает слабее. До двух раз', bud: 16, max: 2 },
    clubs: { f: 'crime', n: 'Секции для подростков', d: 'Рабочие рады. До трёх раз', bud: 5, max: 3, g: { w: 1, p: 1 } },
    cams: { f: 'crime', n: 'Камеры на улицах', d: 'Ставятся по частям, до трёх раз', bud: 8, max: 3 },
    watch: { f: 'crime', n: 'Народная дружина', d: 'Без денег, но людей надо уговорить', inf: 7, t: 4 },
    banks: { f: 'river', n: 'Вычистить русло', d: 'Вода чище сразу, но если грязь льют, она вернётся', bud: 6, once: true, g: { v: 1.5 }, go: s => { s.river = clamp(s.river - 9, 0, 100); } },
    fine: { f: 'river', n: 'Оштрафовать грязные заводы', d: 'Бюджет получит деньги, хозяева обидятся', inf: 5, t: 3, get: 5, g: { b: -3 }, can: s => !!dirty(s), need: 'Штрафовать некого', go: s => { for (const e of s.ents) if (e.open && !e.clean && e.dirt > 30) e.mood = clamp(e.mood - 10, -100, 100); } },
    filter: { f: 'river', n: 'Фильтры пополам с заводом', d: 'Самый грязный завод перестанет лить навсегда', bud: 15, can: s => !!dirty(s), need: 'Все большие заводы уже чистые', go: s => { const e = dirty(s); e.clean = true; e.mood = clamp(e.mood + 4, -100, 100); } },
    pipe: { f: 'river', n: 'Увести сток вниз по реке', d: 'Дёшево, но деревни ниже по течению не простят', bud: 4, t: 6, g: { v: -6 } },
    dorm: { f: 'homes', n: 'Переделать склады в общежития', d: '450 мест сразу, без новой земли. До четырёх раз', bud: 6, max: 4 },
    rush: { f: 'homes', n: 'Поторопить строителей', d: 'Город год строит дома почти вдвое быстрее. Бюджетникам шумно', inf: 6, t: 4, g: { p: -2 } },
    market: { f: 'jobs', n: 'Открыть рынок', d: '260 мест и немного денег в бюджет. До трёх раз', bud: 6, max: 3 },
    works: { f: 'jobs', n: 'Общественные работы', d: 'Город год платит за уборку и ремонт', bud: 6, t: 4, g: { w: 2 } },
    fair: { f: 'jobs', n: 'Ярмарка вакансий', d: 'Почти даром, но и помогает немного', inf: 4, t: 4 },
    bring: { f: 'hands', n: 'Возить людей из деревень', d: 'Рабочие руки сразу. Деревням заработок', bud: 5, t: 4, g: { v: 2 } },
    lure: { f: 'hands', n: 'Подъёмные приезжим', d: 'Новые жители год едут охотнее. Местные ворчат', bud: 7, t: 4, g: { w: -1.5 } },
  };
  const TMP = {
    school: ['Вторая смена в школах', 'Учителя устанут', { p: -3 }, 0, 4], hosp: ['Врачи сверхурочно', 'Врачи будут недовольны', { p: -3 }, 0, 4], power: ['Арендовать генераторы', 'Шумно, зато свет сразу', {}, 4, 0], water: ['Возить воду цистернами', 'Хватит на первое время', {}, 4, 0],
    heat: ['Мобильные котельные', 'Перезимовать можно', {}, 4, 0], police: ['Попросить людей у столицы', 'Столица поможет, но запомнит', {}, 0, 5], fire: ['Добровольцы в деревнях', 'Деревни справятся сами, если попросить', { v: -1 }, 0, 4], social: ['Позвать волонтёров', 'Держится на уговорах', {}, 0, 4],
  };
  for (const k in TMP) {
    const [n, d, g, bud, inf] = TMP[k], S = G.SERV[k];
    FIX['ext_' + k] = { f: k, n: `Расширить: ${S.b.toLowerCase()}`, d: 'Меньше нового здания, зато дешевле и место не нужно. До четырёх раз', bud: S.cost * .5, max: 4, can: s => s.c[k] > 0, need: 'Пока нечего расширять' };
    FIX['tmp_' + k] = { f: k, n, d, g, bud, inf, t: 4, ...(k === 'police' ? { go: s => { s.cap.trust = clamp(s.cap.trust - 5, 0, 100); } } : {}) };
  }
  const fixCost = (s, k) => ({ bud: FIX[k].bud ? money(s, FIX[k].bud) : 0, inf: FIX[k].inf || 0 });
  function fixStop(s, k) { // почему сейчас нельзя; пусто, если можно
    const m = FIX[k], v = s.fx && s.fx[k], c = fixCost(s, k);
    if (s.out) return 'Решает губернатор';
    if (v && m.tog) return '';
    if (v && m.t) return `Уже действует, осталось кварталов: ${v.left}`;
    if (m.max && v && v.n >= m.max) return 'Уже сделано всё, что можно';
    if (m.can && !m.can(s)) return m.need;
    if (m.once && did(s, 'fix' + k)) return 'В этом квартале уже было';
    if (s.budget < c.bud) return `Не хватает: ${Math.ceil(c.bud - s.budget)} млн`;
    return s.inf < c.inf ? `Не хватает: ${Math.ceil(c.inf - s.inf)} влияния` : '';
  }
  function put(s, k) { const m = FIX[k], v = (s.fx ||= {})[k]; if (v && m.tog) delete s.fx[k]; else if (m.t) s.fx[k] = { n: 1, left: m.t }; else if (m.max || m.tog) s.fx[k] = { n: (v ? v.n : 0) + 1 }; }
  function fixIt(s, k) {
    if (fixStop(s, k)) return false;
    const m = FIX[k], c = fixCost(s, k), off = m.tog && G.fx(s, k);
    put(s, k);
    if (!off) { s.budget -= c.bud; s.inf -= c.inf; if (m.get) s.budget += money(s, m.get); if (m.g) bump(s, m.g); if (m.go) m.go(s); s.did['fix' + k] = abs(s); }
    G.calc(s); return true;
  }
  // Что изменит решение: тот же расчёт на копии. Возвращает [без него, с ним].
  const GAUGE = { jam: c => c.jam, crime: c => c.crimeTo, river: c => Math.min(100, c.dirt), homes: c => c.housing, jobs: c => c.unemp * 100, hands: c => c.jobs - c.work };
  function gauge(s, f, change) {
    const at = x => { const c = G.calc(x); return GAUGE[f] ? GAUGE[f](c) : c.sv[f].have; }, copy = () => ({ ...s, fx: { ...(s.fx || {}) }, laws: [...s.laws], did: { ...s.did }, cap: { ...s.cap }, g: { ...s.g }, ents: s.ents.map(e => ({ ...e })) });
    const y = copy(); change(y); return [at(copy()), at(y)];
  }
  const fixGauge = (s, k) => gauge(s, FIX[k].f, x => { put(x, k); if (k === 'filter') FIX.filter.go(x); });

  // ---------- команда: в большом городе одному за всем не уследить ----------
  // Оба честные: делают то, что обещано, и всё записывают. Влияние, законы, долги и сделки остаются игроку.
  const TEAM = {
    eng: { n: 'Главный инженер', d: 'Сам строит и чинит то, чего городу не хватает, начиная с худшего', pay: 1.2 },
    desk: { n: 'Помощник', d: 'Сам отвечает на обычные просьбы. Важное и спорное несёт тебе', pay: .8 },
  };
  const KEEP = [5, 20, 50], WAY = { kind: 'Навстречу людям', thrift: 'Беречь бюджет' };
  const hired = (s, k) => !!(s.team && s.team[k]);
  function hire(s, k) { const t = s.team ||= { log: [] }; if (t[k]) delete t[k]; else t[k] = k === 'eng' ? { keep: 1 } : { way: 'kind' }; G.calc(s); return true; }
  const note = (s, k, t) => { s.team.log.unshift({ q: abs(s), k, t }); s.team.log.length = Math.min(s.team.log.length, 24); };
  const spare = s => money(s, KEEP[hired(s, 'eng') ? s.team.eng.keep : 0]); // эти деньги команда не трогает
  const WORK = { homes: ['homes', ['dorm']], jobs: ['biz', ['market']], crime: ['police', ['clubs', 'cams']], river: ['clean', ['filter']], jam: ['ring', ['lights', 'lanes']] };
  function raise(x, k) { // будто стройка уже закончена
    if (k === 'ring') { x.ring++; return; } const i = x.t.indexOf(0); if (i < 0) return; x.t[i] = G.PROJ[k].t; if (k === 'homes') x.lv[i] = G.seats(x) / 260;
  }
  function worth(s, change) { // насколько хорош город после решения: проблемы и доход
    const x = { ...s, t: s.t.slice(), lv: s.lv.slice(), fx: { ...(s.fx || {}) }, did: { ...s.did }, cap: { ...s.cap }, g: { ...s.g }, ents: s.ents.map(e => ({ ...e })) };
    for (const p of s.sites) raise(x, p.k); if (change) change(x); const c = G.calc(x); x.river = Math.min(100, c.dirt); x.crime = c.crimeTo;
    return -G.blockers(x).reduce((a, b) => a + Math.min(1, b.v), 0) + (c.income - c.spend) / G.scale(s) * .1;
  }
  function plan(s) { // самое полезное на каждый рубль: { b проблема, k стройка или fix мера, cost, ok хватает ли денег }
    const was = worth(s); let best = null;
    for (const b of G.blockers(s)) for (const w of b.serv ? [b.k, ['ext_' + b.k]] : WORK[b.k] || []) for (const k of [w].flat()) {
      const m = Array.isArray(w) && FIX[k], v = m && s.fx && s.fx[k], cost = m ? fixCost(s, k).bud : G.cost(s, k);
      if (m ? (m.max && v && v.n >= m.max) || (m.can && !m.can(s)) : (k === 'ring' && s.ring >= 2) || (k === 'biz' && G.bizFull(s)) || s.team.eng.no === k || s.sites.some(p => p.k === k)) continue;
      const got = (worth(s, x => { if (!m) raise(x, k); else { put(x, k); if (k === 'filter') m.go(x); } }) - was) / cost;
      if (got > 0 && (!best || got > best.got)) best = { b, cost, got, ...(m ? { fix: k } : { k }) };
    }
    return best && { ...best, ok: s.budget - best.cost >= spare(s) }; // цена до скидки: запас на случай, если торг сорвётся
  }
  const cheap = c => Math.round(c * .85); // инженер торгуется с подрядчиками
  function engineer(s) {
    if (s.out || !hired(s, 'eng') || left(s) <= 2) return; const p = plan(s), e = s.team.eng; e.next = p && !p.ok ? { b: p.b.k, n: p.fix ? FIX[p.fix].n.replace('Расширить: ', 'Расширение: ') : G.PROJ[p.k].n, cost: cheap(p.cost) } : null; if (!p || !p.ok) { e.no = null; return; }
    let ok; if (p.fix) ok = fixIt(s, p.fix); else if (p.k === 'ring') ok = G.build(s, 'ring', 0, 0); else if (G.PROJ[p.k].serv) ok = G.serve(s, p.k); else { const l = G.bestLot(s, p.k); ok = !!l && G.build(s, p.k, l.x, l.y); }
    if (ok) { e.no = null; s.budget += p.cost - cheap(p.cost); note(s, 'eng', `${p.fix ? FIX[p.fix].n.replace('Расширить: ', 'Расширение: ') : 'Стройка: ' + G.PROJ[p.k].n.toLowerCase()}, ${cheap(p.cost)} млн`); } else e.no = p.k || null; // места нет: в следующий раз взять другое
  }
  const MINOR = ['tax', 'layoff', 'land', 'river', 'school', 'dark', 'cold', 'fire', 'gang', 'gear', 'poor', 'kids', 'champ', 'back', 'wages', 'wageDue', 'jam', 'strike', 'fest', 'flood', 'dacha', 'woods', 'quarter', 'quarterDue'];
  function clerk(s, a) { // ответить на просьбу за игрока; false, если это решать ему
    if (s.out || !hired(s, 'desk') || !MINOR.includes(a.id)) return false;
    const thrift = s.team.desk.way === 'thrift', v = G.view(s, a);
    const L = v.opts.map((o, i) => { const f = o.e, g = Object.entries(f.g || {}).reduce((q, [k, x]) => q + x * G.GROUPS[k].k, 0) + (f.mood || 0) * .06 + (f.ds ? f.ds[1] * .3 : 0);
      return { o, i, g, no: f.folk || f.komp > 0 || f.owe || f.fund || (f.inf < 0 && s.inf + f.inf < 30) || f.press > 0 || (f.later && f.later[1] !== 'champ') || (f.bud < 0 && s.budget + f.bud < spare(s)), v: g * (thrift ? 1 : 2) + (f.bud || 0) / G.scale(s) * (thrift ? .5 : .12) + (f.inf || 0) * .1 }; }).filter(x => !x.no).sort((x, y) => y.v - x.v), b = L[0];
    if (!b || b.g < (thrift ? -2.5 : -1)) { a.up = true; return false; }
    G.decide(s, a.uid, b.i); note(s, 'desk', `${v.n}${v.e ? ` (${v.e.who})` : ''}: ${b.o.n.toLowerCase()}${b.o.e.bud ? `, ${b.o.e.bud > 0 ? '+' : '−'}${Math.abs(b.o.e.bud)} млн` : ''}`); return true;
  }

  // ---------- что меняется от срока к сроку ----------
  const PERKS = {
    law4: { n: 'Четвёртый закон', d: 'Одновременно могут действовать 4 закона, а не 3' }, order: { n: 'Городской заказ', d: 'Все стройки на 12% дешевле' },
    voice: { n: 'Прямая линия', d: 'Плюс 6 влияния каждый квартал' }, trust: { n: 'Человек в столице', d: 'Доверие столицы само растёт каждый квартал' },
    word: { n: 'Репутация', d: 'Хозяева заметно чаще держат слово' }, paper: { n: 'Своя газета', d: 'Соперник набирает силу на четверть медленнее' }, tax: { n: 'Казначейство', d: 'Налоги с зарплат собираются полнее, на 10% больше' },
  };
  const TWISTS = {
    dry: { n: 'Засушливые годы', d: 'Воды городу нужно почти на треть больше' }, dear: { n: 'Всё дорожает', d: 'Стройки на 20% дороже, зато магазины и деловые кварталы платят больше' },
    wave: { n: 'Молодёжь едет в город', d: 'Жителей прибывает быстрее, но на улицах неспокойно' }, neigh: { n: 'Соседний город переманивает', d: 'Люди уезжают охотнее, зато у предприятий много заказов' }, crisis: { n: 'Трудные времена', d: 'Предприятиям тяжело, зато стройки на 18% дешевле' },
  };
  // Программа: v сейчас, goal чего обещаешь, w насколько уместно, up больше — лучше.
  const R0 = Math.round, AIMS = {
    pop: { n: 'Вырасти', t: g => `Жителей станет ${fmt(g)}`, v: s => s.pop, goal: s => Math.ceil(s.pop * 1.13 / 500) * 500, up: true, w: () => 2 },
    mark: { n: 'Построить', t: (g, id) => `${G.PROJ[id].n} откроется до выборов`, v: (s, id) => G.has(s, id) ? 1 : 0, goal: () => 1, up: true, w: s => marksOpen(s).length ? 4 : 0 },
    land: { n: 'Освоить новую землю', t: g => `Город освоит новых земель: ${g}`, v: s => (s.lands || []).length, goal: s => (s.lands || []).length + 1, up: true, w: s => landsOpen(s).length ? 4 : 0 },
    unemp: { n: 'Работа для всех', t: g => `Без работы не больше ${g}%`, v: s => R0(s.c.unemp * 100), goal: s => Math.max(4, R0(s.c.unemp * 60)), w: s => s.c.unemp > .07 ? 2 : 0 },
    river: { n: 'Чистая река', t: g => `Грязи в реке не больше ${g} из 100`, v: s => R0(s.river), goal: s => Math.max(30, R0(s.river * .7)), w: s => s.river > 42 ? 1.5 : 0 },
    jam: { n: 'Город без пробок', t: g => `Пробки не больше ${g} из 100`, v: s => R0(s.c.jam), goal: s => Math.max(22, R0(s.c.jam * .7)), w: s => s.c.jam > 32 ? 1.5 : 0 },
    crime: { n: 'Тихие улицы', t: g => `Преступность не больше ${g} из 100`, v: s => R0(s.crime), goal: s => Math.max(14, R0(s.crime * .75)), w: s => s.crime > 20 ? 1.5 : 0 },
    all: { n: 'Никого не забыть', t: g => `Каждая группа ставит тебе не меньше ${g}`, v: s => R0(Math.min(...Object.values(s.g))), goal: s => Math.min(50, R0(Math.min(...Object.values(s.g))) + 8), up: true, w: s => Math.min(...Object.values(s.g)) < 44 ? 1.5 : 0 },
    save: { n: 'Полная казна', t: g => `В бюджете к выборам не меньше ${g} млн`, v: s => R0(s.budget), goal: s => R0(Math.max(money(s, 50), s.budget + money(s, 20))), up: true, w: () => .7 },
  };
  const landsOpen = s => Object.keys(G.LANDS).filter(k => !G.landStop(s, k)), marksOpen = s => G.MK.filter(k => !G.markStop(s, k));
  function draw3(s, L, n) { const out = []; L = L.filter(x => x[1] > 0); while (out.length < n && L.length) { let r = rnd(s) * L.reduce((a, x) => a + x[1], 0), i = L.findIndex(x => (r -= x[1]) <= 0); out.push(L.splice(Math.max(0, i), 1)[0][0]); } return out; }
  function newTerm(s) { // новый срок: новые обстоятельства, право на выбор и программа
    s.aim = null; s.twist = draw3(s, Object.keys(TWISTS).map(k => [k, k === s.twist ? 0 : 1]), 1)[0];
    s.offer = { perks: draw3(s, Object.keys(PERKS).map(k => [k, G.perk(s, k) ? 0 : 1]), 3), aims: draw3(s, Object.keys(AIMS).map(k => [k, AIMS[k].w(s)]), 3).map(k => { const id = k === 'mark' ? pick(s, marksOpen(s)) : undefined; return { k, id, from: AIMS[k].v(s, id), goal: AIMS[k].goal(s) }; }) }; G.calc(s);
  }
  function choose(s, what, i) {
    const o = s.offer; if (!o) return false;
    if (what === 'perk') { const k = o.perks[i]; if (!k) return false; (s.perks ||= []).push(k); o.perks = []; if (k === 'word') for (const e of s.ents) e.honest = Math.min(.95, e.honest + .2); }
    else { if (!o.aims[i]) return false; s.aim = o.aims[i]; o.aims = []; }
    if (!o.perks.length && !o.aims.length) s.offer = null; G.calc(s); return true;
  }
  function aimNow(s) { const a = s.aim; if (!a) return null; const A = AIMS[a.k], now = A.v(s, a.id), ok = A.up ? now >= a.goal : now <= a.goal, site = a.id && s.sites.find(p => p.k === a.id);
    return { n: a.k === 'mark' ? `Построить: ${G.PROJ[a.id].n.toLowerCase()}` : A.n, t: A.t(a.goal, a.id), now: a.k === 'mark' ? ok ? 'открыто' : site ? `ещё недель: ${site.w}` : 'не начато' : fmt(now), goal: a.k === 'mark' ? '' : fmt(a.goal), up: !!A.up, ok, part: ok ? 1 : site ? .5 : clamp((now - a.from) / (a.goal - a.from || 1), 0, 1) }; }
  const aimVote = s => { const a = aimNow(s); return !a ? 0 : a.ok ? 6 : (-4 + 6 * a.part) * Math.min(1, s.q / 12); };
  function reckon(s) { const a = aimNow(s); if (!a) return; (s.deeds ||= []).push({ term: s.term, n: a.n, ok: a.ok }); if (a.ok) { s.kept = (s.kept || 0) + 1; s.budget += money(s, 25); s.inf = clamp(s.inf + 15, 0, 100); } }
  function climb(s) { // новая ступень города
    const first = s.rank == null; s.rank ||= 0; const was = s.rank; while (G.RANKS[s.rank + 1] && s.pop >= G.RANKS[s.rank + 1].pop) s.rank++;
    if (s.rank === was) return; s.rankUp = first ? 'old' : 'new'; if (!first && !s.out) s.budget += money(s, 20); say(s, `${G.RANKS[s.rank].n}: жителей уже ${fmt(G.RANKS[s.rank].pop)}`, 'good');
  }

  // Чем платить за стройку: сразу, частями или пополам с хозяином завода.
  const rich = s => s.ents.filter(e => e.open && !e.city && e.kind !== 'force' && e.mood > -20).sort((a, b) => b.mood - a.mood)[0];
  const PAY = {
    now: { n: 'Сразу', d: () => 'Вся цена из бюджета', part: 1, no: () => '' },
    parts: { n: 'Частями', d: () => 'Четверть сейчас, остальное за полтора года. Выйдет дороже на 15%', part: .25, no: s => (s.loans || []).filter(l => l.k).length >= 3 ? 'Уже три стройки в рассрочку, больше не дают' : '' },
    half: { n: 'Пополам', d: s => { const e = rich(s); return e ? `Половину заплатит ${e.who}, а ты останешься в долгу. Раз в год` : ''; }, part: .5, no: s => !rich(s) ? 'Никто из хозяев не хочет помогать' : abs(s) - s.halfQ < 4 ? 'Хозяева помогают раз в год' : '' },
  };
  const price = (s, k, how = 'now') => Math.ceil(G.cost(s, k) * PAY[how].part);
  const SETS = { rival: RIVAL, out: OUT, purse: PURSE };
  const did = (s, k) => s.did[k] === abs(s), allowed = (s, set, k) => { const m = SETS[set][k]; return (set === 'out') === !!s.out && m.can(s) && !(m.once && did(s, set + k)); };
  function move(s, set, k) { if (!allowed(s, set, k)) return false; s.did[set + k] = abs(s); SETS[set][k].go(s); G.calc(s); return true; }
  function meetIn(s, d) { if (s.inf < 6 || did(s, 'ds' + d)) return false; s.inf -= 6; s.did['ds' + d] = abs(s); s.ds[d] = clamp((s.ds[d] || 0) + 5, -14, 14); return true; }

  // ---------- ход времени ----------
  function dawn(s) { // начало квартала
    if (s.out) return;
    const c = s.cap; c.next = Math.min(c.next, s.q + 3); // после выборов кварталы считаются заново
    if (c.task && c.task.due <= s.q) { add(s, 'capDue', undefined, c.task); c.task = null; c.next = s.q + 2; }
    else if (!c.task && (!s.guide || G.know(s, 'cap')) && s.q >= c.next && left(s) > 2 && !s.inbox.some(a => a.id === 'capTask' || a.id === 'capDue')) { const L = Object.keys(QUOTA).filter(k => k !== c.last), w = L.map(k => QUOTA[k].w(s)); let r = rnd(s) * w.reduce((a, b) => a + b, 0), k = L[0]; for (let i = 0; i < L.length; i++) if ((r -= w[i]) <= 0) { k = L[i]; break; } c.last = k; c.next = s.q + 3; add(s, 'capTask', undefined, { k, goal: QUOTA[k].goal(QUOTA[k].v(s)) }); }
    if (left(s) === 3 && s.rival.state === 'deputy' && s.rival.mood < 8) quit(s, 'перед выборами захотелось большего');
    if (left(s) === 2 && foe(s)) add(s, 'debate');
  }
  function weekly(s) {
    climb(s);
    if (s.week % 2) engineer(s);
    for (const e of s.ents) if (e.side && e.mood > 18) { e.side = false; say(s, `${e.who} больше не платит сопернику`, 'good'); }
    s.rivals = s.ents.filter(e => e.open && !e.city && (e.side || e.mood < -35)).length;
    const r = s.rival;
    if (!s.out) { const goal = 17 + sore(s) * 42 + s.rivals * 6 + Math.max(0, 52 - rating(s)) * .8 + Math.max(0, 40 - s.cap.trust) * .4 - (r.truce ? 14 : 0); r.str = clamp(r.str + ((r.state === 'deputy' ? goal * .5 : goal) - r.str) * (G.perk(s, 'paper') && goal > r.str ? .0165 : .022), 5, 95); }
    else if (s.week % G.QW === 2 || s.week % G.QW === 7) govern(s);
  }
  function dusk(s) { // конец квартала
    for (const k in s.fx || {}) if (s.fx[k].left && --s.fx[k].left <= 0) { delete s.fx[k]; if (FIX[k]) say(s, `Закончилось: ${FIX[k].n.toLowerCase()}`, ''); }
    if (s.loans) { for (const l of s.loans) l.n--; if (s.loans.some(l => l.n <= 0)) say(s, s.loans.some(l => l.n <= 0 && !l.k) ? 'Кредит выплачен' : 'Рассрочка выплачена', 'good'); s.loans = s.loans.filter(l => l.n > 0); }
    for (const k in s.ds) s.ds[k] *= .9;
    if (s.out) { s.out.age++; return; }
    const r = s.rival, c = s.cap; if (r.truce) r.truce--;
    if (r.state === 'deputy') { bump(s, { [who(s).good]: 2 }); r.mood -= sore(s) * 9 - 2; if (r.mood < -25) quit(s, 'ничего не меняется'); }
    if (G.perk(s, 'trust')) c.trust = Math.min(100, c.trust + 2);
    if (c.trust > 60) s.budget += money(s, 3);
  }
  function ballot(s) {
    const D = Object.values(G.districts(s)), local = D.reduce((a, d) => a + d.share * d.local, 0);
    if (s.out) return [['У власти всегда фора', -11], ['Недовольство губернатором', clamp((46 - rating(s)) * .6, -14, 11)], ['Твоя кампания', s.camp > 0 ? 17 * (1 - Math.exp(-s.camp / 16)) : s.camp], ['Твоя работа в районах', D.reduce((a, d) => a + d.share * d.b, 0) * .9], ['Союзники', Math.min(8, s.allies)], ['Известные грехи', -Math.min(8, s.komp * .6)]];
    return [['Настроения групп', (rating(s) - 43.5) * 1.15], ['Районы', local * .6], ['Кампания', s.camp], ...(s.aim ? [['Твоя программа', aimVote(s)]] : []), ['Союзники', Math.min(8, s.allies)], [s.rival.state === 'free' ? `Соперник: ${s.rival.n}` : 'Сильного соперника нет', s.rival.state === 'free' ? -(s.rival.str - 38) * .24 : 3], ['Обиженные хозяева', -2.5 * s.rivals], ['Столица', clamp((s.cap.trust - 50) * .1, -4, 4)], ['Известные грехи', -Math.min(8, s.komp * .7)]];
  }

  function drama(s) { // добавляет людей и новой, и старой партии
    s.t0 ??= (s.term - 1) * G.TERM; s.row ??= s.term - 1; s.ds ??= {}; s.did ??= {}; s.paper ??= 0; s.out ??= null;
    s.cap ??= { trust: 50, task: null, next: Math.max(2, s.q + 1), last: null, fake: 0 }; if (!s.rival) challenger(s);
    for (const L of [s.deals, s.debts]) for (const x of L) if (x.due > s.q + 6) x.due = s.q + 2;
    for (const m of Object.values(s.mem)) m.a ??= m.q + (m.term - 1) * G.TERM;
    s.v = 3;
  }
  const make = G.new, old = G.equip;
  G.new = (seed, way) => { const s = make(seed, way); drama(s); return s; };
  G.equip = s => { if (s.v === 1) old(s); drama(s); G.calc(s); };
  for (const k of ['build', 'serve', 'setLaw', 'setTax', 'zone', 'hurry', 'pr']) { const f = G[k]; G[k] = (s, ...a) => s.out && !ai ? false : f(s, ...a); } // в оппозиции кабинет чужой
  { const build = G.build;
    G.build = (s, k, x, y, how = 'now') => {
      if (how === 'now' || (s.out && !ai)) return build(s, k, x, y);
      const full = G.cost(s, k), now = price(s, k, how), had = s.budget; if (PAY[how].no(s) || had < now) return false;
      s.budget = Math.max(had, full); const ok = build(s, k, x, y); s.budget = ok ? had - now : had; if (!ok) return false;
      if (how === 'parts') (s.loans ||= []).push({ p: Math.round((full * 1.15 - now) / 6 * 10) / 10, n: 6, k });
      else { const e = rich(s); s.halfQ = abs(s); e.mood = clamp(e.mood + 4, -100, 100); G.owe(s, e.id, G.PROJ[k].cost > 30 ? 2 : 1); say(s, `Половину стройки оплатил ${e.n}. Ты в долгу`, ''); }
      G.calc(s); return true;
    };
    G.serve = (s, k, d, how) => { if (s.out && !ai) return false; const p = G.autoLot(s, k, d); return !!p && G.build(s, k, p.x, p.y, how); };
  }
  const ask = G.canAsk, give = G.canGive, deal = G.deal, prop = G.propose;
  G.canAsk = (s, e, k) => ask(s, e, k) && (!s.out || k === 'fund' || k === 'vote'); G.canGive = (s, e, k) => give(s, e, k) && (!s.out || k === 'owe');
  G.deal = (s, k, id) => s.out && k !== 'meet' ? false : deal(s, k, id); G.propose = (s, id, a, g) => G.canAsk(s, s.ents[id], a) && G.canGive(s, s.ents[id], g) ? prop(s, id, a, g) : null;
  Object.assign(G, { PERKS, TWISTS, AIMS, marksOpen, landsOpen, newTerm, choose, aimNow, climb, TEAM, KEEP, WAY, MINOR, hired, hire, plan, clerk, FIX, fixCost, fixStop, fixIt, fixGauge, gauge, PAY, price, PURSE, CAST, RIVAL, OUT, CAP, riv, foe, sore, who, quota, move, allowed, meetIn, gloom, lackIn, did, oppose, triumph, dawn, weekly, dusk, ballot, abs });
})();

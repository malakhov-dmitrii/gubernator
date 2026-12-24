// Обучение на экране: одна подсказка за раз, лишнее спрятано, нужная кнопка светится. Подключается последним.
{
  const FLAG = 'gubernator.guided', flag = () => { try { return !!localStorage.getItem(FLAG); } catch { return true; } }, mark = () => { try { localStorage.setItem(FLAG, '1'); } catch {} };
  // к какому разделу относится окно
  const SEC = { over: 'city', build: 'city', serv: 'city', block: 'city', cell: 'city', zone: 'city', me: 'me', nums: 'me', deals: 'deals', ent: 'deals', laws: 'laws', purse: 'purse', folk: 'folk', man: 'folk', roads: 'roads', dist: 'dist', distr: 'dist', cap: 'cap', rival: 'rival', team: 'team', goals: 'goals', lands: 'goals', land: 'goals' };
  const sec = m => m.k === 'block' && m.id === 'jam' ? 'roads' : SEC[m.k];
  const NOTE = {
    city: 'Красное мешает городу расти. Нажми на строку и увидишь, чем помочь.',
    me: 'Здесь видно, кто за тебя, кто против и почему.',
    deals: 'Выбери хозяина: попроси об услуге и предложи что-то взамен.',
    laws: 'Закон действует на весь город сразу. Кому-то он понравится, кому-то нет.',
    purse: 'Откуда приходят деньги города и на что уходят.',
    folk: 'Эти люди помнят, что ты им ответил, и вернутся через годы.',
    roads: 'Пробки можно убрать по-разному: от дешёвых мер до объездной.',
    dist: 'Каждый район голосует по-своему. Нажми на район, чтобы узнать, чего там не хватает.',
    cap: 'Столица даёт задания и деньги, а потом спрашивает.',
    rival: 'Он идёт на те же выборы. Чем хуже дела в городе, тем он сильнее.',
    team: 'Инженер сам строит нужное, помощник отвечает на мелкие просьбы.',
    goals: 'Большие стройки и новые земли. Они открываются, когда город растёт.'
  };
  const go = m => () => { G.guidePass(s); show(m); };
  const ok = () => { G.guidePass(s); save(); hud(); };
  const lot = () => s.sites.find(p => p.k === 'homes');
  const TIP = {
    home: () => ['homes', 'Людям негде жить', 'Начни с этого: построй жилой квартал', 'Построить', () => show({ k: 'place', id: 'homes' })],
    time: () => ['build', 'Стройка началась', 'Время стоит. Запусти его, и квартал вырастет', 'Запустить', () => { spd = 1; hud(); }],
    votes: () => ['flag', `За тебя ${num(forecast())}% голосов`, 'Довольные люди голосуют за тебя. На выборах нужно 50%', 'Понятно', ok],
    city: () => ['build', 'Открылся раздел «Город»', 'Там видно, чего ещё не хватает людям', 'Открыть', go({ k: 'over' })],
    inf: () => ['star', 'Открылось влияние', 'Им уговаривают и продавливают решения. Копится само, быстрее, когда люди довольны', 'Понятно', ok],
    me: () => ['flag', 'Открылся штаб', 'Это твои деньги на выборы, отдельно от бюджета города', 'Кто за меня', go({ k: 'me' })],
    deals: () => ['deals', 'Открылись сделки', 'Хозяин завода может помочь, если дать что-то взамен', 'С кем', go({ k: 'deals' })],
    laws: () => ['laws', 'Открылись законы и налоги', 'Закон меняет весь город сразу и стоит влияния', 'Посмотреть', go({ k: 'laws' })],
    folk: () => ['homes', 'Жители тебя запоминают', 'Кто они и что между вами было', 'Посмотреть', go({ k: 'folk' })],
    roads: () => ['jam', 'Открылись дороги', 'Город растёт, скоро появятся пробки', 'Посмотреть', go({ k: 'roads' })],
    dist: () => ['flag', 'Открылись районы', 'Где-то тебя любят, где-то злятся', 'Посмотреть', go({ k: 'dist' })],
    cap: () => ['flag', 'Столица обратила внимание', 'Скоро она даст задание и потом спросит', 'Подробнее', go({ k: 'cap' })],
    rival: () => ['out', 'У тебя появился соперник', 'Он готовится к тем же выборам', 'Кто это', go({ k: 'rival' })],
    team: () => ['hands', 'Можно нанять помощников', 'Они возьмут обычные дела на себя', 'Кого', go({ k: 'team' })],
    goals: () => ['star', 'Открылись большие стройки', 'Аэропорт, порт, новые земли: выбери, к чему идти', 'Посмотреть', go({ k: 'goals' })]
  };
  const at = () => G.guideStep(s);
  window.guideHold = () => !!s.guide && (!G.know(s, 'time') || ['time', 'votes', 'city', 'inf'].includes(at())); // ждём игрока

  const tipOld = advice, showOld = show, hudOld = hud; let n = -1;
  advice = () => {
    if (!s.guide || s.phase !== 'play') return tipOld();
    if (s.inbox.length) return tipOld();
    const t = TIP[at()]; if (t) { const [i, name, d, b, f] = t(); return { pic: Art.icon(i, 'tile'), n: name, d, go: b, f }; }
    if (!G.know(s, 'city')) { const p = lot(); return { pic: Art.icon('homes', 'tile good'), n: p ? 'Квартал строится' : 'Квартал готов', d: p ? `Осталось недель: ${p.w}. Можно ускорить время` : 'Люди заселяются', go: spd === 3 ? 'Обычно' : 'Быстрее', f: () => { spd = spd === 3 ? 1 : 3; hud(); } }; }
    return tipOld();
  };
  show = m => {
    if (m && s.guide) { const k = sec(m); if (k && !G.know(s, k)) { if (!G.know(s, 'city')) { const A = advice(); return A && toast(`Сначала это: ${A.n.toLowerCase()}`); } G.learn(s, k); } if (k) (s.guide.seen ||= {})[k] ??= s.week; }
    showOld(m);
  };
  function glow() { // что светится сейчас
    const q = !s.guide ? '' : mode && mode.k === 'place' ? '#put .main' : mode ? '' : { home: '#tip .main', time: '#tip .main,#spd2 button:nth-child(n+2),.spd button:nth-child(n+2)', votes: '#vote2,#ask,#tip .main', city: '#tip .main,[data-sec~=city]', inf: '#res [data-r=inf],#tip .main', me: '#res [data-r=fund],[data-sec~=me],#tip .main', deals: '[data-sec~=deals],#tip .main' }[at()] || (at() && at() !== 'ask' ? '#tip .main' : '');
    const on = q ? [...document.querySelectorAll(q)] : []; for (const e of document.querySelectorAll('.now')) if (!on.includes(e)) e.classList.remove('now'); for (const e of on) e.classList.add('now');
  }
  hud = () => {
    if (s.guide) {
      if (at() === 'time' && spd > 0) G.guidePass(s); if (!G.know(s, 'time') || at() === 'time') spd = 0;
      G.guideTick(s); if (!s.guide) { mark(); toast('Обучение закончено: теперь открыто всё'); save(); }
    }
    const m = s.guide ? s.guide.open.length : 99; if (m !== n) { n = m; for (const k in shown) delete shown[k]; for (const k of ['time', 'ask', 'votes', 'city', 'inf', 'me', 'cap']) document.body.classList.toggle('no-' + k, !G.know(s, k)); }
    hudOld(); glow();
  };
  const all = () => { s.guide = null; mark(); sig = ''; save(); hud(); panel(); toast('Открыто всё'); };
  window.guideNote = m => {
    if (!s.guide) return '';
    if (m.k === 'affair') { const a = s.inbox.find(a => a.uid === m.id); return a && a.id === 'yard' ? el('div', { className: 'gnote' }, el('b', {}, 'Первая просьба. '), 'Под ответом видно, кто обрадуется ▲ и кто обидится ▼. Верного ответа нет, решай сам.') : ''; }
    const k = sec(m), w = s.guide.seen && s.guide.seen[k]; return NOTE[k] && w != null && s.week - w < 5 ? el('div', { className: 'gnote' }, NOTE[k], btn({ onclick: all }, 'Открыть всё сразу, без обучения')) : '';
  };

  const begin = way => { dlg.close(); if (s.week || s.q || s.inbox.length) return; if (way) { spd = 0; if (!s.guide) G.guideStart(s); } else { s.guide = null; mark(); spd = 1; G.call(s); } save(); hud(); };
  intro = () => {
    const old = flag(); if (!old && !s.week) { G.guideStart(s); hud(); } // новичок и за окном видит только нужное
    const a = btn({ className: old ? '' : 'main', onclick: () => begin(true) }, old ? 'С обучением' : 'Начать'), b = btn({ className: old ? 'main' : '', onclick: () => begin(false) }, old ? 'Начать' : 'Я уже играл');
    modal('', el('h2', {}, 'Ты губернатор'), el('p', { className: 'say' }, 'Через четыре года выборы. Чтобы остаться, нужно набрать 50% голосов.'),
      el('p', {}, old ? 'Город растёт сам. Ты убираешь то, что ему мешает, и отвечаешь на просьбы.' : 'Начнём с одного дела. Остальное откроется постепенно, по ходу игры.'),
      el('div', { className: 'acts' }, old ? [b, a] : [a, b], old ? btn({ onclick: () => pickDlg() }, 'Другое начало') : ''));
  };
  // Кто начал до обучения и только осматривается, тому предлагаем начать с ним.
  window.guideOffer = () => {
    if (s.guide || flag() || dlg.open || s.from || s.term > 1 || s.out || s.week > 39) return;
    modal('', el('h2', {}, 'Появилось обучение'), el('p', {}, 'Игра покажет всё по шагам, начиная с одного дела. Для этого нужна новая партия, а нынешняя останется в сохранённых.'),
      el('div', { className: 'acts' }, btn({ className: 'main', onclick: () => { if (!swapGame(G.new(Math.floor(Math.random() * 1e9)))) return dlg.close(); begin(true); } }, 'Начать с обучением'), btn({ onclick: () => { mark(); dlg.close(); } }, 'Продолжить свою')));
  };
  addEventListener('DOMContentLoaded', () => guideOffer());
  document.head.append(el('style', { textContent: `
.now { animation:now 1.3s ease-in-out infinite; position:relative; z-index:1 } @keyframes now { 0%,100% { box-shadow:0 0 0 0 #f2a90000 } 50% { box-shadow:0 0 0 5px #f2a900b0 } } #vote2.now,#res .now { border-radius:10px }
@media (prefers-reduced-motion:reduce) { .now { box-shadow:0 0 0 4px #f2a900!important } }
.no-ask #bar { display:none!important } .no-time #spd2,.no-time .spd,.no-votes #left { visibility:hidden } .no-votes #res>#vote2,.no-votes #ask,.no-votes #mood,.no-city #block,.no-cap #foes,.no-inf #res>[data-r=inf],.no-me #res>[data-r=fund] { display:none!important }
#bar [hidden] { display:none!important }
.gnote { background:#fff6dd; border-radius:12px; padding:10px 13px; margin:0 52px 12px 0; line-height:1.4 } .gnote button { display:block; border:0; background:none; padding:4px 0 0; min-height:32px; color:var(--dim); font-size:13.5px; text-decoration:underline }` }));
}

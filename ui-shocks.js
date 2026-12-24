// Экран большой беды: признаки, удар, итог. Подключается после основного скрипта и дополняет PANELS и advice().
'use strict';
{
  const D = () => G.SHOCKS[s.shock.k], on = () => !!s.shock?.k, tile = (k, c = '') => Art.icon(k, 'tile ' + c), cost = c => c.bud ? c.bud + ' млн' : c.inf + ' влияния';
  const few = c => s.budget < c.bud ? 'Не хватает денег' : s.inf < c.inf ? 'Не хватает влияния' : '', WHO = { w: 'рабочие', p: 'бюджетники', v: 'деревни', b: 'бизнес' }, names = L => L.map(k => WHO[k]).join(' и ').replace(/^./, c => c.toUpperCase());
  const line = (v, bad) => { const i = el('i'); i.style.width = G.clamp(v, 2, 100) + '%'; i.style.background = bad ? 'var(--bad)' : 'var(--good)'; return el('div', { className: 'bar' }, i); };
  const run = (...a) => () => { if (G.shockAct(s, ...a)) { Sound.play('stamp'); save(); sig = ''; panel(); hud(); } }, box = L => el('div', { className: 'sum two' }, L.map(([n, v, d, bad]) => el('div', {}, n, el('b', { className: bad ? 'bad' : '' }, v), el('span', { className: 'dim' }, d))));
  const pick = (n, d, no, go, right, pressed) => { const b = opt(n, d, !!no, go, right, pressed); if (no) b.append(el('small', { className: 'short' }, no)); return b; };
  const weeksTo = () => Math.max(1, (s.shock.q - s.t0 - s.q) * G.QW - s.week % G.QW), when = () => SEASON[(s.shock.q % 4 + 4) % 4];

  function signs() {
    const h = s.shock, r = G.shockRisk(s), v = G.shockReady(s), rows = D().risk(s).filter(x => Math.round(x[1])).sort((a, b) => b[1] - a[1]);
    return [hero(tile(D().pic, 'big bad'), el('h2', {}, D().n), el('div', { className: 'who' }, `Может прийти: ${when()}, недель до неё ${weeksTo()}`)), el('p', {}, D().sign),
      box([['Вероятность', r + '%', 'что придёт', r > 60], ['Готовность', `${v} из 100`, v < 45 ? 'этого мало' : v < 75 ? 'полегче будет' : 'город готов', v < 45]]), el('p', {}, D().fore(s, v) + '.'),
      el('h3', {}, 'Что сделать'), s.out ? el('p', { className: 'dim' }, `Готовится или нет ${s.rival.n}. Ты сейчас в оппозиции и сможешь помогать людям, когда беда придёт.`) : el('div', { className: 'opts' },
        Object.entries(D().prep).map(([k, x]) => { const c = G.shockPrep(s, k), done = h.prep.includes(k); return pick(x.n, done ? 'Сделано' : `${x.d}. Готовность +${x.v}`, done ? '' : few(c), run('prep', k), done ? '✓' : cost(c), done); }),
        pick(D().show, h.show ? 'Сюжет вышел' : 'Рабочие и бюджетники это оценят. Если беда придёт к неготовому городу, припомнят', h.show ? '' : s.fund < G.money(s, 1) ? 'В штабе пусто' : '', run('show'), h.show ? '✓' : `${G.money(s, 1)} млн из штаба`, !!h.show),
        pick('Рискнуть и ждать', `Шанс, что обойдётся, ${100 - r}%. Деньги останутся в бюджете`, '', () => show(null))),
      el('h3', {}, 'Из чего готовность'), ...G.shockRows(s).map(x => el('div', { className: 'item' }, el('div', { className: 'row' }, el('span', {}, x.n), el('b', {}, `${num(x.v)} из ${x.max}`)), el('div', { className: 'dim' }, x.t), line(x.v / x.max * 100, x.v / x.max < .5))),
      el('h3', {}, 'Из чего вероятность'), ...rows.map(([n, x]) => el('div', { className: 'item row' }, el('span', {}, n), el('b', { className: x > 0 ? 'bad' : 'good' }, sign(x) + '%')))];
  }
  function hit() {
    const h = s.shock, L = G.shockLeft(s), c = G.shockBuy(s), b = D().buy, wait = s.inbox.find(a => a.id.startsWith('woe'));
    return [hero(tile(D().pic, 'big bad'), el('h2', {}, D().hot), el('div', { className: 'who' }, `Осталось недель: ${L} из 26`)), line((26 - L) / 26 * 100), el('p', { className: 'say' }, D().todo(s, h) + '.'),
      box(D().rows(s, h)), el('div', { className: 'item' }, el('div', { className: 'row' }, el('span', {}, 'Урон городу'), el('b', { className: G.shockTone(h.loss) }, `${num(h.loss)} из 100`)), line(h.loss, h.loss >= 25), el('div', { className: 'dim' }, h.loss < 25 ? 'До 25 люди скажут, что город выстоял' : h.loss < 50 ? 'До 50 обошлось дорого, дальше начнут искать виноватых' : 'Больше 50: запомнят до выборов. Удержи хотя бы то, что осталось')),
      wait ? el('div', { className: 'opts' }, withPic(picOf(wait, G.view(s, wait)), opt(G.view(s, wait).n, 'Ждёт твоего ответа', false, () => show({ k: 'affair', id: wait.uid }), `${wait.ttl} нед.`))) : '',
      ...(s.out ? [el('p', { className: 'dim' }, `Силами города распоряжается ${s.rival.n}. Твоя работа в этой беде пойдёт в кампанию, а его ошибки люди припомнят ему.`)] : [
        el('h3', {}, D().dialN), el('p', { className: 'why' }, `Менять можно когда угодно. ${D().dialAt}.`), el('div', { className: 'opts' }, Object.entries(D().dial).map(([k, x]) => opt(x.n, x.d, false, run('dial', k), '', h.dial === k))),
        el('h3', {}, 'Помочь прямо сейчас'), el('div', { className: 'opts' }, pick(b.n, `${b.d}. Осталось раз: ${4 - h.bought}, каждый следующий дороже`, h.bought >= 4 ? 'Больше взять негде' : few(c), run('buy'), h.bought >= 4 ? '' : cost(c)))]),
      s.out ? '' : el('p', { className: 'dim' }, `К удару город был готов на ${h.r} из 100. Обычные дела подождут, пока беда не кончится.`)];
  }
  function after() {
    const m = s.shocks[0], v = G.shockScore(s);
    return [hero(tile(D().pic, 'big ' + (m.loss < 50 ? 'good' : 'bad')), el('h2', {}, D().done), el('div', { className: 'who' }, `${G.shockWord(m.loss)}. Урон ${m.loss} из 100`)), el('p', { className: 'say' }, `${m.left}.`),
      box([['Готовность', `${m.r} из 100`, 'к началу удара', m.r < 45], ...(m.gone ? [['Потери', num(m.gone), 'жителей меньше', true]] : []), ...(m.homes ? [['Домов нет', num(m.homes), 'остались пустыри', true]] : []), ['На выборах', v ? `${v[1] > 0 ? '+' : ''}${G.fmt(v[1])}%` : '0%', 'сейчас, потом забудется', v && v[1] < 0]]),
      el('h3', {}, 'Кто что запомнил'), m.thank.length ? el('div', { className: 'item good' }, `${names(m.thank)} благодарны ${m.me ? 'тебе' : 'власти'}`) : '', m.blame.length ? el('div', { className: 'item bad' }, `${names(m.blame)} винят ${m.me ? 'тебя' : 'губернатора'}: им досталось больше всех`) : '', !m.thank.length && !m.blame.length ? el('div', { className: 'item' }, 'Город перевёл дух и вернулся к делам') : '',
      m.show && m.r < 50 && m.res !== 'held' ? el('div', { className: 'item bad' }, 'Съёмку с подготовкой пересылают друг другу до сих пор') : '', m.stole ? el('div', { className: 'item bad' }, 'Ходят слухи, что на беде кто-то заработал') : '', m.spent ? el('div', { className: 'item' }, `На подготовку ушло ${m.spent} млн`) : '',
      ...past(1), el('div', { className: 'acts' }, btn({ className: 'main', onclick: () => { s.shock.seen = 1; save(); show(null); } }, 'Дальше'))];
  }
  const past = from => { const L = (s.shocks || []).slice(from); return L.length ? [el('h3', {}, 'Что помнит город'), ...L.map(m => el('div', { className: 'item ' + (m.res === 'miss' ? '' : G.shockTone(m.loss)) }, `${G.SHOCKS[m.k].n}, ${Math.floor(m.end / 4) + 1}-й год: ${m.res === 'miss' ? 'обошлось' : G.shockWord(m.loss).toLowerCase()}`))] : []; };
  PANELS.shock = () => !on() ? null : ({ signs, hit, after })[s.shock.stage]();

  // Вход с главного экрана: карточка внизу. Во время удара она всегда первая, дела остаются на кнопке «Дела».
  const tip0 = advice, open = () => show({ k: 'shock' });
  advice = () => {
    if (s.phase !== 'play' || !on()) return tip0(); const h = s.shock;
    if (h.stage === 'hit') { const L = G.shockLeft(s); return { pic: tile(D().pic, 'bad'), n: `${D().hot}, ещё ${L} нед.`, d: `Урон ${num(h.loss)} из 100. ${D().todo(s, h).split('. ')[0]}`, go: 'Что делать', f: open }; }
    if (h.stage === 'after' && !h.seen && !s.inbox.length) return { pic: tile(D().pic, s.shocks[0].loss < 50 ? 'good' : 'bad'), n: D().done, d: `${G.shockWord(s.shocks[0].loss)}. Посмотри, что осталось и кто что запомнил`, go: 'Итог', f: open };
    if (h.stage === 'signs' && !s.inbox.length) return { pic: tile(D().pic, 'bad'), n: `Может прийти беда: ${D().n.toLowerCase()}`, d: `Вероятность ${G.shockRisk(s)}%, готовность ${G.shockReady(s)} из 100, недель до неё ${weeksTo()}`, go: 'Готовность', f: open };
    return tip0();
  };
  // Из дела о беде можно заглянуть на её экран и вернуться.
  const affair0 = PANELS.affair; PANELS.affair = () => { const L = affair0(), a = s.inbox.find(a => a.uid === mode.id); return L && a?.id.startsWith('woe') && on() ? [...L, el('div', { className: 'opts' }, el('h3', {}, 'Не уверен?'), opt('Посмотреть, как идут дела', 'Числа, силы и что тебя держит', false, open))] : L; };
  const pic0 = Art.FOR; for (const k of ['woeSign', 'woeOne', 'woeTwo', 'woeVain', 'woeOutOne', 'woeOutTwo']) Object.defineProperty(pic0, k, { get: () => on() ? D().pic : 'fire' }); pic0.woeCap = 'flag'; pic0.woeLaw = 'laws'; pic0.woeThank = 'hands';
}

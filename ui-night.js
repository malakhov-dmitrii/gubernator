// Ночь выборов на экране: карта в темноте, районы сдают протоколы по одному. Расчёт в night.js.
(() => {
  const N = G.night, pc = v => `${N.fmt(v)}%`, tone = x => x > 0 ? 'good' : x < 0 ? 'bad' : 'dim', plus = x => (x > 0 ? '+' : '') + N.fmt(x), one = v => Math.round(v * 10) / 10;
  document.head.append(el('style', { textContent: `
body.night #top,body.night #bar,body.night #tip,body.night #panel,body.night #put,body.night #hint { display:none!important }
#night { position:fixed; inset:0; z-index:2; display:flex; flex-direction:column; justify-content:space-between; align-items:center; gap:10px; padding:calc(8px + env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom)) } #night[hidden] { display:none }
#night .card { width:min(480px,100%); padding:12px 14px; flex:none } #night .low { flex:0 1 auto; overflow:auto; max-height:62%; overscroll-behavior:contain } #night h2 { font-size:20px; margin:0 }
#night .vs { display:flex; align-items:center; gap:10px; margin:6px 0 } #night .vs b { font-size:30px; line-height:1; font-variant-numeric:tabular-nums } #night .vs small { display:block; font-size:13px; color:var(--dim); margin-top:3px } #night .vs>div:last-child { margin-left:auto; text-align:right }
#night .race { height:14px; border-radius:7px; overflow:hidden; display:flex; position:relative; background:#e6e9e8 } #night .ctl { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px } #night .ctl button { min-height:44px; text-align:center }
#night .strip { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; margin-top:12px; font-size:13px; line-height:1.25 } #night .strip>div { background:var(--soft); border-radius:8px; padding:5px 8px; border-left:4px solid #c9cfd1 } #night .strip b { display:block; font-size:15px; font-variant-numeric:tabular-nums }
#night .folk { display:flex; gap:10px; align-items:center; margin-top:10px } #night .folk small { display:block; color:var(--dim) } #night .fx span { white-space:normal } #night .opts { margin-top:10px } #night p { margin:6px 0 } #night .opts button:disabled { opacity:1; background:var(--soft); box-shadow:none } #night .opts button:disabled b { opacity:.55 }
.votes .acts { position:sticky; bottom:-30px; background:var(--paper); margin:12px -4px -30px; padding:12px 4px 30px } .votes details { border-top:1px solid var(--line) } .votes summary { padding:11px 0; min-height:44px; cursor:pointer } .votes summary .row { display:inline-flex; width:calc(100% - 20px) } .votes summary .why { padding-left:16px } .votes details .item { padding:7px 0 7px 16px; font-size:14px }
@media (max-width:760px) { .votes .acts { bottom:-20px; margin-bottom:-20px; padding-bottom:20px } }
@media (max-height:500px) { #night { flex-direction:row; align-items:flex-start } #night .card { width:49% } #night .low { max-height:100% } }` }));
  const top = el('div', { className: 'card' }), low = el('div', { className: 'card low' }), box = el('section', { id: 'night', hidden: true, 'aria-label': 'Ночь выборов' }, top, low);
  document.body.append(box); box.addEventListener('click', e => { if (e.target === box && (st === 'wait' || st === 'in')) t = 1e9; }); // касание карты: дальше

  let cur = null, st = '', t = 0, fast = false, was = null, cells = null, live = null; // cur — чья ночь на экране
  const D = () => cur.D, mine = '#6458d3', rcol = () => s.rival.state === 'deputy' ? '#5d6a76' : G.CAST[s.rival.k].col, side = v => v >= 50 ? mine : rcol();
  const len = () => st === 'wait' ? cur.i === D().length - 1 ? 3.2 : 1.9 : 4.6 + (cur.folk[D()[cur.i - 1].k] ? 1.6 : 0);

  function map() { // посчитанные районы красятся в цвет того, кто в них впереди
    cells ||= [...s.t.keys()].filter(i => s.t[i] >= T.HOUSE && s.t[i] !== T.PLANT).map(i => [i, G.distOf(s, i % G.N, Math.floor(i / G.N))]);
    const C = {}, tags = {}; D().forEach((d, j) => { const on = j < cur.i; if (on) C[d.k] = side(d.v); tags[d.k] = { tag: on ? `${d.n} ${pc(N.shown(d.v))}` : st === 'wait' && j === cur.i ? `${d.n}: считают` : d.n, bg: on ? side(d.v) : '#1c2733c8' }; });
    nightMap = { zones: cells.filter(c => C[c[1]]).map(([i, k]) => [i, C[k]]), tags };
  }
  function see(x, y) { // город посередине между табло и нижней карточкой
    const k = Math.min(vw / 620, 1.1), a = top.getBoundingClientRect(), b = low.getBoundingClientRect(); View.aim({ x, y, k, a: cam.a }, vw, vh); const o = View.plane(vw / 2, vh * (phone() ? .47 : .5)), q = View.plane(vw / 2, a.bottom < b.top ? (a.bottom + b.top) / 2 : vh / 2); look(x + o.x - q.x, y + o.y - q.y, k);
  }
  const clock = () => { const m = 22 * 60 + 40 + cur.i * 47 + (st === 'in' ? 0 : 20); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  function score(v, part) { // табло: пока ничего не посчитано, цифр нет
    const a = el('i'), b = el('i'), sh = v == null ? null : N.shown(v); a.style.cssText = `width:${v ?? 0}%;background:${mine};height:100%`; b.style.cssText = `flex:1;background:${v == null ? '#e6e9e8' : rcol()};height:100%`;
    live.replaceChildren(el('div', { className: 'vs' }, el('div', {}, el('b', { className: v == null ? 'dim' : '', style: v == null ? '' : `color:${mine}` }, v == null ? '—' : pc(sh)), el('small', {}, 'за тебя')), el('div', {}, el('b', { style: `color:${rcol()}` }, v == null ? '—' : pc(one(100 - sh))), el('small', {}, s.rival.state === 'deputy' ? 'против' : s.rival.n))), el('div', { className: 'race' }, a, b),
      el('p', { className: 'dim' }, `Подсчитано ${num(part * 100)}% голосов. Нужно 50%`));
  }
  function head() {
    live = el('div'); const run = st === 'wait' || st === 'in';
    top.replaceChildren(el('div', { className: 'row' }, el('h2', {}, 'Ночь выборов'), el('b', { className: 'dim' }, clock())), live, run || st === 'ask' ? el('div', { className: 'ctl' }, btn({ 'aria-pressed': fast, onclick: () => { fast = !fast; head(); } }, 'Быстрее'), btn({ onclick: () => { if (N.skip(s)) go(); else go(); save(); } }, 'Сразу к итогу')) : '');
    const q = N.score(cur); score(q.v, q.part);
  }
  const strip = () => el('div', { className: 'strip' }, D().map((d, j) => { const on = j < cur.i, e = el('div', {}, d.n, el('b', { className: on ? '' : 'dim' }, on ? pc(N.shown(d.v)) : st === 'wait' && j === cur.i ? 'считают' : 'ждём')); if (on) e.style.borderLeftColor = side(d.v); return e; }));
  const opts = (L, f) => el('div', { className: 'opts' }, L.map((o, i) => { const b = opt(o.n, o.no && o.no.trim() || o.d, !!o.no, () => { f(i); Sound.play('stamp'); save(); go(); }, o.c); if (!i && L.length === 1) b.classList.add('main'); return b; }));
  const face = m => s.rival.state === 'deputy' ? '' : Art.face(s.rival.n, m);

  function draw() {
    head(); map(); const d = st === 'in' ? D()[cur.i - 1] : D()[cur.i];
    if (st === 'intro') { const q = N.shown(cur.base);
      low.replaceChildren(el('h2', {}, 'Участки закрываются'), el('p', {}, `Районы сдадут протоколы по одному. Прогноз штаба: `, el('b', {}, pc(q)), `, нужно 50%.`), el('p', { className: 'dim' }, cur.ev.some(e => e.k === 'rival') ? `${s.rival.n} ${s.out ? 'сидит в кабинете губернатора' : `набрал силу ${num(s.rival.str)} из 100`} и попробует вмешаться в подсчёт.` : 'Вмешаться в подсчёт сегодня некому, решают голоса.'), el('div', { className: 'ctl' }, btn({ onclick: () => { N.skip(s); save(); go(); } }, 'Сразу к итогу'), btn({ className: 'main', onclick: go }, 'Начать подсчёт'))); return; }
    if (st === 'wait') { low.replaceChildren(cur.last ? el('p', {}, el('b', {}, cur.last + '.')) : '', el('div', { className: 'row' }, el('h2', {}, `Считают: ${d.n}`), el('span', { className: 'dim' }, `${num(d.share * 100)}% голосов`)), el('p', { className: 'dim' }, `${num(d.pop)} жителей. ${cur.i === D().length - 1 ? 'Последний протокол.' : `${mainly(d.k)}.`}`), strip()); return; }
    if (st === 'in') { const v = N.shown(d.v), q = N.score(cur), f = cur.folk[d.k], w = d.why.slice(0, -1).filter(x => Math.abs(x[1]) >= .1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3), my = d.why.find(x => /^Тво[ия] /.test(x[0]) && Math.abs(x[1]) >= .1); if (my && !w.includes(my)) w[w.length - 1] = my; w.push(d.why.at(-1));
      low.replaceChildren(el('div', { className: 'row' }, el('h2', {}, `${d.n}: ${pc(v)}`), el('b', { className: v >= 50 ? 'good' : 'bad' }, v >= 50 ? 'за тебя' : 'против')), el('p', { className: 'dim' }, was == null ? 'Первый протокол.' : `Общий счёт: было ${pc(N.shown(was))}, стало ${pc(N.shown(q.v))}.`), el('div', { className: 'fx' }, [...w, ...cur.adj.filter(a => a.d === d.k).map(a => [a.n, one(a.x / d.share)])].map(([n, x]) => el('span', { className: tone(x) }, `${n}: ${plus(x)}`))),
        f ? el('div', { className: 'folk' }, Art.face(f.who, f.side * 40), el('div', {}, `«${f.line}»`, el('small', {}, f.who))) : '', strip()); return; }
    const q = st === 'ask' ? N.ask(s) : N.final(s);
    low.replaceChildren(el('div', { className: 'folk', style: 'margin:0' }, st === 'ask' && q.who || st === 'end' && !q.won ? face(st === 'ask' ? -30 : 40) : '', el('h2', {}, q.n)), cur.last && st === 'end' ? el('p', {}, el('b', {}, cur.last + '.')) : '', el('p', {}, q.t), opts(q.opts, i => st === 'ask' ? N.pick(s, i) : N.close(s, i)), st === 'end' ? strip() : ''); low.scrollTop = 0; Sound.play('call');
  }
  function go() { // следующий шаг ночи по её же записям, поэтому перезагрузка ничего не меняет
    t = 0; if (cur.end) return finish(); st = N.ask(s) ? 'ask' : cur.i < D().length ? 'wait' : 'end';
    let at; if (st === 'wait') { const p = G.DIST[D()[cur.i].k]; at = [(p.x + G.CX * 3) / 4, (p.y + G.CY * 3) / 4]; } else at = [G.CX, G.CY];
    draw(); see(...at);
  }
  function finish() { nightMap = null; cur = null; cells = null; box.hidden = true; document.body.classList.remove('night'); N.fate(s); save(); vote(); }
  window.nightRun = dt => { // зовёт цикл игры каждый кадр, пока фаза won или lost и окон нет
    const n = N.open(s); if (!n || n.end) { cur = n; return n ? finish() : (save(), vote()); }
    if (cur !== n) { cur = n; cells = null; fast = false; was = N.score(n).v; mode = null; panel(); box.hidden = false; document.body.classList.add('night'); toastText = ''; save(); if (n.i || n.ev.some(e => e.done)) go(); else { st = 'intro'; draw(); see(G.CX, G.CY); } }
    if (st !== 'wait' && st !== 'in') return; t += dt * (fast ? 3 : 1);
    if (st === 'in' && t < 1.4 && !calm.matches && t > dt) { const q = N.score(n), k = 1 - (1 - t / 1.4) ** 3; if (was != null) score(was + (q.v - was) * k, q.part); } else if (st === 'in' && live && live.dataset.done !== '1') { const q = N.score(n); score(q.v, q.part); live.dataset.done = '1'; }
    if (t < len()) return;
    if (st === 'wait') { was = N.score(n).v; N.count(s); save(); st = 'in'; t = 0; Sound.play('stamp'); draw(); } else go();
  };
  // Разбор в окне итога: что дальше и почему так вышло по районам.
  window.nightAfter = () => {
    const n = s.night; if (!n || !n.end) return ''; const F = N.fate(s), forced = n.adj.length;
    const pull = [...n.D].sort((a, b) => b.share * (b.v - 50) - a.share * (a.v - 50)), up = pull[0], dn = pull.at(-1), sore = [...dn.why].slice(0, -1).sort((a, b) => a[1] - b[1])[0], said = d => `${d.n}, ${pc(N.shown(d.v))} при ${num(d.share * 100)}% всех голосов`;
    return el('div', {}, el('p', {}, up.v >= 50 ? `Сильнее всего помогли: ${said(up)}. ` : 'Ни один район не набрал половины. ', dn.v < 50 ? `Сильнее всего помешали: ${said(dn)}.${sore[1] < 0 ? ` Главная причина там: ${sore[0][0].toLowerCase() + sore[0].slice(1)} (${plus(sore[1])}).` : ''}` : 'Против не был ни один район.'), forced ? el('p', {}, `Прогноз до ночи был ${pc(N.shown(n.base))}. Ночью изменилось: ${n.adj.map(a => `${a.n.replace('Ночь: ', '')} ${plus(one(a.x))}`).join('; ')}.`) : '', F.length ? [el('h3', {}, 'Что из этого выйдет'), ...F.map(f => el('p', { className: f.bad ? 'bad' : 'good' }, f.t + '.'))] : '',
      el('h3', {}, 'Как голосовали районы'), [...n.D].sort((a, b) => b.v - a.v).map(d => el('details', {}, el('summary', {}, el('span', { className: 'row' }, el('b', {}, d.n, el('span', { className: 'dim', style: 'font-weight:500' }, `, ${num(d.share * 100)}% голосов`)), el('b', { className: d.v >= 50 ? 'good' : 'bad' }, pc(N.shown(d.v))))), [...d.why, ...n.adj.filter(a => a.d === d.k).map(a => [a.n, one(a.x / d.share)])].filter(([, x]) => Math.abs(x) >= .1).map(([w, x]) => el('div', { className: 'row item' }, w, el('b', { className: tone(x) }, plus(x)))))));
  };
})();

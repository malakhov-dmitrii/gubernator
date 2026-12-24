// Экран выбора начала, полка сохранённых партий и цель начала в «Целях». Подключается после основного скрипта.
{
  const SHELF = KEY + '.shelf', DONE = 'gubernator.done', MAX = 12;
  Object.assign(Art.FOR, { pitLeak: 'news', pitLeave: 'hands', pitAfter: 'jobs', resFirst: 'homes', resWinter: 'jobs', resShip: 'river', scLive: 'news', scOwn: 'laws' });
  document.head.append(el('style', { textContent: `
.sg-list { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:14px } .sg-card { padding:0; overflow:hidden; border-radius:16px; display:flex; flex-direction:column; justify-content:flex-start } .sg-card svg,.sg-view svg { display:block; width:100%; height:auto } .sg-card>div { padding:10px 14px 13px } .sg-card b { font-size:17px }
.sg-card p { margin:4px 0 0; line-height:1.35 } .sg-tag { font-size:13px; font-weight:700; border-radius:6px; padding:2px 7px; background:var(--soft); color:var(--dim); white-space:nowrap } .sg-tag.good { background:#e4f3ea; color:var(--good) } .sg-tags { display:flex; flex-wrap:wrap; gap:5px; margin:5px 0 2px }
.sg-view { border-radius:14px; overflow:hidden; margin:0 0 14px } .sg-ul { margin:10px 0 0; padding-left:20px } .sg-ul li { margin:5px 0 } .sg-save { display:grid; grid-template-columns:1fr auto; gap:8px; margin-top:8px } .sg-save button { min-height:52px }
@media (max-width:560px) { .sg-list { grid-template-columns:1fr } }` }));

  // ---------- полка: партия, которую заменяют, всегда ложится сюда раньше, чем появится новая ----------
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const shelf = () => { const L = read(SHELF, []); return Array.isArray(L) ? L.filter(x => x && x.d && x.d.t) : []; };
  const write = L => { try { localStorage.setItem(SHELF, JSON.stringify(L)); return true; } catch { return false; } };
  const empty = d => !d.week && !d.sites.length && !d.laws.length && !d.log.length; // ещё ничего не сделано, терять нечего
  const fail = t => { note = t; toast(t); return false; }; // подпись на карте под окном не видна, поэтому и в окно
  window.shelve = (d, max = MAX) => { if (empty(d)) return true; const L = shelf().filter(x => x.hand || x.d.seed !== d.seed); /* у одной партии на полке одна последняя копия */ if (L.length >= max) return fail('Полка полна: удали одну из сохранённых партий'); if (write([{ id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), at: Date.now(), d }, ...L])) return true; return fail('В браузере нет места: ничего не изменилось. Удали одну из сохранённых партий'); };
  function swap(d, id) { // текущая на полку, выбранная на стол; если новая не записалась, всё возвращается
    const was = s, before = shelf(); if (!window.shelve(was, id ? MAX + 1 : MAX)) return false;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { write(before); return fail('В браузере нет места: ничего не изменилось. Удали одну из сохранённых партий'); }
    if (id) write(shelf().filter(x => x.id !== id || x.hand)); start(d); return true;
  }
  const keep = () => { const L = shelf(); if (L.length >= MAX) return fail(`Сохранено уже ${MAX} партий. Удали одну из них`); if (!write([{ id: Date.now().toString(36), at: Date.now(), hand: 1, d: s }, ...L])) return fail('В браузере нет места. Удали одну из сохранённых партий'); toast(`Сохранено: ${year(s.t0 + s.q).toLowerCase()}`); return true; }; // метка, к которой можно вернуться
  window.swapGame = swap;
  window.passed = k => { const D = read(DONE, {}); if (D[k || 'plain']) return; D[k || 'plain'] = 1; try { localStorage.setItem(DONE, JSON.stringify(D)); } catch {} };

  // ---------- картинки ----------
  const R = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${r ? ` rx="${r}"` : ''}/>`, P = (d, c) => `<path d="${d}" fill="${c}"/>`, O = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const house = (x, y, c = '#fff', t = '#c4593d', k = 1) => R(x, y - 13 * k, 20 * k, 13 * k, c) + P(`M${x - 3 * k} ${y - 13 * k}l${13 * k}-${10 * k} ${13 * k} ${10 * k}z`, t) + R(x + 8 * k, y - 7 * k, 5 * k, 7 * k, '#6b7f8d');
  const flat = (x, y, w, h, c) => { let q = R(x, y - h, w, h, c); for (let j = 6; j < h - 6; j += 9) for (let i = 4; i < w - 5; i += 8) q += R(x + i, y - h + j, 4, 5, (i * 3 + j) % 5 ? '#ffffffb0' : '#ffd166'); return q; };
  const tree = (x, y, k = 1, c = '#3f7a4d') => R(x - 1, y - 6 * k, 2, 6 * k, '#6d5139') + P(`M${x - 7 * k} ${y - 5 * k}l${7 * k}-${17 * k} ${7 * k} ${17 * k}z`, c), ball = (x, y, k = 1) => R(x - 1, y - 9 * k, 2, 9 * k, '#6d5139') + O(x, y - 12 * k, 7 * k, '#5a9a55');
  const VIEW = {
    plain: () => R(0, 0, 320, 120, '#cfe6f2') + O(262, 28, 13, '#ffe08a') + P('M0 70Q70 42 150 66T320 56V120H0z', '#a9cf8e') + P('M0 88Q90 68 180 84T320 78V120H0z', '#86b96c') + P('M196 120Q186 100 214 90T236 76L246 76Q248 90 230 98T226 120z', '#5fa3bd') + [18, 32, 47, 290, 303].map((x, i) => tree(x, 84 - i % 2 * 5, 1 + i % 3 * .15)).join('') + flat(118, 90, 24, 42, '#e9dcc4') + flat(146, 88, 20, 30, '#d9c8b8') + house(78, 98) + house(104, 106, '#fff4dd', '#4f7f9c') + house(60, 108, '#fff', '#4f7f9c') + R(252, 72, 34, 16, '#b9a78f') + R(258, 50, 6, 24, '#c4593d') + ball(180, 102) + ball(150, 110, .9),
    mine: () => R(0, 0, 320, 120, '#cdd5dc') + P('M0 78L46 26 78 58 118 14 170 70 214 34 262 80 320 48V120H0z', '#8193a5') + P('M118 14l-15 17 9-2 6 6 8-7 8 3zM46 26l-13 15 8-2 6 4 9-6z', '#f5f8fa') + P('M0 86Q120 70 320 84V120H0z', '#8f9a72') + P('M190 92l26-46q6-5 12 0l28 46z', '#4b4a50') + P('M236 96l22-34q5-4 10 0l24 34z', '#5b595f') + P('M76 94l14-52h8l14 52h-5l-5-17H86l-5 17z', '#7b3f32') + O(94, 40, 9, '#5a2e26') + O(94, 40, 5, '#cdd5dc') + R(110, 74, 42, 20, '#9d8673') + R(136, 54, 7, 22, '#7b6a5c') + `<path d="M139 50q-4-9 5-13t2-14" stroke="#f1f3f4" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>` + house(18, 106, '#e8e2d4', '#6e6a66') + house(46, 112, '#e8e2d4', '#7b3f32') + house(168, 112, '#e8e2d4', '#6e6a66') + R(214, 105, 42, 11, '#d8a53a', 2) + R(218, 107, 26, 4, '#4b5b68') + O(222, 117, 3, '#333') + O(248, 117, 3, '#333'),
    resort: () => R(0, 0, 320, 120, '#bfe6f5') + O(58, 28, 15, '#ffdc73') + R(0, 58, 320, 62, '#3fa6c4') + P('M0 72q20-5 40 0t40 0 40 0 40 0 40 0V76H0z', '#7cc8dc') + P('M150 120Q176 82 230 74T320 66V120z', '#f2dcaa') + P('M214 78Q262 62 320 60V74Q262 70 222 82z', '#7fb56c') + flat(238, 74, 22, 44, '#fff') + flat(264, 71, 26, 54, '#fdeee0') + flat(294, 68, 20, 36, '#fff') + P('M70 74V34l26 36z', '#fff') + P('M67 72V42L48 70z', '#ffe9e2') + P('M44 76h58l-9 11H54z', '#c4593d') + [[190, 100, '#e2574c'], [222, 92, '#4a3fb0'], [250, 104, '#e2a33c'], [284, 94, '#e2574c'], [206, 114, '#2f8f6b']].map(([x, y, c]) => R(x - 1, y - 14, 2, 14, '#8a6a4a') + P(`M${x - 13} ${y - 12}q13-15 26 0z`, c)).join('') + `<path d="M170 118V101M178 118V101M186 118V101M168 106h22" stroke="#8a5a3a" stroke-width="3"/>`,
    scandal: () => R(0, 0, 320, 120, '#2f3560') + P('M96 112L30 0H74zM224 112L250 0h48z', '#ffe9a326') + [[8, 40, '#48507e'], [34, 58, '#565f90'], [62, 36, '#48507e'], [230, 52, '#565f90'], [258, 70, '#48507e'], [290, 44, '#565f90']].map(([x, h, c]) => flat(x, 104, 24, h, c)).join('') + R(0, 100, 320, 20, '#5b5f78') + R(104, 62, 112, 42, '#efe6d2') + P('M98 62l62-20 62 20z', '#d9ccb0') + [112, 130, 148, 166, 184, 202].map(x => R(x, 65, 7, 37, '#cbbd9e')).join('') + R(154, 80, 13, 24, '#6b4a3a') + P('M147 34h26v9h-26z', '#d9ccb0') + R(159, 16, 2, 20, '#d9ccb0') + P('M161 17h17l-4 5 4 5h-17z', '#d9534a') + `<g transform="rotate(-7 160 90)">${R(118, 84, 84, 13, '#d9534a', 2)}<text x="160" y="94" font-size="10.5" font-weight="700" text-anchor="middle" fill="#fff" font-family="sans-serif">ОПЕЧАТАНО</text></g>` + R(38, 98, 38, 16, '#fff', 3) + R(42, 101, 11, 6, '#48507e') + O(47, 115, 4, '#222') + O(68, 115, 4, '#222') + `<path d="M62 98l9-13M63 83q10-1 12 8" stroke="#fff" stroke-width="2.5" fill="none"/>` + [236, 250, 263].map(x => O(x, 98, 4, '#f0c9a4') + R(x - 5, 102, 10, 13, '#1f2440', 3)).join(''),
  };
  const pic = k => { const d = el('div', { className: 'sg-view' }); d.innerHTML = `<svg viewBox="0 0 320 120" aria-hidden="true">${VIEW[k || 'plain']()}</svg>`; return d; };
  const PLAIN = { n: 'Обычная область', town: 'Обычная область', hard: 1, woe: 'Городок у реки. Всего понемногу, и скоро перестанет хватать.', want: 'Выиграть выборы через четыре года.', diff: ['Лучше всего начать с неё: дела идут от простых к сложным', 'Все законы и стройки доступны', 'Каждая партия на новой карте и с новым соперником'] };
  const info = k => k ? G.START[k] : PLAIN, HARD = ['', 'Обычная сложность', 'Чуть труднее обычной', 'Трудно'];
  const tags = k => { const D = info(k); return el('span', { className: 'sg-tags' }, k ? '' : el('span', { className: 'sg-tag good' }, 'Советуем для начала'), el('span', { className: 'sg-tag' }, `${'●'.repeat(D.hard)}${'○'.repeat(3 - D.hard)} ${HARD[D.hard]}`), read(DONE, {})[k || 'plain'] ? el('span', { className: 'sg-tag good' }, '✓ Пройдено') : ''); };
  const place = d => d.from && G.START[d.from] ? G.START[d.from].n : PLAIN.n, state = d => `${year(d.t0 + d.q)}, жителей ${num(d.pop)}${d.out ? ', в оппозиции' : ''}`;

  // ---------- меню ----------
  const when = x => x.at ? new Date(x.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  window.menuDlg = () => { const n = shelf().length, why = note; note = ''; modal('', el('h2', {}, 'Меню'), why ? el('p', { className: 'bad', role: 'alert' }, why + '.') : '', el('p', { className: 'dim' }, `${place(s)}. ${state(s)}. Игра и так сохраняется сама. Своё сохранение нужно, чтобы вернуться к этому дню.`),
    el('div', { className: 'opts' }, opt('Продолжить', '', false, () => dlg.close()), opt('Сохранить сейчас', empty(s) ? 'Сначала сделай что-нибудь в городе' : 'Сюда можно вернуться, даже если дальше всё пойдёт плохо', empty(s), () => keep() ? dlg.close() : menuDlg()), opt(n ? `Загрузить (${n})` : 'Загрузить', n ? 'Твои сохранения и отложенные партии' : 'Сохранённых партий пока нет', !n, () => loadDlg()), opt('Новая партия', 'Обычная область или особый город. Эта партия не пропадёт', false, () => pickDlg()),
      opt('Перенести на другое устройство', 'Файл или код. Годится и как запасная копия', false, () => { dlg.close(); show({ k: 'move' }); }), opt(Sound.on ? 'Выключить звук' : 'Включить звук', '', false, () => { noise(); menuDlg(); }), opt('Как играть', '', false, () => guide()))); };
  const rows = (L, again) => L.map(x => el('div', { className: 'sg-save opts' }, opt(`${place(x.d)}. ${year(x.d.t0 + x.d.q)}`, `Жителей ${num(x.d.pop)}${x.d.out ? ', в оппозиции' : ''}${x.at ? '. Записано ' + when(x) : ''}`, false, () => { if (swap(x.d, x.id)) { kill = null; dlg.close(); toast(`Партия открыта: ${year(s.t0 + s.q).toLowerCase()}`); } else again(); }), btn({ className: kill === x.id ? 'bad' : 'dim', 'aria-label': `Удалить: ${place(x.d)}, ${state(x.d)}`, onclick: () => { if (kill !== x.id) kill = x.id; else { write(shelf().filter(q => q.id !== x.id)); kill = null; } again(); } }, kill === x.id ? 'Точно?' : 'Удалить')));
  window.loadDlg = () => { const L = shelf(), A = L.filter(x => x.hand), B = L.filter(x => !x.hand), again = () => { const y = dlg.scrollTop; window.loadDlg(); dlg.scrollTop = y; }, why = note; note = '';
    modal('', el('h2', {}, 'Загрузить'), why ? el('p', { className: 'bad', role: 'alert' }, why + '.') : '', el('p', { className: 'dim' }, `Занято мест: ${L.length} из ${MAX}. Партия, которая идёт сейчас, останется в отложенных.`), A.length ? [el('h3', {}, 'Твои сохранения'), ...rows(A, again)] : '', B.length ? [el('h3', {}, 'Отложенные партии'), ...rows(B, again)] : '', L.length ? '' : el('p', {}, 'Сохранённых партий нет.'), el('div', { className: 'acts' }, btn({ onclick: () => { kill = null; menuDlg(); } }, 'Назад'))); };

  // ---------- выбор ----------
  let kill = null, note = '';
  window.pickDlg = () => {
    const L = shelf(), why = note; note = '';
    modal('', el('h2', {}, 'Новая партия'), why ? el('p', { className: 'bad', role: 'alert' }, why + '.') : '', el('p', { className: 'dim' }, empty(s) ? 'У каждого начала свой город, своя беда и своя цель.' : 'Партия, которая идёт сейчас, не пропадёт: она останется в сохранённых.'),
      el('div', { className: 'opts' }, opt('Продолжить текущую партию', `${place(s)}. ${state(s)}`, false, () => { kill = null; dlg.close(); })),
      L.length ? el('div', { className: 'opts' }, opt(`Загрузить (${L.length})`, 'Твои сохранения и отложенные партии', false, () => loadDlg())) : '',
      el('h3', {}, 'С чего начать'), !empty(s) && L.length >= MAX ? el('p', { className: 'bad' }, `Сохранено уже ${MAX} партий. Удали одну, чтобы начать новую.`) : '',
      el('div', { className: 'sg-list', style: 'margin-top:0' }, ['', ...Object.keys(G.START)].map(k => { const D = info(k), v = pic(k); return btn({ className: 'sg-card', onclick: () => aboutDlg(k) }, v.firstChild, el('div', {}, el('b', {}, D.n), tags(k), el('p', {}, D.woe), el('p', {}, el('b', { style: 'font-size:inherit' }, 'Цель: '), D.want))); })));
  };
  function aboutDlg(k) {
    const D = info(k), full = !empty(s) && shelf().length >= MAX;
    modal('', pic(k), el('h2', {}, D.n), tags(k), el('p', { className: 'say' }, D.woe), el('p', {}, el('b', {}, 'Цель: '), D.want), el('h3', {}, k ? 'Чем отличается' : 'Как играется'), el('ul', { className: 'sg-ul' }, D.diff.map(t => el('li', {}, t))),
      full ? el('p', { className: 'bad' }, `Сохранено уже ${MAX} партий. Вернись назад и удали одну.`) : empty(s) ? '' : el('p', { className: 'dim' }, `Текущая партия (${year(s.t0 + s.q).toLowerCase()}) останется в сохранённых.`),
      el('div', { className: 'acts' }, btn({ className: 'main', disabled: full, onclick: () => { if (!swap(G.new(Math.floor(Math.random() * 1e9), k || undefined))) return window.pickDlg(); if (k) hello(); else intro(); } }, 'Начать'), btn({ onclick: () => window.pickDlg() }, 'Назад')));
  }
  function hello() { // приезд в особый город
    const D = G.START[s.from], g = G.saga(s), hands = [G.RULE[s.from], ...Object.values(G.ACTS[s.from]).map(a => a.n)].filter(Boolean); look(D.at.x, D.at.y, D.at.k * (phone() ? .8 : 1), true);
    modal('', pic(s.from), el('h2', {}, `${D.town}: ты губернатор`), el('p', { className: 'say' }, D.woe), el('h3', {}, 'Главное дело'), ...g.parts.map(p => el('div', { className: 'row item' }, p.n, el('b', {}, `${num(p.now)} из ${num(p.need)}`))),
      el('h3', {}, 'Что можешь только здесь'), el('ul', { className: 'sg-ul' }, hands.map(t => el('li', {}, t))), el('p', {}, 'Всё это в «Целях».'), el('p', { className: 'dim' }, 'Выборы через четыре года, как везде: нужно 50%. Срока у главного дела нет.'), el('div', { className: 'acts' }, btn({ className: 'main', onclick: () => { dlg.close(); save(); } }, 'Начать')));
  }

  // ---------- цель ----------
  const goals = PANELS.goals;
  const row = p => { const i = el('i'); i.style.cssText = `width:${Math.round(p.part * 100)}%;background:var(--${p.ok ? 'good' : 'stamp'})`; return [el('div', { className: 'row', style: 'margin-top:12px' }, el('b', { style: 'white-space:normal' }, p.n), el('b', { className: p.ok ? 'good' : '' }, `${num(p.now)} из ${num(p.need)}${p.ok ? ' ✓' : ''}`)), el('div', { className: 'mark plain' }, i), el('div', { className: 'dim' }, p.tip + '.')]; };
  function block() {
    const g = G.saga(s), k = s.from; if (!g) return []; const M = G.MODES[k], no = M && G.modeNo(s), end = g.done != null;
    return [el('h3', {}, `Главное дело: ${g.n}`), el('p', { className: 'say' }, g.want), el('div', { className: 'row item' }, el('span', {}, el('b', { style: 'white-space:normal' }, g.line.n), el('div', { className: 'dim' }, g.line.d + '.')), el('b', {}, g.line.v)),
      ...(end ? [el('p', { className: 'good' }, `Сделано: ${year(g.done).toLowerCase()}. На выборах это плюс 3% голосов навсегда, а править можно дальше.`)] : g.parts.flatMap(row)), s.out ? el('p', { className: 'dim' }, 'Пока правит другой, рычагов у тебя нет. Вернёшь кабинет и доделаешь.') : '',
      ...(s.out ? [] : [...(M ? [el('h3', {}, `${G.RULE[k]}. Сменить: 4 влияния, раз в квартал`), el('div', { className: 'opts' }, Object.entries(M).map(([m, q]) => { const on = s.saga.mode === m; return opt(q.n, (!on && no ? no + '. ' : '') + q.d, !on && !!no, () => { if (!on) { const ok = G.sagaMode(s, m); if (ok) { Sound.play('stamp'); toast(`${G.RULE[k]}: ${q.n.toLowerCase()}`); } act(ok); } }, on ? 'Сейчас' : '', on); }))] : []),
        el('h3', {}, 'Можно раз в квартал'), el('div', { className: 'opts' }, Object.entries(G.ACTS[k]).map(([a, q]) => { const stop = G.actNo(s, a); return opt(q.n, (stop ? stop + '. ' : '') + q.d(s), !!stop, () => { const ok = G.sagaAct(s, a); if (ok) { Sound.play('stamp'); toast(s.log[0].t); } act(ok); }, q.cost(s)); })),
        el('h3', {}, 'Чего здесь нельзя'), ...Object.entries(G.START[k].no).map(([q, t]) => el('div', { className: 'item' }, el('b', {}, (G.LAWS[q] || G.MARKS[q]).n + '. '), t + '.'))])];
  }
  PANELS.goals = () => { const L = goals(); if (s.from) L.splice(1, 0, ...block()); return L; };

  // подсказка внизу карты: право, которым ещё не воспользовались в этом квартале
  window.sagaTip = () => {
    const g = G.saga(s); if (!g || g.done != null || s.out) return null; const go = (n, d) => ({ pic: Art.icon('flag', 'tile good'), n, d, go: 'Цели', f: () => show({ k: 'goals' }) }), k = s.from, can = a => !G.actNo(s, a), left = g.parts.find(p => !p.ok), d = left ? `${left.n}: ${num(left.now)} из ${num(left.need)}` : '';
    if (k === 'mine' && !g.parts[0].ok && can('shift')) return go('Можно переучить смену', d);
    if (k === 'resort') { if (s.saga.mode === 'free' && !G.modeNo(s)) return go('Реши, кому можно сдавать жильё', d); if (!g.parts[1].ok && can('shore')) return go('Можно выкупить кусок берега', d); }
    if (k === 'scandal') { if (can('file')) return go('Можно открыть папку', d); if (!g.parts[0].ok && can('report') && G.sagaClean(s)) return go('Есть чем отчитаться на площади', d); }
    return null;
  };

  // финал начала
  window.sagaDlg = () => {
    const D = G.START[s.from]; delete s.saga.show; window.passed(s.from); save(); Sound.play('win');
    modal('', el('h2', {}, 'Главное дело сделано'), Object.assign(photo(), { style: 'width:100%;height:auto;display:block;border-radius:10px' }), el('p', { className: 'say' }, D.end), el('div', { className: 'sum' }, el('div', {}, 'Когда', el('b', {}, year(s.saga.done).split(',')[0])), el('div', {}, 'Жителей было', el('b', {}, num(D.way.s.pop))), el('div', {}, 'Стало', el('b', {}, num(s.pop)))), ...G.saga(s).parts.map(p => el('div', { className: 'row item' }, p.n, el('b', { className: 'good' }, `${num(p.now)} из ${num(p.need)}`))),
      el('p', {}, 'Столица прислала премию, влияние выросло, а на выборах это плюс 3% голосов навсегда.'), el('p', { className: 'dim' }, 'Игра продолжается: впереди выборы и рост города.'), el('div', { className: 'acts' }, btn({ className: 'main', onclick: () => dlg.close() }, 'Править дальше'), btn({ onclick: () => window.pickDlg() }, 'Выбрать другое начало')));
  };
}

'use strict';
// Жители: раздел с карточками, их слова в деле и лица на карте. Расчёт в folk.js.
const folkP = f => G.FOLK[f.k], folkFace = (f, c) => Art.face(folkP(f).n, f.m, c), folkMood = f => word(f.m, ['не простит тебя', 'в обиде на тебя', 'присматривается', 'относится хорошо', 'за тебя горой']), cap1 = t => t[0].toUpperCase() + t.slice(1);
const folkWho = f => `${cap1(folkP(f).who)}, ${G.DIST[folkP(f).d].n}`, folkPart = v => `${v > 0 ? '+' : ''}${G.fmt(v)}% голосов`;
const folkDeed = x => el('div', { className: 'item' }, el('div', { className: 'why' }, `${G.folkSince(s, x.q)}, ${year(x.q).toLowerCase()}`), el('span', { className: x.m > 0 ? 'good' : x.m < 0 ? 'bad' : '' }, x.m > 0 ? '▲ ' : x.m < 0 ? '▼ ' : ''), `Ты ${x.t}`);
const folkNext = f => { const d = f.due - G.abs(s); return !f.st ? 'Дело закончено' : s.inbox.some(a => a.p && a.p.k === f.k) ? 'Ждёт ответа' : d <= 0 ? 'Придёт на днях' : d < 2 ? 'Придёт в следующем квартале' : `Придёт через кварталов: ${d}`; };
const folkOpen = f => () => show({ k: 'man', id: f.k });
// под словами человека в деле: кто это и что между вами было
const folkPast = f => el('div', { className: 'opts', style: 'margin:0 0 12px' }, opt(f.mem.length ? cap1(folkMood(f)) : 'Вы видитесь впервые', f.mem.length ? `Встреч было: ${f.mem.length}. Посмотреть, что ты отвечал` : folkP(f).trait, false, folkOpen(f), '›'));
PANELS.folk = () => {
  const L = G.folkOf(s).filter(G.folkMet).sort((a, b) => !!b.st - !!a.st || a.due - b.due), v = G.folkVoice(s), row = f => withPic(folkFace(f), opt(folkP(f).n, `${folkWho(f)}. ${cap1(folkMood(f))}. «Ты ${f.mem[f.mem.length - 1].t}»`, false, folkOpen(f), f.m >= G.FOLK_ALLY ? 'Союзник' : f.job === 'rival' ? 'За соперника' : '')), now = L.filter(f => f.st), old = L.filter(f => !f.st);
  return [el('h2', {}, 'Жители'), el('p', { className: 'dim' }, L.length ? 'Приходят со своими делами, помнят, что ты ответил, и возвращаются.' : 'Пока никто не приходил. Первый зайдёт в ближайшие кварталы, и всё, что ты ответишь, останется здесь.'),
    L.length ? el('p', {}, 'На выборах они дадут тебе ', el('b', { className: v < 0 ? 'bad' : 'good' }, folkPart(v)), '. Самое большее 3 в любую сторону.') : '', ...(now.length ? [el('h3', {}, 'Ещё вернутся'), el('div', { className: 'opts' }, now.map(row))] : []), ...(old.length ? [el('h3', {}, 'Своё решили, но помнят'), el('div', { className: 'opts' }, old.map(row))] : [])];
};
PANELS.man = () => {
  const f = G.folkOf(s).find(f => f.k === mode.id); if (!f) return null; const p = folkP(f), a = s.inbox.find(a => a.p && a.p.k === f.k), bar = el('i'), w = G.folkWait(s, f), job = G.folkJob(f), rest = G.FOLK_REST - (G.abs(s) - (f.fav ?? -99)), help = Object.keys(p.help).map(k => `«${G.AFFAIRS[k].n}»`).join(' и ');
  bar.style.transform = `scaleX(${(f.m + 100) / 200})`; bar.style.background = f.m < -12 ? 'var(--bad)' : f.m >= 15 ? 'var(--good)' : '#c08a1e';
  return [el('div', { className: 'hero' }, folkFace(f, 'big'), el('div', {}, el('h2', {}, p.n), el('div', { className: 'who' }, folkWho(f)))), el('p', {}, p.trait),
    a ? el('div', { className: 'opts' }, opt(G.AFFAIRS[a.id].n, `Ждёт твоего ответа, недель: ${a.ttl}`, false, () => show({ k: 'affair', id: a.uid }), 'Решить')) : '',
    el('div', { className: 'row', style: 'margin-top:14px' }, el('b', { style: 'white-space:normal' }, cap1(folkMood(f))), el('b', {}, `${sign(f.m)} из 100`)), el('div', { className: 'bar', style: 'margin:6px 0' }, bar), el('div', { className: 'why' }, f.m >= G.FOLK_ALLY ? 'Союзник' : `Союзником станет с +${G.FOLK_ALLY}`),
    el('h3', {}, 'Чего ждёт'), el('p', {}, `Хочет${p.love.startsWith('чтобы') ? ',' : ''} ${p.love}. ${w}`), el('p', { className: 'dim' }, `${folkNext(f)}.`),
    el('h3', {}, 'Что между вами было'), ...(f.mem.length ? [...f.mem].reverse().map(folkDeed) : [el('p', { className: 'dim' }, 'Пока ничего.')]),
    el('h3', {}, 'Что это меняет'), job ? el('div', { className: 'item' }, `Теперь ${job[0]}: ${job[1]}`) : '', f.mem.length ? el('div', { className: 'item' }, `На выборах: ${folkPart(G.clamp(f.m / 60, -1, 1))}`) : '', el('div', { className: 'item' }, f.m < G.FOLK_ALLY ? `Союзником поможет в делах ${help}` : rest > 0 ? `Уже помогает тебе. Снова просить можно через кварталов: ${rest}` : `Готов${p.her ? 'а' : ''} помочь в делах ${help}: там появится ещё один ответ`),
    el('div', { className: 'opts', style: 'margin-top:14px' }, opt('Показать дом на карте', G.DIST[p.d].n, false, () => { const h = G.folkHome(s, f); folkSpot = { k: f.k, till: time + 9 }; back = null; show(null); look(h.x, h.y, 2.2); }), opt('Все жители', '', false, () => show({ k: 'folk' })))];
};
// ---------- на карте ----------
let folkSpot = null;
function folkMarks() { // кого рисовать: знакомых, если камера близко, и того, кого искали
  const spot = folkSpot && time < folkSpot.till ? folkSpot.k : ''; if (tinted() || (cam.k < 1.2 && !spot)) return [];
  return G.folkOf(s).filter(f => (G.folkMet(f) && cam.k >= 1.2 || f.k === spot) && !s.inbox.some(a => a.p && a.p.k === f.k)).map(f => { const h = G.folkHome(s, f), p = toS(h.x + .5, h.y + .5, 1.2); return { f, x: p.x, y: p.y - 18, r: f.k === spot ? 21 : 14, spot: f.k === spot }; }).filter(m => m.x > -30 && m.y > -30 && m.x < vw + 30 && m.y < vh + 30);
}
function folkDraw(plate) {
  for (const { f, x, y, r, spot } of folkMarks()) { const i = Art.pic(folkP(f).n); cx.fillStyle = f.m >= 15 ? '#1b7a4b' : f.m < -12 ? '#b8322b' : '#fff'; cx.beginPath(); cx.arc(x, y, r + 2.5, 0, 7); cx.moveTo(x - 6, y + r); cx.lineTo(x + 6, y + r); cx.lineTo(x, y + r + 9); cx.fill();
    if (i.complete && i.naturalWidth) { cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip(); cx.drawImage(i, x - r, y - r, r * 2, r * 2); cx.restore(); } if (spot || cam.k > 2) plate(folkP(f).n, x, y - r - 13, spot ? 14 : 12, '#ffffffee', '#1c2733'); }
}
const folkTap = (X, Y) => { const m = folkMarks().find(m => Math.hypot(m.x - X, m.y - Y) < 22); if (m) show({ k: 'man', id: m.f.k }); return !!m; };

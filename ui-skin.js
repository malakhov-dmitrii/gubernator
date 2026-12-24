// Игровой вид: заставка, цветные значки, цены на кнопках, всплывающие изменения, лист, который смахивается вниз. Стили в skin.css. Подключается последним.
{
  const R = document.documentElement.style, svg = b => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${b}</svg>`)}")`;
  R.setProperty('--i-bud', svg('<circle cx="16" cy="17.5" r="13" fill="#c77f00"/><circle cx="16" cy="15" r="13" fill="#ffc531"/><circle cx="16" cy="15" r="9.6" fill="#f2a90c"/><path d="M10 20v-7l6-4 6 4v7h-3v-5h-2v5h-2v-5h-2v5z" fill="#fff4cf"/><path d="M7 9a11 11 0 0 1 8-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>'));
  R.setProperty('--i-fund', svg('<path d="M5 13h6l12-8v22l-12-8H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z" fill="#f2703f"/><path d="M11 13l12-8v11H3v-1a2 2 0 0 1 2-2z" fill="#ff9468"/><path d="M8 19h5l2 8h-5z" fill="#b8451c"/><path d="M26 11a7 7 0 0 1 0 10" stroke="#b8451c" stroke-width="3" fill="none" stroke-linecap="round"/>'));
  R.setProperty('--i-inf', svg('<path d="m16 4 4 8.300 9 1.200-6.600 6.300 1.700 9.200L16 24.600 7.900 29l1.700-9.200L3 13.500l9-1.200z" fill="#5a35c0"/><path d="m16 2 4 8.300 9 1.200-6.600 6.300 1.700 9.200L16 22.600 7.900 27l1.700-9.200L3 11.500l9-1.200z" fill="#9b7bff"/><path d="m16 2 4 8.300 9 1.200-13 5z" fill="#b9a2ff"/>'));
  R.setProperty('--i-vote', svg('<path d="M9 3h14v14H9z" fill="#fff" stroke="#22315f" stroke-width="1.500"/><path d="m12 9 3 3 5-6" stroke="#25a566" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 14h24v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="#3488e8"/><path d="M3 13h26v4H3z" fill="#62abff"/><path d="M8 14.200h16v1.600H8z" fill="#14458a"/>'));

  // цена на кнопке: значок и число вместо строки
  window.priceTag = t => { const m = /^([\d\s\u00a0]+)\s(млн|влияния)( из штаба)?$/.exec(t); if (!m) return el('b', {}, t); const k = m[3] ? 'fund' : m[2] === 'млн' ? 'bud' : 'inf'; return el('b', { className: `price ${k}`, title: t, 'aria-label': t }, el('i', { className: 'i-' + k }), k === 'inf' ? m[1] : `${m[1]} млн`); };

  // всплывающее «+6» у плашки, когда ресурс изменился заметно
  const hudWas = hud, slow = () => matchMedia('(prefers-reduced-motion:reduce)').matches; let was = null;
  hud = () => {
    hudWas(); const now = { bud: s.budget, fund: s.fund, inf: s.inf, vote: forecast() }, k0 = s.seed + '|' + s.term;
    if (was && was.k0 === k0 && !document.body.classList.contains('title')) for (const [k, min] of [['bud', 2], ['fund', 1], ['inf', 2], ['vote', 1]]) { const d = now[k] - was[k]; if (Math.abs(d) < min) continue; const e = $(k === 'vote' ? '#vote2' : `#res [data-r=${k}]`), r = e && e.getBoundingClientRect(); if (!r || !r.width) continue;
      e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (!slow()) { const f = el('div', { className: 'fly ' + (d > 0 ? 'good' : 'bad') }, (d > 0 ? '+' : '−') + num(Math.abs(d)) + (k === 'vote' ? '%' : '')); f.style.left = r.left + 14 + 'px'; f.style.top = r.bottom + (phone() ? 36 : 4) + 'px'; (dlg.open ? dlg : document.body).append(f); setTimeout(() => f.remove(), 1500); } }
    was = { ...now, k0 };
    const t = $('#tip'), h = t.hidden || !t.offsetHeight ? 84 : 80 + t.offsetHeight + 10; if (R.h !== h) { R.h = h; R.setProperty('--tip', h + 'px'); }
    const on = document.querySelector('.subs [aria-pressed=true]'); if (on && on !== hud.on) { hud.on = on; const p = on.parentNode; p.scrollLeft = on.offsetLeft - p.offsetLeft - p.clientWidth / 2 + on.offsetWidth / 2 + 24; }
  };

  // лист закрывается движением вниз
  const P = $('#panel'); let y0 = null, x0 = 0, dy = 0, t0 = 0;
  const end = () => { if (y0 == null) return; y0 = null; P.classList.remove('drag'); P.style.transform = ''; if (dy > 90 || dy > 35 && dy / (performance.now() - t0) > .5) show(null); dy = 0; };
  P.addEventListener('touchstart', e => { if (!phone() || e.touches.length > 1 || P.scrollTop > 0 || e.target.closest('input,textarea')) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = performance.now(); }, { passive: true });
  P.addEventListener('touchmove', e => { if (y0 == null) return; const d = e.touches[0].clientY - y0; if (!dy && (d < 6 || Math.abs(e.touches[0].clientX - x0) > d)) { if (d < -4 || Math.abs(e.touches[0].clientX - x0) > 10) y0 = null; return; } dy = Math.max(1, d); e.preventDefault(); P.classList.add('drag'); P.style.transform = `translateY(${dy}px)`; }, { passive: false });
  P.addEventListener('touchend', end); P.addEventListener('touchcancel', () => { dy = 0; end(); });

  // ---------- заставка: пока она открыта, время стоит, а город живёт ----------
  let later = null; const body = document.body.classList, hold = f => (...a) => { if (body.contains('title')) later ||= () => f(...a); else f(...a); };
  body.add('title'); intro = hold(intro); window.guideOffer = hold(window.guideOffer);
  const box = el('div', { id: 'title' }); document.body.append(box);
  window.play = () => { if (!body.contains('title')) return; body.remove('title'); box.classList.add('off'); setTimeout(() => box.remove(), 400); was = null; for (const k in shown) delete shown[k]; hud(); const f = later; later = null; if (f) f(); };
  addEventListener('DOMContentLoaded', () => { const go = s.week > 0 || s.guide && s.guide.at > 0 || s.sites.length;
    box.append(el('div', {}, el('h1', {}, 'Губернатор'), el('p', {}, 'Город живёт сам. Ты решаешь, кому он достанется')), el('div', { className: 'go' }, btn({ className: 'main', onclick: () => play() }, go ? 'Продолжить' : 'Играть', go ? el('small', {}, `${year(s.t0 + s.q)}, ${num(s.pop)} жителей`) : ''), go ? btn({ onclick: () => { later = null; play(); menuDlg(); } }, 'Загрузить или начать новую') : ''));
    document.body.append(btn({ id: 'menu', title: 'Меню', 'aria-label': 'Меню: сохранить, загрузить, новая партия', onclick: () => menuDlg() }, Art.icon('menu')));
  });
}

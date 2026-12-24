// Звук без файлов: шум города, река, птицы, завод, площадь. Всё синтезируется на месте.
const Sound = (() => {
  let ac = null, out, L = {}, on = true, bird = 2, tap = 1, siren = 0;
  try { on = localStorage.getItem('gubernator.sound') !== '0'; } catch {}
  function boot() {
    if (ac || !on) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .12; d[i] = b; }
    const layer = (type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = buf; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k).connect(g).connect(out); n.start(0, Math.random() * 2); return g.gain; };
    L = { city: layer('lowpass', 240, .5), river: layer('highpass', 1600, .4), wind: layer('bandpass', 420, 1.4), crowd: layer('bandpass', 720, 2.2) };
    const o = ac.createOscillator(), g = ac.createGain(), k = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; k.frequency.value = 170; g.gain.value = 0; o.connect(k).connect(g).connect(out); o.start(); L.works = g.gain;
  }
  function note(f, t, dur, vol, type = 'sine', to) { const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + dur); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .012); g.gain.exponentialRampToValueAtTime(.0004, a + dur); o.connect(g).connect(out); o.start(a); o.stop(a + dur + .02); }
  const FX = {
    call: () => { note(660, 0, .35, .12); note(880, .13, .5, .1); }, stamp: () => { note(130, 0, .14, .4, 'triangle', 55); note(900, 0, .03, .05, 'square'); }, build: () => { for (let i = 0; i < 3; i++) note(420 + i * 60, i * .11, .08, .1, 'square', 200); },
    paper: () => { note(392, 0, .5, .08); note(494, .12, .5, .08); note(587, .24, .7, .08); }, win: () => [392, 494, 587, 784, 988].forEach((f, i) => note(f, i * .14, .9, .12, 'triangle')), lose: () => [392, 349, 311, 233].forEach((f, i) => note(f, i * .24, .9, .11, 'triangle')),
    boom: () => note(150, 0, .5, .22, 'sine', 40),
  };
  const play = k => { if (ac && on && ac.state === 'running') FX[k](); };
  function tick(s, near, dt, run) { // near: насколько близко камера и что под ней
    if (!ac || !on) return; const set = (k, v) => L[k].setTargetAtTime(v, ac.currentTime, .5), q = run ? 1 : .25, winter = (s.q + 1) % 4 === 0;
    set('city', q * near.zoom * near.city * Math.min(1, s.pop / 26000) * .55); set('river', q * near.zoom * near.river * .1); set('wind', q * (winter ? .3 : .07)); set('crowd', q * near.zoom * (near.rally ? .8 : 0)); set('works', q * near.zoom * near.works * .11);
    if (!run) return;
    if ((bird -= dt) < 0) { bird = 1.5 + Math.random() * 5; if (!winter && near.forest) { const f = 2300 + Math.random() * 1600; for (let i = 0; i < 2 + Math.random() * 3; i++) note(f, i * .13, .09, .025 * near.zoom, 'sine', f * (Math.random() < .5 ? 1.25 : .8)); } }
    if ((tap -= dt) < 0) { tap = .5 + Math.random() * .9; if (s.sites.length) note(700 + Math.random() * 300, 0, .05, .035 * near.zoom, 'square', 300); }
    if ((siren -= dt) < 0) { siren = 1.1; if (near.fire) note(620, 0, 1, .035, 'sine', 940); if (near.salute) FX.boom(); }
  }
  function toggle() { on = !on; try { localStorage.setItem('gubernator.sound', on ? '1' : '0'); } catch {} if (on) { boot(); ac && ac.resume(); } else if (ac) ac.suspend(); return on; }
  const wake = () => { boot(); if (ac && on && !document.hidden) ac.resume(); }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden || !on ? ac.suspend() : ac.resume(); });
  return { play, tick, toggle, get on() { return on; }, get state() { return ac ? ac.state : 'none'; } };
})();

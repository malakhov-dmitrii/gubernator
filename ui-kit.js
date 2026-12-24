// Строитель моделей: дома складываются из стен, крыш и мелочей прямо в один общий меш на кусок карты.
// Узор стен и крыш (окна, черепица, доски) рисует видеокарта, поэтому дом стоит десятки граней, а не тысячи.
// Узоры: 0 гладко, 1 окна, 2 стеклянный фасад, 3 черепица, 4 доски, 5 ленточные окна, 6 профлист, 7 светится ночью, 8 витрина, 9 кирпич с окнами, 10 панели с окнами
function cityKit({ C, U, GLSL, STD, PH, scene }) {
  const material = new STD(PH ? {} : { roughness: .88, metalness: 0 }); material.shadowSide = THREE.FrontSide; material.customProgramCacheKey = () => 'kit';
  material.onBeforeCompile = h => { Object.assign(h.uniforms, U);
    h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}attribute vec4 aC,aX;attribute vec2 aU,aBorn;varying vec3 vC,vN3;flat varying vec4 vS;varying vec2 vU;varying float vH;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vC=aC.rgb*aC.rgb;vU=aU/64.;vS=aX;vN3=normal;vH=position.y-aBorn.x;float ag=uTime-aBorn.y;
        if(aBorn.y>0.&&ag<1.3){float q=clamp(ag/1.2,0.,1.);transformed.y=aBorn.x+(position.y-aBorn.x)*max(.01,1.-pow(2.,-9.*q)*cos(q*9.));}`);
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}varying vec3 vC,vN3;flat varying vec4 vS;varying vec2 vU;varying float vH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gls=0.,lit=0.,glow=0.;int st=int(vS.x+.5);float sd=floor(vS.y+.5)*.01,face=floor(vS.w+.5),dead=step(.5,vS.z);vec3 k=vC,warm=vec3(1.,.5,.16);vec2 aa=fwidth(vU)*.8+.001,f=fract(vU),c=floor(vU);float fine=1.-smoothstep(.12,.45,max(aa.x,aa.y));
        k=mix(k,vec3(dot(k,vec3(.3,.5,.2)))*vec3(.62,.58,.54),dead*.8);
        if(st==3){float r=fract(vU.y);k*=mix(1.,mix(.74,1.12,smoothstep(0.,.35,r))*(.93+.14*hs(vec2(floor(vU.x+.5*mod(c.y,2.)),c.y))),fine);}
        else if(st==4){k*=mix(1.,mix(.72,1.05,smoothstep(0.,.18,f.y))*(.95+.1*hs(vec2(c.y,sd))),fine);}
        else if(st==6){k*=mix(1.,.84+.24*abs(f.x*2.-1.),fine);}
        else if(st==7){glow=1.-dead;}
        else if(st>0){
          vec2 lo=vec2(.27,.25),hi=vec2(.73,.8);if(st==2){lo=vec2(.04,.05);hi=vec2(.96,.95);}else if(st==5){lo=vec2(.05,.32);hi=vec2(.95,.8);}else if(st==8){lo=vec2(.05,.1);hi=vec2(.95,.86);}
          if(st==9){vec2 b=vec2(vU.x*5.+.5*mod(floor(vU.y*9.),2.),vU.y*9.);k*=mix(1.,(.82+.3*hs(floor(b)))*mix(1.,.86,step(.82,fract(b.y))),1.-smoothstep(.02,.09,max(aa.x,aa.y)));}
          if(st==10){k*=mix(1.,.8,(1.-smoothstep(.0,.03+aa.x,min(f.x,1.-f.x))*smoothstep(.0,.03+aa.y,min(f.y,1.-f.y)))*fine)*(.96+.08*hs(c+sd));}
          vec2 e=smoothstep(lo-aa,lo+aa,f)*(1.-smoothstep(hi-aa,hi+aa,f));gls=e.x*e.y;
          vec2 q=smoothstep(lo-.06-aa,lo-.06+aa,f)*(1.-smoothstep(hi+.06-aa,hi+.06+aa,f));float fr=q.x*q.y-gls,id=hs(c+vec2(sd*7.3+face*3.1,sd*3.7+face*5.3)),fl=hs(vec2(id*91.,floor(uTime/11.+id*9.))),off=step(hs(vec2(sd,4.1)),uDark);
          if(st!=2){k=mix(k,min(vec3(1.),k*.45+.55),fr*(1.-dead));float sill=(1.-smoothstep(.06-aa.y,.06+aa.y,abs(f.y-lo.y+.08)))*q.x;k*=1.+.12*sill*fine;}
          float bar=(st==1||st==9||st==10)?max(1.-smoothstep(.018,.018+aa.x,abs(f.x-.5)),1.-smoothstep(.015,.015+aa.y,abs(f.y-.58))):0.;
          vec3 g=mix(vec3(.045,.09,.14),uSky*.78,.18+.5*f.y+.25*id);g*=mix(.62,1.,smoothstep(hi.y,hi.y-.14,f.y));if(id>.6&&st!=2&&st!=8)g=mix(g,vec3(.62,.55,.45),step(f.x,lo.x+.12)*.6*fine+step(hi.x-.12,f.x)*.6*fine);
          if(st==8)g=mix(g,vec3(.95,.62,.3)*(.35+.4*hs(floor(vU*vec2(4.,3.)))),.45);
          g=mix(g,vec3(.9),bar*fine*.85);g=mix(g,mix(vec3(.03),vec3(.2,.14,.09),step(.5,id)),dead);
          k=mix(k,g,gls);lit=gls*(1.-bar*fine)*step(st==8?.12:.5,fl)*(1.-off)*(1.-dead)*(.6+.45*id);warm=mix(warm,vec3(1.,.66,.3),fract(id*7.));k*=1.-.75*lit*uNight;}
        k*=mix(.66,1.,smoothstep(0.,.3,vH));k=mix(k,vec3(.9,.95,1.),uSnow*smoothstep(.35,.62,vN3.y)*(1.-glow));diffuseColor.rgb=k;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,gls);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=warm*lit*uNight*1.15+k*glow*uNight*1.1;');
  };
  // ---------- общий черновик, из него вырезается меш куска ----------
  let cap = 1 << 15, P = new Float32Array(cap * 3), M = new Int8Array(cap * 4), K = new Uint8Array(cap * 4), X = new Uint8Array(cap * 4), W = new Int16Array(cap * 2), Bn = new Float32Array(cap * 2), I = new Uint32Array(cap * 2), n = 0, m = 0;
  const more = (a, T) => { const b = new T(a.length * 2); b.set(a); return b; };
  function room() { if (n + 64 < cap && m + 128 < I.length) return; cap *= 2; P = more(P, Float32Array); M = more(M, Int8Array); K = more(K, Uint8Array); X = more(X, Uint8Array); W = more(W, Int16Array); Bn = more(Bn, Float32Array); I = more(I, Uint32Array); }
  const o = { x: 0, y: 0, z: 0, rot: 0, seed: 0, born: 0, dead: 0, tint: null, Z: null }; // где строим; rot — четверти оборота, лицо дома смотрит на +v
  const T = [0, 0, 0]; let side = 0; // какая это стена: у каждой свой рисунок горящих окон
  function spot(u, y, v) { let x, z; const r = o.rot; if (r === 0) { x = u; z = v; } else if (r === 1) { x = v; z = 1 - u; } else if (r === 2) { x = 1 - u; z = 1 - v; } else { x = 1 - v; z = u; }
    x += o.x; z += o.z; y += o.y; const Z = o.Z; if (Z) { x = Z[2] + (x - Z[0]) * Z[4]; z = Z[3] + (z - Z[1]) * Z[4]; y = o.y + (y - o.y) * Z[5]; } T[0] = x; T[1] = y; T[2] = z; return T; }
  function vert(u, y, v, c, k, st, a, b) { spot(u, y, v); const i = n++; P[i * 3] = T[0]; P[i * 3 + 1] = T[1]; P[i * 3 + 2] = T[2]; const j = i * 4; K[j] = Math.min(255, Math.sqrt(c.r * k) * 255); K[j + 1] = Math.min(255, Math.sqrt(c.g * k) * 255); K[j + 2] = Math.min(255, Math.sqrt(c.b * k) * 255); X[j] = st; X[j + 1] = o.seed; X[j + 2] = o.dead; X[j + 3] = side; W[i * 2] = a * 64; W[i * 2 + 1] = b * 64; Bn[i * 2] = o.y; Bn[i * 2 + 1] = o.born; return i; }
  function norm(i, x, y, z) { const r = o.rot; const a = r === 0 ? x : r === 1 ? z : r === 2 ? -x : -z, b = r === 0 ? z : r === 1 ? -x : r === 2 ? -z : x, l = 127 / (Math.hypot(a, y, b) || 1); M[i * 4] = a * l; M[i * 4 + 1] = y * l; M[i * 4 + 2] = b * l; }
  const tc = new THREE.Color(), paint = c => { const q = typeof c === 'string' ? C(c) : c; return o.tint ? tc.copy(q).lerp(o.tint, .72) : q; };
  // четырёхугольник: низ-лево, низ-право, верх-право, верх-лево, если смотреть снаружи
  function quad(a, b, c, d, col, st = 0, uw = 1, vh = 1, lo = 1, hi = 1) { room(); const q = paint(col), x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2];
    const i = vert(a[0], a[1], a[2], q, lo, st, 0, 0); vert(b[0], b[1], b[2], q, lo, st, uw, 0); vert(c[0], c[1], c[2], q, hi, st, uw, vh); vert(d[0], d[1], d[2], q, hi, st, 0, vh);
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (let j = 0; j < 4; j++) norm(i + j, nx, ny, nz); I[m++] = i; I[m++] = i + 1; I[m++] = i + 2; I[m++] = i; I[m++] = i + 2; I[m++] = i + 3; }
  function tri(a, b, c, col) { room(); const q = paint(col), i = vert(...a, q, 1, 0, 0, 0); vert(...b, q, 1, 0, 0, 0); vert(...c, q, 1.05, 0, 0, 0); const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; for (let j = 0; j < 3; j++) { norm(i + j, y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2); I[m++] = i + j; } }
  // коробка; w — [узор, окон по длинной стене, этажей], top — цвет крыши, sides — '' или только нужные стены f b l r
  function box(u0, v0, u1, v1, y, h, col, w, top, sides = 'fblr') { side = 0; const Y = y + h, a = u1 - u0, b = v1 - v0, L = Math.max(a, b), s = w ? w[0] : 0, nx = w ? Math.max(1, Math.round(w[1] * a / L)) : 1, nz = w ? Math.max(1, Math.round(w[1] * b / L)) : 1, f = w ? w[2] : 1;
    if (sides.includes('f')) quad([u0, y, v1], [u1, y, v1], [u1, Y, v1], [u0, Y, v1], col, s, nx, f, .97, 1.03); if (sides.includes('b')) side = 1, quad([u1, y, v0], [u0, y, v0], [u0, Y, v0], [u1, Y, v0], col, s, nx, f, .97, 1.03);
    if (sides.includes('r')) side = 2, quad([u1, y, v1], [u1, y, v0], [u1, Y, v0], [u1, Y, v1], col, s, nz, f, .97, 1.03); if (sides.includes('l')) side = 3, quad([u0, y, v0], [u0, y, v1], [u0, Y, v1], [u0, Y, v0], col, s, nz, f, .97, 1.03); side = 0;
    if (top !== 0) quad([u0, Y, v1], [u1, Y, v1], [u1, Y, v0], [u0, Y, v0], top || col); }
  const TILE = 17; // рядов черепицы на клетку
  // двускатная крыша: конёк вдоль u (или вдоль v при flip), g — цвет фронтона, over — свес, st — узор
  function gable(u0, v0, u1, v1, y, h, col, { flip = false, g = null, over = .04, st = 3, d = .022 } = {}) {
    const S = (a, b, c) => flip ? [c, b, a] : [a, b, c], p = (a, b, c, d, ...r) => flip ? quad(S(...b), S(...a), S(...d), S(...c), ...r) : quad(S(...a), S(...b), S(...c), S(...d), ...r), [a0, a1, b0, b1] = flip ? [v0, v1, u0, u1] : [u0, u1, v0, v1], mid = (b0 + b1) / 2, w = (b1 - b0) / 2, k = h / w, o0 = a0 - over, o1 = a1 + over, e0 = b0 - over, e1 = b1 + over, ye = y - over * k, len = Math.hypot(w + over, h + over * k), nu = (o1 - o0) * TILE, nv = Math.max(2, Math.round(len * TILE));
    p([o0, ye + d, e1], [o1, ye + d, e1], [o1, y + h + d, mid], [o0, y + h + d, mid], col, st, nu, nv, .94, 1.06); p([o1, ye + d, e0], [o0, ye + d, e0], [o0, y + h + d, mid], [o1, y + h + d, mid], col, st, nu, nv, .94, 1.06);
    p([o0, ye - .004, e1], [o1, ye - .004, e1], [o1, ye + d, e1], [o0, ye + d, e1], '#f4eee0'); p([o1, ye - .004, e0], [o0, ye - .004, e0], [o0, ye + d, e0], [o1, ye + d, e0], '#f4eee0');
    for (const [x, q] of [[o1, 1], [o0, -1]]) for (const e of [e1, e0]) { const L = [[x, ye - .004, e], [x, y + h - .004, mid], [x, y + h + d, mid], [x, ye + d, e]]; (q > 0) === (e === e1) ? p(...L, '#f4eee0') : p(L[1], L[0], L[3], L[2], '#f4eee0'); }
    if (g) for (const [x, q] of [[a1, 1], [a0, -1]]) { const A = S(x, y, b1), B = S(x, y, b0), Q = S(x, y + h, mid); (q > 0) !== flip ? tri(A, B, Q, g) : tri(B, A, Q, g); } }
  // вальмовая крыша; r — на сколько конёк короче дома с каждой стороны (1 — шатёр)
  function hip(u0, v0, u1, v1, y, h, col, { over = .04, r = .7, st = 3 } = {}) { u0 -= over; v0 -= over; u1 += over; v1 += over; const a = u1 - u0, b = v1 - v0, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, w = Math.min(a, b) / 2 * r, p = a >= b, x0 = p ? u0 + w : cu, x1 = p ? u1 - w : cu, z0 = p ? cv : v0 + w, z1 = p ? cv : v1 - w, d = y + .02, Y = y + h, n = Math.max(2, Math.round(Math.hypot(Math.min(a, b) / 2, h) * TILE)); box(u0, v0, u1, v1, y - .004, .024, '#f4eee0', null, 0);
    quad([u0, d, v1], [u1, d, v1], [x1, Y, z1], [x0, Y, z1], col, st, a * TILE, n, .94, 1.06); quad([u1, d, v0], [u0, d, v0], [x0, Y, z0], [x1, Y, z0], col, st, a * TILE, n, .94, 1.06); quad([u1, d, v1], [u1, d, v0], [x1, Y, z0], [x1, Y, z1], col, st, b * TILE, n, .94, 1.06); quad([u0, d, v0], [u0, d, v1], [x0, Y, z1], [x0, Y, z0], col, st, b * TILE, n, .94, 1.06); }
  // круглое: r0 внизу, r1 вверху; w — [узор, окон по кругу, этажей]
  function round(u, v, r0, r1, y, h, col, N = PH ? 8 : 12, w = null, cap = null) { room(); const q = paint(col), s = w ? w[0] : 0, a0 = n, ny = (r0 - r1) / h * (o.Z ? o.Z[4] / o.Z[5] : 1); for (let j = 0; j <= N; j++) { room(); const a = j / N * 6.2832, c = Math.cos(a), e = -Math.sin(a), t = w ? w[1] * j / N : 0; let i = vert(u + c * r0, y, v + e * r0, q, .97, s, t, 0); norm(i, c, ny, e); i = vert(u + c * r1, y + h, v + e * r1, q, 1.03, s, t, w ? w[2] : 1); norm(i, c, ny, e); if (j < N) { const b = a0 + j * 2; I[m++] = b; I[m++] = b + 2; I[m++] = b + 3; I[m++] = b; I[m++] = b + 3; I[m++] = b + 1; } }
    if (r1 > .004 && cap !== 0) { const q2 = paint(cap || col), b = n; for (let j = 0; j < N; j++) { room(); const a = j / N * 6.2832; norm(vert(u + Math.cos(a) * r1, y + h, v - Math.sin(a) * r1, q2, 1, 0, 0, 0), 0, 1, 0); if (j > 1) { I[m++] = b; I[m++] = b + j - 1; I[m++] = b + j; } } } }
  function dome(u, v, r, y, h, col, N = PH ? 8 : 14) { const L = PH ? 3 : 5; let a0 = n; const q = paint(col); for (let k = 0; k <= L; k++) { const b = k / L * Math.PI / 2, R = Math.cos(b) * r, Y = Math.sin(b); for (let j = 0; j <= N; j++) { room(); const a = j / N * 6.2832; norm(vert(u + Math.cos(a) * R, y + Y * h, v - Math.sin(a) * R, q, .95 + k * .03, 0, 0, 0), Math.cos(a) * Math.cos(b), Y * r / h, -Math.sin(a) * Math.cos(b)); if (k < L && j < N) { const e = a0 + k * (N + 1) + j; I[m++] = e; I[m++] = e + 1; I[m++] = e + N + 2; I[m++] = e; I[m++] = e + N + 2; I[m++] = e + N + 1; } } } }
  const parapet = (u0, v0, u1, v1, y, h, col, t = .03) => { box(u0, v1 - t, u1, v1, y, h, col, null, col); box(u0, v0, u1, v0 + t, y, h, col); box(u0, v0 + t, u0 + t, v1 - t, y, h, col, null, col, 'lr'); box(u1 - t, v0 + t, u1, v1 - t, y, h, col, null, col, 'lr'); };
  function flat(u0, v0, u1, v1, y, col) { quad([u0, y, v1], [u1, y, v1], [u1, y, v0], [u0, y, v0], col); }
  const begin = () => { n = m = 0; };
  function mesh(sphere) { const g = new THREE.BufferGeometry(), e = new THREE.Mesh(g, material); e.castShadow = e.receiveShadow = true; e.visible = false; e.userData.s = sphere; scene.add(e); return e; }
  function end(e) { e.geometry.dispose(); e.visible = n > 0; const g = e.geometry = new THREE.BufferGeometry(); if (!n) return; const A = (k, a, s, z) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, z)); A('position', P, 3); A('normal', M, 4, true); A('aC', K, 4, true); A('aX', X, 4); A('aU', W, 2); A('aBorn', Bn, 2); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(I.subarray(0, m)) : I.slice(0, m), 1)); g.boundingSphere = e.userData.s; }
  return { o, spot, quad, tri, box, gable, hip, round, dome, parapet, flat, begin, mesh, end, get tris() { return m / 3; } };
}

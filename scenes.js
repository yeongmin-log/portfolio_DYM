/* 3D 장면: 로봇암 역기구학 + 박스 적재 알고리즘. 단위는 m, 시간은 초. */
{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const cl = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a))), sm = (t, a, b) => ease(cl(t, a, b));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];

/* ---------- 재료: 무광 흰색 모형, 지금 움직이는 박스만 진한 회색 ---------- */
let M;
function materials() {
  const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: .62, metalness: 0, ...o });
  const tex = (base, tape, label) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    g.fillStyle = tape; g.fillRect(108, 0, 40, label ? 256 : 58); if (label) { g.fillStyle = '#fff'; g.fillRect(168, 34, 62, 48); g.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 0; i < 11; i++) g.fillRect(176 + i * 4.2, 44, i % 3 ? 1.4 : 2.8, 20); g.fillRect(176, 70, 30, 3); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  };
  const wire = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = 0; i < 128; i += 32) { g.beginPath(); g.moveTo(i + 16, 0); g.lineTo(i + 16, 128); g.stroke(); } g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return c => { const u = t.clone(); u.needsUpdate = true; return m(c, { map: u, alphaMap: null, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: .6 }); }; };
  const screen = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#181818'; g.fillRect(0, 0, 256, 160); [['#7a7a7a', 18], ['#b4b4b4', 82], ['#eaeaea', 146]].forEach(([k, x]) => { g.fillStyle = k; g.fillRect(x, 26, 52, 62); }); g.fillStyle = '#4e4e4e'; g.fillRect(208, 26, 32, 22); g.fillStyle = '#707070'; for (let i = 0; i < 4; i++) g.fillRect(18 + i * 58, 108, 40, 7); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return new THREE.MeshBasicMaterial({ map: t }); };
  const set = (b, tp) => { const s = m('#fff', { map: tex(b, tp, 0), roughness: .8 }), t = m('#fff', { map: tex(b, tp, 1), roughness: .8 }); return [s, s, t, s, s, s]; };
  return { white: m('#f3f3f3', { roughness: .38 }), light: m('#d8d8d8'), dark: m('#272727', { roughness: .45 }), grey: m('#aaaaaa', { roughness: .4, metalness: .35 }), roller: m('#d0d0d0', { roughness: .3, metalness: .55 }), steel: m('#bdbdbd', { roughness: .45, metalness: .3 }),
    wire: wire(), alert: m('#6a6a6a'), lamp: m('#ffffff', { emissive: 0xffffff, emissiveIntensity: .55 }), hose: m('#575757', { roughness: .55 }), foam: m('#3b3b3b', { roughness: 1 }), screen: screen(), deck: m('#cacaca', { roughness: .7 }), roof: m('#ffffff', { transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), mesh: m('#e8e8e8', { transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }), wallc: m('#eaeaea', { side: THREE.DoubleSide }), man: m('#8c8c8c', { roughness: .8 }), accent: m('#6a6a6a', { roughness: .5 }), lens: m('#b4b4b4', { emissive: 0xb4b4b4, emissiveIntensity: .35 }),
    glass: new THREE.MeshBasicMaterial({ color: 0x707070, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }), floorD: m('#171717', { roughness: 1, envMapIntensity: .25 }),
    cards: [set('#d3d3d3', '#e4e4e4'), set('#c8c8c8', '#dbdbdb'), set('#dedede', '#ececec')], hot: set('#5f5f5f', '#8c8c8c') };
}
/* 모서리가 둥근 상자 */
const cache = {};
function rgeo(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join(); if (cache[key]) return cache[key]; r = Math.min(r, w / 2, h / 2, d / 2) * .999;
  const K = 2, S = 2 * K + 1, g = new THREE.BoxGeometry(1, 1, 1, S, S, S), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, H = [w / 2, h / 2, d / 2], per = p.count / 6, q = V(0, 0, 0), c = V(0, 0, 0);
  const at = (v, H) => { const i = Math.round((v + .5) * S); return i <= K ? -H + r * (i / K) : H - r * ((S - i) / K); };
  for (let i = 0; i < p.count; i++) { q.set(at(p.getX(i), H[0]), at(p.getY(i), H[1]), at(p.getZ(i), H[2])); const f = Math.floor(i / per), [a, b, sa] = [[2, 1, -1], [2, 1, 1], [0, 2, 1], [0, 2, 1], [0, 1, 1], [0, 1, -1]][f], e = q.toArray();
    uv.setXY(i, .5 + sa * e[a] / (2 * H[a]), .5 + (f === 2 ? -1 : 1) * e[b] / (2 * H[b])); c.set(Math.max(-H[0] + r, Math.min(H[0] - r, q.x)), Math.max(-H[1] + r, Math.min(H[1] - r, q.y)), Math.max(-H[2] + r, Math.min(H[2] - r, q.z))); q.sub(c).normalize(); n.setXYZ(i, q.x, q.y, q.z); p.setXYZ(i, c.x + q.x * r, c.y + q.y * r, c.z + q.z * r); }
  g.keep = 1; g.dispose = () => {}; return cache[key] = g;
}
const mesh = (g, mat, x, y, z) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const box = (w, h, d, mat, x = 0, y = 0, z = 0, r = .012) => mesh(rgeo(w, h, d, r), mat, x, y, z);
/* 모서리가 둥근 원기둥 */
const cyl = (r, h, mat, x = 0, y = 0, z = 0, r2 = r, b = Math.min(.018, r * .4, h * .4)) => { const P = [[0, -h / 2], [r - b, -h / 2], [r - b * .3, -h / 2 + b * .3], [r, -h / 2 + b], [r2, h / 2 - b], [r2 - b * .3, h / 2 - b * .3], [r2 - b, h / 2], [0, h / 2]].map(a => new THREE.Vector2(Math.max(0, a[0]), a[1])); return mesh(new THREE.LatheGeometry(P, 36), mat, x, y, z); };
const ball = (r, mat, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 32, 20), mat, x, y, z);
const add = (p, ...c) => { c.forEach(o => p.add(o)); return p; }, group = (...c) => add(new THREE.Group(), ...c);
const carton = (w, h, d) => { const mat = pick(M.cards), b = box(w - .006, h - .004, d - .006, mat, 0, 0, 0, .014); b.userData = { w, h, d, mat }; return b; };
let blobT; const blob = (w, d, o = .34) => { if (!blobT) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 8, 64, 64, 64); a.addColorStop(0, 'rgba(0,0,0,1)'); a.addColorStop(.55, 'rgba(0,0,0,.45)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); blobT = new THREE.CanvasTexture(c); } const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: o, depthWrite: false })); p.rotation.x = -PI / 2; p.position.y = .004; return p; };

function person() { // 건축 모형 같은 사람 형태
  const P = [[0, 0], [.13, 0], [.15, .03], [.13, .5], [.19, 1.12], [.2, 1.26], [.15, 1.37], [.05, 1.42], [0, 1.42]].map(a => new THREE.Vector2(...a)), b = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(P).getPoints(40).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 40), M.man, 0, 0, 0); b.scale.z = 1.15; b.scale.x = .8;
  return group(b, ball(.115, M.man, 0, 1.56, 0), blob(.8, .8));
}
const wires = {};
function panel(w, h, c = '#fff', cell = .05) { const k = [w, h, c, cell].join(), g = new THREE.PlaneGeometry(w, h); let mt = wires[k]; if (!mt) { mt = wires[k] = M.wire(c); mt.map.repeat.set(w / (cell * 4), h / (cell * 4)); } const p = new THREE.Mesh(g, mt); p.receiveShadow = false; return p; }
const tube = (pts, r, mat, closed = false, n = 60) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', .08), n, r, 10, closed), mat, 0, 0, 0);
/* 위 모서리가 둥근 철망 문짝: 원점은 왼쪽 아래 */
function wframe(w, h, y0 = 0, r = .016) { const k = .09, a = []; a.push(V(0, y0, 0), V(0, y0 + h - k, 0)); for (let i = 1; i <= 5; i++) { const t = i / 6 * PI / 2; a.push(V(k - k * Math.cos(t), y0 + h - k + k * Math.sin(t), 0)); } a.push(V(k, y0 + h, 0), V(w - k, y0 + h, 0)); for (let i = 1; i <= 5; i++) { const t = i / 6 * PI / 2; a.push(V(w - k + k * Math.sin(t), y0 + h - k + k * Math.cos(t), 0)); } a.push(V(w, y0 + h - k, 0), V(w, y0, 0)); const g = group(tube(a, r, M.white, false, 80), box(w, .026, .026, M.white, w / 2, y0 + .012, 0)), p = panel(w - .02, h - .03); p.position.set(w / 2, y0 + h / 2, 0); g.add(p); return g; }
/* 안전펜스: 두 점 사이를 기둥과 철망으로 채운다 */
function fence(x0, z0, x1, z1, h = 2.0) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.25)), g = group(), w = L / n; for (let i = 0; i <= n; i++) g.add(box(.055, h, .055, M.white, i * w, h / 2, 0), box(.055, .05, .06, M.dark, i * w, h - .02, 0, .008), box(.16, .02, .12, M.white, i * w, .01, 0, .006)); for (let i = 0; i < n; i++) { const p = panel(w - .07, h - .2, '#909090', .06); p.position.set((i + .5) * w, h / 2 + .06, 0); g.add(p, box(w - .06, .022, .022, M.dark, (i + .5) * w, h - .05, 0, .004), box(w - .06, .022, .022, M.dark, (i + .5) * w, .17, 0, .004), box(w - .06, .018, .018, M.dark, (i + .5) * w, h * .52, 0, .004)); } g.position.set(x0, 0, z0); g.rotation.y = -Math.atan2(z1 - z0, x1 - x0); return g; }
/* 조작반: 기둥 틀, 태블릿, 상태등, 비상정지 */
function gate() { const lamp = cyl(.046, .03, M.lamp, -.1, 1.2, .11), g = group(); lamp.rotation.x = PI / 2; const es = cyl(.034, .05, M.alert, .05, 1.2, .12); es.rotation.x = PI / 2; const ring = cyl(.05, .02, M.white, .05, 1.2, .1); ring.rotation.x = PI / 2;
  for (const x of [-.44, .44]) g.add(box(.075, 1.72, .06, M.white, x, 1.76, 0), box(.05, .9, .05, M.dark, x, .45, .16, .01), box(.05, .9, .05, M.dark, x, .45, -.1, .01), box(.13, .02, .13, M.white, x, .91, 0, .006), box(.2, .09, .1, M.white, x, 2.62, 0, .02)); g.add(box(.96, .05, .34, M.dark, 0, .89, .03, .01), box(.84, .05, .04, M.dark, 0, 1.78, 0, .01), box(.84, .05, .04, M.dark, 0, 2.58, 0, .01));
  for (const [y, h] of [[1.36, .8], [2.18, .74]]) { const p = panel(.82, h, '#5d5d5d', .045); p.position.set(0, y, 0); g.add(p); } const tb = group(box(.36, .25, .035, M.dark, 0, 0, 0, .014)), sc = new THREE.Mesh(new THREE.PlaneGeometry(.315, .197), M.screen); sc.position.z = .019; tb.add(sc); tb.position.set(-.02, 1.42, .1); tb.rotation.x = -.18; g.add(tb, box(.5, .24, .09, M.dark, 0, 1.18, .05, .012), lamp, ring, es); return { g, lamp }; }
/* 핸드 파렛트 트럭: 원점은 포크 가운데, 손잡이는 +z */
function jack() { const g = group(box(.34, .3, .16, M.dark, 0, .2, .78, .04), cyl(.05, .3, M.grey, 0, .42, .78), blob(1, 1.9, .35)); for (const x of [-.27, .27]) g.add(box(.15, .05, 1.2, M.dark, x, .075, .1, .015)); const w = cyl(.085, .16, M.foam, 0, .09, .86); w.rotation.z = PI / 2; const h = group(cyl(.02, .95, M.dark, 0, .47, 0), box(.36, .035, .035, M.dark, 0, .95, 0, .014)); h.position.set(0, .3, .84); h.rotation.x = .5; g.add(w, h); return g; }
/* 기둥 위 카메라 */
function pole(x, z, H, tx, tz) { const g = group(cyl(.045, H, M.white, 0, H / 2, 0), cyl(.13, .02, M.white, 0, .01, 0)), a = Math.atan2(-(tz - z), tx - x), arm = group(box(.7, .045, .045, M.white, .35, H - .08, 0), box(.5, .035, .035, M.white, .2, H - .28, 0)); arm.children[1].rotation.z = .75; const cam = group(box(.12, .09, .34, M.dark, 0, 0, 0, .03)); for (const s of [-.1, .1]) { const l = cyl(.026, .02, M.lens, 0, -.05, s); cam.add(l); } cam.position.set(.68, H - .14, 0); arm.add(cam); arm.rotation.y = a; g.add(arm); g.position.set(x, 0, z); return { g, eye: V(x + Math.cos(a) * .68, H - .2, z - Math.sin(a) * .68) }; }
function pallet() { const g = group(); for (let i = 0; i < 6; i++) g.add(box(.15, .03, 1.1, M.light, -.475 + i * .19, .135, 0, .006)); for (const z of [-.48, 0, .48]) g.add(box(1.1, .115, .12, M.light, 0, .06, z, .006)); g.add(blob(1.7, 1.7)); return g; }
function rollers(len, w = .72, y = .75) {
  const g = group(box(len, .13, .045, M.white, 0, y - .05, -w / 2), box(len, .13, .045, M.white, 0, y - .05, w / 2)), n = Math.floor(len / .1), geo = new THREE.CylinderGeometry(.036, .036, w - .05, 16); geo.rotateX(PI / 2);
  const r = new THREE.InstancedMesh(geo, M.roller, n), mx = new THREE.Matrix4(); for (let i = 0; i < n; i++) r.setMatrixAt(i, mx.makeTranslation(-len / 2 + .05 + i * .1, y - .036, 0)); r.receiveShadow = true; g.add(r);
  for (const x of [-len / 2 + .22, len / 2 - .22]) for (const z of [-w / 2, w / 2]) g.add(box(.045, y - .1, .045, M.white, x, (y - .1) / 2, z)); g.add(blob(len * 1.15, w * 1.9, .24)); return g;
}
function cage() { // 롤테이너, 내부 1.1 x 1.2 x 1.57. 로봇 쪽(+x) 면만 열려 있고 나머지 세 면은 막혀 있다
  const g = group(box(1.18, .05, 1.28, M.white, 0, .165, 0, .02), blob(1.8, 1.9)), H = 1.6, put = (f, x, z, ry) => { f.position.set(x, .19, z); f.rotation.y = ry; g.add(f); return f; };
  put(wframe(1.24, H), -.59, .62, PI / 2); put(wframe(1.18, H), -.59, -.63, 0); put(wframe(1.18, H), -.59, .64, 0); g.add(box(.03, .05, 1.22, M.white, .585, .2, 0, .01));
  for (const x of [-.47, .47]) for (const z of [-.52, .52]) { const c = cyl(.07, .045, M.dark, x, .07, z), h = cyl(.035, .05, M.white, x, .07, z); c.rotation.x = h.rotation.x = PI / 2; g.add(c, h, box(.07, .05, .07, M.grey, x, .125, z, .01)); } return g;
}

/* ---------- 로봇암 ----------
   손목 W까지 2링크 역기구학으로 어깨와 팔꿈치 각을 구한다.
   mode 'down': 그리퍼가 아래를 향함(윗면 흡착). 'fwd': 앞을 향함(측면 흡착). */
class Arm {
  constructor(mode, L, base, tool, pad, grip = 'cups') {
    Object.assign(this, { mode, L, tool, base, pad, min: 0 }); this.root = new THREE.Group(); const W = M.white, D = M.dark, side = (r, w, m) => { const c = cyl(r, w, m); c.rotation.x = PI / 2; return c; }, lie = (r1, len, m, x, r2, b = .004) => { const c = cyl(r1, len, m, x, 0, 0, r2, b); c.rotation.z = -PI / 2; return c; };
    this.mast = cyl(.13, 1, M.grey); this.turret = group(cyl(.23, .07, D, 0, -.11, 0), cyl(.21, .12, W, 0, -.03, 0), box(.34, .26, .27, W, -.03, .1, 0, .07), box(.16, .2, .2, D, -.23, .08, 0, .03));
    /* 위팔: 두꺼운 몸통이 팔꿈치로 갈수록 가늘어진다 */
    const ua = lie(.128, L, W, L / 2, .092); ua.scale.x = .92; ua.scale.z = .8; this.sh = group(side(.172, .3, W), side(.12, .33, D), side(.05, .345, W), ua, box(L * .5, .05, .13, W, L * .46, .1, 0, .024)); this.sh.position.y = .15;
    /* 아래팔: 모터 하우징, 관, 검은 손목 */
    this.el = group(side(.132, .27, W), side(.09, .295, D), box(.34, .19, .2, W, -.03, .045, 0, .05), box(.1, .15, .16, D, -.21, .045, 0, .03), lie(.088, L * .6, W, L * .38, .062), lie(.066, .03, D, L * .68, .066), lie(.05, L * .3, D, L * .84, .044)); this.el.position.x = L;
    this.wr = group(side(.062, .15, D), side(.038, .165, W)); this.wr.position.x = L; this.tw = group(); this.wr.add(this.tw);
    const [pw, pd] = pad, h = this.tw; h.add(lie(.04, tool - .12, D, (tool - .12) / 2, .036), lie(.075, .03, W, tool - .175, .075), box(.05, pw * .55, pd * .55, D, tool - .145, 0, 0, .014), box(.045, pw, pd, D, tool - .1, 0, 0, .016), box(.012, pw + .006, pd + .006, W, tool - .072, 0, 0, .005));
    this.tip = group(); h.add(this.tip); if (grip === 'foam') this.tip.add(box(.066, pw - .01, pd - .01, M.foam, tool - .034, 0, 0, .014)); else { const cg = new THREE.CylinderGeometry(.017, .027, .064, 16); cg.rotateZ(PI / 2); const nx = Math.round(pw / .075), nz = Math.round(pd / .075), im = new THREE.InstancedMesh(cg, M.foam, nx * nz), mx = new THREE.Matrix4(); for (let i = 0; i < nx * nz; i++) im.setMatrixAt(i, mx.makeTranslation(tool - .034, ((i % nx) / (nx - 1) - .5) * (pw - .06), (Math.floor(i / nx) / (nz - 1) - .5) * (pd - .06))); this.tip.add(im); }
    this.el.add(this.wr); this.sh.add(this.el); this.turret.add(this.sh); this.root.add(this.mast, this.turret); this.root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.hz = [mesh(new THREE.BufferGeometry(), M.hose, 0, 0, 0), mesh(new THREE.BufferGeometry(), M.grey, 0, 0, 0)]; this.root.add(...this.hz); this.p = { yaw: 0, r: .7, y: 1.9, phi: 0 }; this.held = null;
  }
  /* 팔을 따라 휘는 케이블과 진공 호스 */
  hose() { this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert(), at = (o, x, y, z) => o.localToWorld(V(x, y, z)).applyMatrix4(inv), L = this.L; const k = this.hh || 1; this.hz.forEach((m, i) => { const s = i ? -.055 : .055, r = i ? .017 : .024, c = new THREE.CatmullRomCurve3([at(this.turret, -.2, .02, s * 2.2), at(this.turret, -.26, .3, s * 2), at(this.sh, L * .3, .2, s), at(this.sh, L * .78, .19, s), at(this.el, -.2 * k, .27 * k + i * .04, s), at(this.el, .16, .2 * (k + 1) / 2, s), at(this.el, L * .55, .12, s), at(this.el, L * .86, .13 + i * .03, s), at(this.tw, .02, .08, s), at(this.tw, this.tool - .15, .04, s * .8)]); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(c, 56, r, 8); }); }
  /* 그리퍼 끝점(로봇 기준) → 손목 자세 */
  pose(x, y, z, phi = 0) { if (this.mode === 'down') y += this.tool; else { x -= Math.cos(phi) * this.tool; z += Math.sin(phi) * this.tool; } return { yaw: Math.atan2(-z, x), r: Math.hypot(x, z), y, phi }; }
  /* 천장이 있는 곳에서는 팔꿈치 높이가 ceil을 넘지 않는 가장 높은 어깨 위치를 찾는다 */
  under(p, sy) { if (!this.ceil) return sy; const L = this.L, top = q => { const dy = p.y - q, D = Math.min(Math.hypot(p.r, dy), 2 * L - .005); return q + L * Math.sin(Math.atan2(dy, p.r) + Math.acos(D / (2 * L))); }, lo = this.base + .15; for (let i = 0; i < 80 && sy > lo && top(sy) > this.ceil; i++) sy = Math.max(lo, sy - .01); return sy; }
  set(p) {
    this.p = p; const lift = Math.min(.8, Math.max(this.min, (p.y - 1.15) * .75)), sy = this.under(p, this.base + lift + .15), h = sy - .15;
    this.mast.scale.y = Math.max(.05, h - this.base + .12); this.mast.position.y = this.base - .06 + this.mast.scale.y / 2 - .06; this.turret.position.y = h; this.turret.rotation.y = p.yaw;
    const dy = p.y - sy, L = this.L, D = Math.min(Math.hypot(p.r, dy), 2 * L - .005), a0 = Math.atan2(dy, p.r), k = Math.acos(D / (2 * L));
    this.sh.rotation.z = a0 + k; this.el.rotation.z = -2 * k; const s = a0 - k;
    if (this.mode === 'down') { this.wr.rotation.z = -PI / 2 - s + (p.tl || 0); this.tw.rotation.x = p.yaw - p.phi; } else { this.wr.rotation.z = -s; this.tw.rotation.y = p.phi - p.yaw; }
    this.err = Math.max(0, Math.hypot(p.r, dy) - (2 * L - .005));
    this.root.updateMatrixWorld(true);
    if (this.held) { const m = this.tw.matrixWorld.clone().multiply(this.rel); m.premultiply(this.held.parent.matrixWorld.clone().invert()); m.decompose(this.held.position, this.held.quaternion, this.held.scale); }
  }
  grab(b) { b.updateMatrixWorld(true); this.root.updateMatrixWorld(true); this.rel = this.tw.matrixWorld.clone().invert().multiply(b.matrixWorld); this.held = b; }
  drop() { const b = this.held; this.held = null; return b; }
}
const lerpPose = (a, b, t) => ({ yaw: mix(a.yaw, b.yaw, t), r: mix(a.r, b.r, t), y: mix(a.y, b.y, t), phi: mix(a.phi, b.phi, t), tl: mix(a.tl || 0, b.tl || 0, t) });

/* ---------- 혼합 박스 적재: 5cm 높이맵에서 가장 낮고 평평한 자리 찾기 ---------- */
class Packer {
  constructor(w, d, H) { this.g = .05; this.nx = Math.round(w / .05); this.nz = Math.round(d / .05); this.w = w; this.d = d; this.H = H; this.a = new Float32Array(this.nx * this.nz); }
  fit(w, h, d) {
    let best = null;
    for (const [bw, bd, rot] of [[w, d, 0], [d, w, 1]]) { const cw = Math.ceil(bw / .05 - .01), cd = Math.ceil(bd / .05 - .01);
      for (let i = 0; i + cw <= this.nx; i++) for (let k = 0; k + cd <= this.nz; k++) {
        let top = 0, sum = 0, sup = 0; for (let x = i; x < i + cw; x++) for (let z = k; z < k + cd; z++) { const v = this.a[x * this.nz + z]; if (v > top) top = v; }
        if (top + h > this.H) continue; for (let x = i; x < i + cw; x++) for (let z = k; z < k + cd; z++) { const v = this.a[x * this.nz + z]; sum += top - v; if (top - v < .012) sup++; }
        if (sup / (cw * cd) < .7) continue; const s = top + h * .3 + sum * .05 - i * .004 + Math.abs(k + cd / 2 - this.nz / 2) * -.002; if (!best || s < best.s) best = { s, i, k, cw, cd, top, rot, h, bw, bd };
      } }
    if (!best) return null; for (let x = best.i; x < best.i + best.cw; x++) for (let z = best.k; z < best.k + best.cd; z++) this.a[x * this.nz + z] = best.top + h;
    return { x: (best.i + best.cw / 2) * .05 - this.w / 2, y: best.top, z: (best.k + best.cd / 2) * .05 - this.d / 2, rot: best.rot, w: best.bw, d: best.bd, h };
  }
}

/* ---------- 장면 공통 ---------- */
const STEPS = {
  pal: [['인식', '카메라가 컨베이어 끝 박스의 크기와 위치를 읽습니다.'], ['흡착', '그리퍼가 내려와 박스 윗면을 붙잡습니다.'], ['이동', '로봇 쪽으로 열린 면을 통해 롤테이너에 넣습니다.'], ['적재', '가장 낮고 평평한 자리를 골라 내려놓습니다.'], ['교체', '적재가 끝난 롤테이너를 빈 롤테이너로 교체합니다.']],
  depal: [['인식', '3D 비전이 섞여 쌓인 박스에서 처리할 박스를 선택합니다.'], ['흡착', '흡착 컵으로 박스 윗면을 붙잡습니다.'], ['이동', '박스를 들어 올려 컨베이어 쪽으로 돌립니다.'], ['투입', '박스를 컨베이어에 내려놓아 이송합니다.'], ['교체', '작업자가 빈 팔레트를 새 팔레트로 교체합니다.']],
  unload: [['인식', '적치 패턴을 읽고 위쪽 박스부터 순서를 정합니다.'], ['흡착', '그리퍼가 앞으로 뻗어 박스 앞면을 붙잡습니다.'], ['회전', '박스를 당겨 컨베이어 방향으로 회전합니다.'], ['투입', '텔레스코픽 컨베이어에 내려놓습니다.'], ['전진', '한 열을 비우면 로봇과 컨베이어가 함께 전진합니다.']]
};
const INFO = { pal: { T: 9, cyc: 'PoC 평균 약 9초/박스', cam: [1.82, .38, 8.9, -.25, 1.25, 0] }, depal: { T: 8, cyc: 'PoC 최대 속도, 8초/박스', cam: [.98, .32, 9.9, .75, 1.1, .5] }, unload: { T: 7.2, cyc: '목표 속도, 7.2초/박스', cam: [1.2, .27, 11.4, -1.7, .75, 0] }, lab: { cam: [PI / 2 + .09, .7, 23, .4, .2, .2] } };
const stages = []; window.__stages = stages;
/* 스튜디오 조명을 비추는 환경맵 */
function studio(r) {
  const s = new THREE.Scene(), em = v => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.setScalar(v); return m; }, room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); room.material.color.setScalar(.5); s.add(room);
  const pl = (w, h, v, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), em(v)); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }; pl(9, 9, 3.2, 0, 5.8, 0); pl(4, 7, 4.5, -9.5, 2, 3); pl(3, 7, 2, 9.5, 2, -4); const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}

class Stage {
  constructor(el, kind, bare) {
    Object.assign(this, { el, kind, bare, speed: bare ? 1.4 : 2, playing: !reduce, halted: false, count: 0, t: 0, q: [], tweens: [], step: 0, close: false, sx: 0, sy: 0 });
    const [az, pol, R, tx, ty, tz] = INFO[kind].cam; this.T = INFO[kind].T; this.v = { az, pol, R, t: V(tx, ty, tz) }; if (bare) Object.assign(this.v, { az: 1.02, pol: .17, R: 7.6, t: V(.1, 1.05, 0) }); this.home = { ...this.v, t: this.v.t.clone() };
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .94; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; el.prepend(r.domElement);
    const night = this.night = kind === 'lab'; this.s = new THREE.Scene(); this.s.environment = studio(r); this.c = new THREE.PerspectiveCamera(30, 1, .1, 80);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, night ? 1.5 : 1.7); sun.position.set(-3.5, 7.5, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .025; const e = PLANS[kind] ? 10.5 : night ? 8.5 : kind === 'unload' ? 8 : 5.6; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 24 }); this.s.add(sun);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), night ? M.floorD : new THREE.ShadowMaterial({ opacity: .17 })); this.floor.rotation.x = -PI / 2; this.floor.receiveShadow = true; this.s.add(this.floor); if (night) this.s.fog = new THREE.Fog(0x111111, 30, 48);
    this.scan = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 4, 1, true), M.glass); this.scan.visible = false; this.s.add(this.scan);
    this.zoneMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: .16, depthWrite: false }); this.guy = person(); this.guy.visible = false; this.s.add(this.guy);
    r.domElement.addEventListener('webglcontextlost', () => { this.gone = 1; }); r.domElement.addEventListener('webglcontextrestored', () => { this.gone = 0; this.s.environment = studio(r); this.size(); });
    this['make_' + kind](); this.drag(); new ResizeObserver(() => this.size()).observe(el); this.size();
    new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; if (this.vis) this.dirty = 1; }, { rootMargin: '60px' }).observe(el);
  }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); const a = this.c.aspect = w / h; this.fit = this.kind === 'lab' || PLANS[this.kind] ? Math.max(1, (PLANS[this.kind] ? 1.6 : 1.75) / a) : Math.max(1, Math.min(1.9, 1.5 / a)); const wide = w > 860; this.sx = this.bare && wide ? -.2 : this.kind === 'lab' && wide ? -.15 : 0; this.sy = this.bare ? (wide ? -.03 : -.04) : this.kind !== 'lab' && !PLANS[this.kind] && wide ? .07 : 0; this.c.setViewOffset(w, h, w * this.sx, h * this.sy, w, h); this.c.updateProjectionMatrix(); this.dirty = 1; }
  drag() { const c = this.r.domElement; let p = null; c.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (!p) return; this.v.az -= (e.clientX - p[0]) * .006; if (e.pointerType === 'mouse') this.v.pol = Math.min(1.45, Math.max(.05, this.v.pol + (e.clientY - p[1]) * .005)); p = [e.clientX, e.clientY]; this.dirty = 1; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => p = null); }
  look() {
    this.arm && this.arm.hose();
    const v = this.v, f = this.focus, tgt = this.close && this.arm ? this.arm.tw.getWorldPosition(V()) : (f || v.t).clone(), R0 = (this.close ? 3 : f ? this.fR || 6.3 : v.R) * (f ? Math.max(1, 1.2 / this.c.aspect) : this.fit); if (!this.cur) { this.cur = tgt.clone(); this.cR = R0; } const k = this.close ? .1 : .075; this.cur.lerp(tgt, k); this.cR = mix(this.cR, R0, k); this.moving = Math.abs(this.cR - R0) > .01 || this.cur.distanceTo(tgt) > .01;
    const az = v.az + (this.bare && !reduce ? Math.sin(this.t * .06) * .16 : 0), R = this.cR; this.c.position.set(this.cur.x + R * Math.cos(v.pol) * Math.cos(az), Math.max(.15, this.cur.y + R * Math.sin(v.pol)), this.cur.z + R * Math.cos(v.pol) * Math.sin(az)); this.c.lookAt(this.cur);
  }
  /* 동작 큐: [단계, 비율, 목표 자세(또는 null), 끝날 때, 시작할 때] */
  push(...segs) { for (const [step, d, to, end, start, cap] of segs) this.q.push({ step, d, to, end, start, cap }); }
  tick(dt) {
    this.t += dt; let left = dt, guard = 0;
    while (left > 0 && guard++ < 40) {
      if (!this.q.length && !this.next()) { this.idle = 1; break; } this.idle = 0; const s = this.q[0];
      if (!s.on) { s.on = 1; s.e = 0; s.from = this.arm.p; s.start && s.start(); if (s.to) { s.go = { ...s.to }; while (s.go.yaw - s.from.yaw > PI) s.go.yaw -= 2 * PI; while (s.go.yaw - s.from.yaw < -PI) s.go.yaw += 2 * PI; if (s.to.keepYaw) s.go.yaw = s.to.yaw; } }
      const u = Math.min(left, s.d - s.e); s.e += u; left -= u; this.step = s.step; this.cap = s.cap; if (s.go) this.arm.set(lerpPose(s.from, s.go, ease(s.e / s.d))); if (s.e >= s.d - 1e-9) { this.q.shift(); s.end && s.end(); }
    }
    this.move(dt); const tw = this.tweens; this.tweens = []; this.tweens = tw.filter(w => { w.e += dt; const t = Math.min(1, w.e / w.d); w.f(ease(t)); if (t >= 1) { w.end && w.end(); return false; } return true; }).concat(this.tweens);
  }
  tween(d, f, end) { this.tweens.push({ e: 0, d, f, end }); }
  see(b, from) { // 비전 인식: 집을 박스를 진한 회색으로 표시
    if (this.last) { this.last.material = this.last.userData.mat; this.last = null; } b.material = M.hot; const p = b.getWorldPosition(V()), o = from; this.scan.visible = true;
    const dir = p.clone().sub(o), len = dir.length(); this.scan.scale.set(.85, len, .85); this.scan.position.copy(o).addScaledVector(dir, .5); this.scan.quaternion.setFromUnitVectors(V(0, -1, 0), dir.normalize());
  }
  unsee() { this.scan.visible = false; }
body(w, d) { const h = .72, g = group(box(w, .55, d, M.dark, 0, .415, 0, .03), box(w, .035, d, M.white, 0, h - .015, 0, .012), box(w * .9, .06, d * .9, M.grey, 0, .13, 0, .012), blob(w * 1.7, d * 1.8, .5)); for (const s of [-1, 1]) { g.add(box(.006, .44, .006, M.grey, 0, .42, s * (d / 2 + .001), .002), box(.2, .13, .012, M.light, -w * .24, .55, s * (d / 2 + .002), .004), box(.14, .16, .012, M.light, w * .3, .33, s * (d / 2 + .002), .004)); [0, 1, 2].forEach(i => { const b = cyl(.018, .02, i === 1 ? M.alert : i ? M.light : M.lamp, w * .22 + i * .065, .56, s * (d / 2 + .006)); b.rotation.x = PI / 2; g.add(b); }); } for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = cyl(.06, .05, M.foam, x * w * .4, .06, z * d * .4); c.rotation.x = PI / 2; g.add(c, cyl(.02, .1, M.grey, x * w * .47, .05, z * d * .47), cyl(.045, .015, M.grey, x * w * .47, .008, z * d * .47)); } return g; }
    camPost(g, x, z, H) { g.add(cyl(.026, H - .7, M.white, x, .7 + (H - .7) / 2, z), box(.09, .09, .3, M.dark, x + .05, H, z, .03)); for (const s of [-.08, .08]) { const l = cyl(.024, .02, M.lens, x + .1, H, z + s); l.rotation.z = PI / 2; g.add(l); } return V(x + .1, H, z); }
  zone(r, x, z) { const c = new THREE.Mesh(new THREE.RingGeometry(r - .022, r, 96), this.zoneMat); c.rotation.x = -PI / 2; c.position.set(x, .012, z); this.fillMat = new THREE.MeshBasicMaterial({ color: 0x3a3a3a, transparent: true, opacity: .2, depthWrite: false }); const f = new THREE.Mesh(new THREE.CircleGeometry(r, 96), this.fillMat); f.rotation.x = -PI / 2; f.position.set(x, .008, z); this.s.add(c, f); this.zoneFill = f; f.visible = false; }
  halt(on) { this.halted = on; this.guy.visible = on; this.zoneMat.color.setHex(on ? 0x1a1a1a : 0x1a1a1a); this.zoneMat.opacity = on ? .9 : .16; this.zoneFill.visible = on; if (this.gt) this.gt.lamp.material = on ? M.alert : M.lamp; this.dirty = 1; }
  world(b) { this.s.attach(b); return b; }

  /* ---------- 롤테이너 적재 ---------- */
  make_pal() { // 현장 배치: 앞에 조작반, 왼쪽 롤테이너, 오른쪽 팔레트, 뒤에서 들어오는 컨베이어
    const s = this.s, base = this.body(1.0, 1.0); s.add(base); this.arm = new Arm('down', 1.05, .82, .36, [.3, .44], 'foam'); this.arm.min = .5; s.add(this.arm.root);
    const cv = rollers(4.8); cv.position.set(-2.05, 0, -1.3); s.add(cv, box(.04, .1, .74, M.dark, .37, .8, -1.3)); for (const z of [-1.75, -.85]) s.add(box(.06, 1.5, .06, M.white, -3.7, .75, z)); s.add(box(.16, .12, .98, M.white, -3.7, 1.5, -1.3, .04), box(.05, .01, .5, M.lens, -3.7, 1.435, -1.3, .004));
    const a = pole(-2.35, -.72, 2.75, -1.42, -.1), b = pole(.75, -1.95, 2.55, 0, -1.4); s.add(a.g, b.g); this.eye = b.eye; this.eye2 = a.eye; this.gt = gate(); this.gt.g.position.set(.4, 0, .82); s.add(this.gt.g);
    this.scan2 = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 4, 1, true), M.glass); this.scan2.visible = false; s.add(this.scan2); { const o = this.eye2, dir = V(-1.42, .9, 0).sub(o), len = dir.length(); this.scan2.scale.set(1.5, len, 1.5); this.scan2.position.copy(o).addScaledVector(dir, .5); this.scan2.quaternion.setFromUnitVectors(V(0, -1, 0), dir.normalize()); }
    const pl = pallet(); pl.position.set(1.4, 0, 0); s.add(pl); const pk = new Packer(1.1, 1.1, 1.3); this.sizes = [[.23, .115, .12], [.3, .125, .2], [.335, .08, .2], [.335, .22, .255], [.4, .135, .3]]; for (let i = 0; i < 60; i++) { const [w, h, d] = pick([[.4, .27, .3], [.5, .25, .35], [.4, .2, .3], [.335, .22, .255]]), f = pk.fit(w, h, d); if (!f) continue; const q = carton(w, h, d); q.position.set(1.4 + f.x, .15 + f.y + h / 2, f.z); q.rotation.y = f.rot ? PI / 2 : 0; s.add(q); }
    s.add(fence(2.35, -2.2, 2.35, 1.2), fence(-3.1, -2.2, 2.35, -2.2)); this.zone(2.9, 0, 0); this.guy.position.set(-1.35, 0, 1.75); this.man = person(); this.man.visible = false; s.add(this.man);
    this.line = []; this.gap = 10; this.since = 99; this.maxq = 6; this.cart(true); this.arm.set(this.arm.pose(-.35, 2.0, -.85)); for (let i = 0; i < 3; i++) { this.feed(); this.line[i].position.x = -i * .52; }
  }
  cart(pre) {
    const g = this.rt = cage(); g.position.set(-1.42, 0, 0); this.s.add(g); this.pk = new Packer(1.1, 1.2, 1.5); this.n = 0;
    if (pre) for (let i = 0; i < 110; i++) { const [w, h, d] = pick(this.sizes), f = this.pk.fit(w, h, d); if (!f) continue; const b = carton(w, h, d); b.position.set(-f.x, .19 + f.y + h / 2, f.z); b.rotation.y = f.rot ? PI / 2 : 0; if (f.y > .62) { if (f.y > .8) break; } g.add(b); this.n++; }
  }
  feed() { const [w, h, d] = pick(this.sizes), b = carton(w, h, d); b.position.set(-4.3, .75 + h / 2, -1.3); this.s.add(b); this.line.push(b); this.since = 0; }
  /* 롤테이너 교체: 현장 영상의 순서 그대로 */
  swap() {
    const A = this.arm, old = this.rt, m = this.man, go = (o, d, ...p) => { let i = 0; const run = () => { if (i >= p.length - 1) return; const a = p[i], b = p[++i], L = d / (p.length - 1); this.tween(L, t => { o.position.x = mix(a[0], b[0], t); o.position.z = mix(a[1], b[1], t); }, run); }; run(); }, nudge = (o, d) => this.tween(d, t => o.position.x = -1.42 + .05 * Math.sin(t * PI));
    this.push([4, 1.6, A.pose(.1, 2.1, -.7), null, () => { m.visible = true; go(m, 2.8, [.5, 3.4], [.38, 1.45]); }, ['작업 완료', '로봇이 팔을 들어 올리고 롤테이너 작업을 멈춥니다.']], [4, 2.6, null, () => this.gt.lamp.material = M.alert, null, ['비상정지', '작업자가 조작반의 비상정지 버튼을 누릅니다.']],
      [4, 5.4, null, () => this.s.remove(old), () => { go(m, 1.2, [.38, 1.45], [-1.42, 1.25]); this.tween(1.2, () => {}, () => { go(old, 4.1, [-1.42, 0], [-1.42, 2.3], [-6.5, 2.7]); go(m, 4.1, [-1.42, 1.25], [-1.42, 3.45], [-5.4, 3.0]); }); }, ['롤테이너 배출', '적재가 끝난 롤테이너를 배출합니다.']],
      [4, 5.2, null, null, () => { this.cart(false); const n = this.rt; n.position.set(-6.5, 0, 2.7); go(n, 4.6, [-6.5, 2.7], [-1.42, 2.3], [-1.42, 0]); go(m, 4.6, [-5.4, 3.1], [-1.42, 3.5], [-1.42, 1.3]); }, ['빈 롤테이너 투입', '빈 롤테이너를 로봇 옆자리로 밀어 넣습니다.']],
      [4, 1.6, null, null, () => nudge(this.rt, 1.4), ['자리 맞추기', '열린 면이 로봇을 향하도록 롤테이너를 맞춥니다.']], [4, 4.2, null, () => this.gt.lamp.material = M.lamp, () => go(m, 1.2, [-1.42, 1.3], [.38, 1.45]), ['리셋', '비상정지를 해제하고 리셋 버튼을 3초간 누릅니다.']],
      [4, 1.8, null, () => go(m, 2.4, [.38, 1.45], [.9, 3.6]), null, ['작업 시작', '화면에서 시작을 누르면 로봇이 다시 움직입니다.']], [4, 1.2, A.pose(-.35, 2.0, -.85), () => { this.tween(1.4, () => {}, () => m.visible = false); }, null, ['작업 시작', '화면에서 시작을 누르면 로봇이 다시 움직입니다.']]);
  }
  next() {
    const A = this.arm, k = this.T / 10; if (this.full) { this.full = 0; this.unsee(); this.swap(); return true; }
    const b = this.line[0]; if (!b || b.position.x < -.01) { this.step = 0; this.cap = null; this.unsee(); return false; }
    const { w, h, d } = b.userData, f = this.pk.fit(w, h, d); if (!f) { this.full = 1; return this.next(); }
    /* 그리퍼가 롤테이너 벽에 닿지 않도록 박스 중심에서 비켜 잡는다 */
    const phi = f.rot ? PI / 2 : 0, [pw, pd] = A.pad, hx = (f.rot ? pd : pw) / 2 + .02, hz = (f.rot ? pw : pd) / 2 + .02, bx = -f.x, lim = (v, H) => Math.max(-H, Math.min(H, v)), ox = lim(bx, .55 - hx) - bx, oz = lim(f.z, .6 - hz) - f.z, px = f.rot ? -oz : ox, pz = f.rot ? ox : oz;
    const cx = -1.42 + bx + ox, cz = f.z + oz, top = .75 + h, ty = .19 + f.y + h, peak = this.pk.a.reduce((m, v) => Math.max(m, v), 0), over = .19 + peak + .07 + h, via = Math.max(1.12, over - h) + h, P = (x, y, z, p = 0, tl = 0) => ({ ...A.pose(x, y, z, p), tl }), look = ['인식', '위쪽 카메라가 박스의 크기와 롤테이너의 적재 상태를 읽습니다.'];
    /* 로봇 쪽으로 열린 면을 지나 쌓인 박스 위로 밀어 넣고 내려놓는다 */
    const sz = Math.max(-.3, Math.min(.3, cz * .6)), slide = ['넣기', '로봇 쪽으로 열린 면을 통해 박스를 롤테이너 안으로 넣습니다.'], out = Math.max(over, ty + .2);
    this.push([0, 1.3 * k, P(px, top + .2, -1.3 + pz), () => { this.unsee(); }, () => { this.see(b, this.eye); this.scan2.visible = true; }, look], [1, .7 * k, P(px, top + .012, -1.3 + pz)], [1, .45 * k, P(px, top - .004, -1.3 + pz), () => { A.grab(b); this.line.shift(); this.scan2.visible = false; }, null, ['흡착', '스펀지 그리퍼를 눌러 밀착시키고 진공으로 붙잡습니다.']], [2, .75 * k, P(px * .9, top + .42, -1.2 + pz), null, null, ['들어 올리기', '박스를 수직으로 들어 올립니다.']],
      [2, .85 * k, P(-.34, via + .06, -.62, phi * .5, .3), null, null, ['이동', '롤테이너의 열린 면 앞으로 박스를 돌립니다.']], [2, .75 * k, P(-.58, via, sz, phi), null, null, ['이동', '롤테이너의 열린 면 앞으로 박스를 돌립니다.']], [3, 1.15 * k, P(cx, over, cz, phi), null, null, slide], [3, .75 * k, P(cx, ty + .002, cz, phi)],
      [3, .35 * k, null, () => { A.drop(); this.last = b; this.rt.attach(b); b.position.set(bx, .19 + f.y + h / 2, f.z); b.rotation.set(0, phi, 0); this.count++; this.n++; }, null, ['놓기', '진공을 풀고 박스가 자리 잡기를 기다립니다.']], [0, .6 * k, P(cx, out, cz, phi), null, () => this.scan2.visible = true, look], [0, .8 * k, P(-.55, Math.max(1.25, out), sz, phi), null, null, look], [0, 1.55 * k, P(-.25, 1.6, -.8), () => this.scan2.visible = false, null, look]); return true;
  }
  move(dt) {
    if (this.kind === 'pal') { this.since += dt; if (this.since >= this.gap) { if (this.line.length < this.maxq) { this.feed(); this.over = 0; } else this.over = 1; } this.line.forEach((b, i) => { const lim = -i * .52; b.position.x = Math.min(lim, b.position.x + dt * .7); }); }
    else if (this.kind === 'depal') this.out = this.out.filter(b => { b.position.x -= dt * .55; if (b.position.x < -4.6) { this.s.remove(b); b.geometry.dispose(); return false; } return true; });
    else this.out = this.out.filter(b => { b.position.x -= dt * .62; if (this.bare && b.position.x < -2.1) b.visible = false; if (b.position.x > -7.25) return true; this.sort(b); return false; });
  }

  /* ---------- 팔레트 해체 ---------- */
  make_depal() {
    const base = this.body(1.1, 1.0); base.position.x = -.12; this.s.add(base); this.eye = this.camPost(base, -.38, -.36, 2.45); this.arm = new Arm('down', 1.08, .82, .34, [.42, .32]); this.s.add(this.arm.root);
    const cv = rollers(5); cv.position.set(-2, 0, 1.3); this.s.add(cv); this.zone(2.75, .25, .1); this.guy.position.set(2.45, 0, 1.6); this.out = [];
    this.s.add(fence(-2.3, -1.5, 2.5, -1.5), fence(2.5, -1.5, 2.5, .4)); this.gt = gate(); this.gt.g.position.set(2.98, 0, .4); this.s.add(this.gt.g); this.man = person(); this.man.visible = false; this.jk = jack(); this.jk.visible = false; this.s.add(this.man, this.jk);
    this.load(1); this.arm.set(this.arm.pose(.3, 1.9, .8));
  }
  load(first) {
    const g = this.pl = group(pallet()); g.position.x = 1.4; this.s.add(g); const pk = new Packer(1.1, 1.1, first ? 1.2 : 1.45); this.st = [];
    const S = [[.6, .45, .5], [.59, .235, .415], [.55, .24, .4], [.5, .3, .4], [.45, .25, .3], [.41, .28, .31], [.4, .14, .285], [.4, .2, .3], [.39, .145, .29], [.355, .2, .205], [.34, .21, .25]];
    for (let i = 0, miss = 0; i < 60 && miss < 14; i++) { const [w, h, d] = pick(S), f = pk.fit(w, h, d); if (!f) { miss++; continue; } const b = carton(w, h, d); b.position.set(f.x, .15 + f.y + h / 2, f.z); b.rotation.y = f.rot ? PI / 2 : 0; g.add(b); this.st.push(b); }
    this.st.sort((a, b) => (a.position.y + a.userData.h / 2) - (b.position.y + b.userData.h / 2));
  }
  next_depal() {
    const A = this.arm, k = this.T / 10, P = (x, y, z, p) => A.pose(x, y, z, p);
    if (!this.st.length) { this.unsee(); this.swap_depal(); return true; }
    const b = this.st.pop(), { h, w } = b.userData, x = 1.4 + b.position.x, z = b.position.z, phi = b.rotation.y, top = b.position.y + h / 2, hi = Math.max(top + .25, 1.0 + h);
    this.push([0, 1.6 * k, P(x, top + .22, z, phi), () => this.unsee(), () => this.see(b, this.eye)], [1, .9 * k, P(x, top, z, phi), () => { A.grab(b); this.s.attach(b); }], [1, .35 * k, null], [2, 1.1 * k, P(x - .05, hi, z, phi)], [2, 2.3 * k, P(0, Math.max(1.05 + h, 1.2), 1.3, 0)],
      [3, 1.0 * k, P(0, .754 + h, 1.3, 0)], [3, .3 * k, null, () => { A.drop(); b.rotation.set(0, 0, 0); b.position.set(0, .75 + h / 2, 1.3); this.out.push(b); this.count++; }], [0, .75 * k, P(.05, 1.15 + h, 1.25, 0)], [0, 1.7 * k, P(.75, Math.max(1.5, this.topY() + .35), .45, 0)]); return true;
  }
  /* 팔레트 교체: 롤테이너 교체와 같은 순서, 핸드 파렛트 트럭 사용 */
  swap_depal() {
    const A = this.arm, m = this.man, J = this.jk, old = this.pl, H = PI / 2, IN = [1.4, 0, 0], T = [1.4, 1.75, 0], S = [2.2, 1.95, H], F = [7, 1.95, H], G = [2.95, 1.1], hold = () => { const v = J.localToWorld(V(0, 0, 1.5)); m.position.set(v.x, 0, v.z); };
    const walk = (d, ...p) => { let i = 0; const run = () => { if (i >= p.length - 1) return; const a = p[i], b = p[++i]; this.tween(d / (p.length - 1), t => m.position.set(mix(a[0], b[0], t), 0, mix(a[1], b[1], t)), run); }; run(); };
    /* 트럭과 팔레트, 작업자가 함께 움직인다 */
    const roll = (d, load, ...p) => { const len = p.slice(1).map((q, i) => .5 + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), sum = len.reduce((a, b) => a + b); this.tween(d, t => { let u = t * sum, i = 0; while (i < len.length - 1 && u > len[i]) u -= len[i++]; const k = Math.min(1, u / len[i]), a = p[i], b = p[i + 1]; J.position.set(mix(a[0], b[0], k), 0, mix(a[1], b[1], k)); J.rotation.y = mix(a[2], b[2], k); J.updateMatrixWorld(true); hold(); const g = load && load(); if (g) { g.position.set(J.position.x, .035, J.position.z); g.rotation.y = J.rotation.y; } }); }, HOME = [1.4, 3.25], done = ['작업 완료', '팔레트를 다 비운 로봇이 팔을 들어 올리고 멈춥니다.'], go = ['작업 시작', '화면에서 시작을 누르면 로봇이 다시 움직입니다.'];
    this.push([4, 3.6, A.pose(.1, 1.9, .5), null, () => { m.visible = J.visible = true; roll(3.4, 0, F, S, T); }, done], [4, 3, null, () => this.gt.lamp.material = M.alert, () => walk(1.8, HOME, [2.3, 2.6], G), ['비상정지', '작업자가 조작반의 비상정지 버튼을 누릅니다.']],
      [4, 3.4, null, null, () => { walk(1.5, G, [2.3, 2.6], HOME); this.tween(1.6, () => {}, () => roll(1.6, 0, T, IN)); }, ['빈 팔레트 배출', '핸드 팔레트 트럭으로 빈 팔레트를 배출합니다.']], [4, 4.6, null, () => this.s.remove(old), () => roll(4.5, () => old, IN, T, S, F), ['빈 팔레트 배출', '핸드 팔레트 트럭으로 빈 팔레트를 배출합니다.']],
      [4, 5.4, null, () => { this.pl.position.set(1.4, 0, 0); this.pl.rotation.y = 0; }, () => { this.load(); this.pl.position.set(7, 0, 1.95); roll(5.2, () => this.pl, F, S, T, IN); }, ['새 팔레트 투입', '박스가 실린 팔레트를 로봇 옆자리에 내려놓습니다.']], [4, 1.8, null, null, () => roll(1.7, 0, IN, T), ['새 팔레트 투입', '박스가 실린 팔레트를 로봇 옆자리에 내려놓습니다.']],
      [4, 5, null, () => this.gt.lamp.material = M.lamp, () => walk(1.8, HOME, [2.3, 2.6], G), ['리셋', '비상정지를 해제하고 리셋 버튼을 3초간 누릅니다.']], [4, 1.8, null, null, () => walk(1.6, G, [2.3, 2.6], HOME), go], [4, 1.6, A.pose(.75, 1.95, .45), () => roll(3, 0, T, S, F), null, go]);
  }
  topY() { return this.st.reduce((m, b) => Math.max(m, b.position.y + b.userData.h / 2), .15); }

  /* ---------- 컨테이너 하차 ---------- */
  make_unload() { // 현장 배치: 창고 바닥, 도크레벨러, 난간, 안전펜스, 텔레스코픽 컨베이어, 트레일러 위 컨테이너
    const s = this.s, yd = -1.15; this.floor.position.y = yd; this.guy.position.set(-3.6, 0, 1.55); const x0 = -1.6, len = 5.2, cx = x0 + len / 2, W = 2.36, H = 2.42, C = this.C = group(); s.add(C);
    C.add(box(len, .06, W, M.light, cx, -.03, 0), box(len, H, .04, M.wallc, cx, H / 2, -W / 2 - .02), box(.04, H, W, M.wallc, x0 + len, H / 2, 0)); for (let i = 0; i < 25; i++) C.add(box(.09, H - .22, .03, M.wallc, x0 + .2 + i * .2, H / 2, -W / 2 + .012, .012)); for (const z of [-W / 2, W / 2]) C.add(box(.09, H + .08, .09, M.white, x0, H / 2, z, .02), box(len, .09, .09, M.white, cx, H, z, .02)); C.add(box(.09, .09, W, M.white, x0, H, 0, .02), box(.09, H + .08, .09, M.white, x0 + len, H / 2, W / 2, .02), box(len, .1, .05, M.white, cx, -.04, W / 2 + .02, .02));
    /* 지붕: 안이 보이도록 반투명 */
    const rf = new THREE.Mesh(new THREE.PlaneGeometry(len, W), M.roof); rf.rotation.x = -PI / 2; rf.position.set(cx, H + .01, 0); C.add(rf); for (let i = 1; i < 9; i++) C.add(box(.035, .03, W, M.white, x0 + i * len / 9, H + .01, 0, .006));
    /* 열린 문, 트레일러 섀시와 바퀴 */
    const dr = group(box(1.12, H - .06, .04, M.wallc, -.56, H / 2, 0), ...[.5, .8].map(k => cyl(.012, H - .2, M.grey, -k, H / 2, .035))); dr.position.set(x0, 0, -W / 2 - .06); dr.rotation.y = PI - .22; C.add(dr);
    for (const z of [-.45, .45]) C.add(box(len, .16, .1, M.dark, cx, -.16, z, .02)); for (const x of [1.4, 2.5]) for (const z of [-.95, .95]) { const w = cyl(.46, .26, M.foam, x, yd + .47, z, .46, .05), h = cyl(.2, .28, M.light, x, yd + .47, z); w.rotation.x = h.rotation.x = PI / 2; C.add(w, h); } const cb = blob(len * 1.2, W * 1.7, .45); cb.position.set(cx, yd + .006, 0); C.add(cb);
    /* 창고 바닥과 도크레벨러 */
    s.add(box(9, 1.15, 5.6, M.light, -7.42, yd / 2 - .004, 0, .02), box(1.24, .9, 2.1, M.steel, -2.28, yd + .45, 0, .02), box(1.3, .04, 2.1, M.deck, -2.27, -.024, 0, .008), box(.16, .025, 1.9, M.grey, -1.6, -.006, 0, .008)); for (let i = 0; i < 9; i++) s.add(box(1.14, .006, .02, M.steel, -2.27, -.002, -.92 + i * .23, .002));
    for (const z of [-1.02, 1.02]) { s.add(tube([V(-2.86, 0, z), V(-2.86, .84, z), V(-2.8, .93, z), V(-2.7, .95, z), V(-1.86, .95, z), V(-1.76, .93, z), V(-1.7, .84, z), V(-1.7, 0, z)], .021, M.white, false, 80)); for (const x of [-2.47, -2.09]) s.add(cyl(.018, .95, M.white, x, .475, z)); }
    if (!this.bare) s.add(fence(-5.35, -1.35, -2.95, -1.35), fence(-5.35, 1.35, -4.1, 1.35));
    /* 텔레스코픽 컨베이어: 고정 본체와 두 단의 붐 */
    const tb = group(box(2.15, .56, 1.0, M.white, 0, .4, 0, .03), box(2.15, .1, 1.08, M.light, 0, .67, 0, .02), box(2.1, .015, .74, M.dark, 0, .727, 0, .004), box(2.0, .12, .9, M.dark, 0, .07, 0, .02), blob(3, 2, .4)); [[-.62, .5], [.05, .38], [.62, .44]].forEach(([x, w]) => tb.add(box(w, .34, .16, M.white, x, .42, .57, .015), box(w - .06, .28, .01, M.light, x, .42, .652, .004), box(w + .02, .05, .2, M.grey, x, .615, .57, .01))); [0, 1, 2].forEach(i => { const q = cyl(.016, .016, i === 2 ? M.alert : i ? M.grey : M.lamp, -.72 + i * .07, .5, .662); q.rotation.x = PI / 2; tb.add(q); }); tb.position.x = -6.3; s.add(tb);
    const boom = (l, w) => group(box(l, .13, w, M.white, 0, .645, 0, .02), box(l, .014, w - .14, M.dark, 0, .727, 0, .004), box(.05, .15, w + .02, M.grey, l / 2, .65, 0, .01)); this.b1 = boom(2.0, .9); this.b2 = boom(2.0, .82); s.add(this.b1, this.b2);
    /* 이동형 로봇: 검은 캐비닛 뒤에 롤러 컨베이어가 붙어 다닌다 */
    this.rob = group(); s.add(this.rob); const base = this.body(1.08, .92); this.rob.add(base); this.eye0 = this.camPost(base, -.42, -.36, 1.75); this.arm = new Arm('fwd', .85, .78, .28, [.32, .42]); this.arm.ceil = 1.86; this.arm.hh = .5; this.rob.add(this.arm.root); const inner = rollers(1.3, .74, .745); inner.position.set(-1.33, 0, 0); this.rob.add(inner);
    this.zone(1.5, -3.6, 0); this.out = []; if (!this.bare) for (const [x, z] of [[-7.75, .85], [-7.75, -.85]]) { const p = person(); p.position.set(x, 0, z); s.add(p); }
    this.bins = [[-8.7, 1.25], [-8.95, 0], [-8.7, -1.25]].map(([x, z]) => { const p = pallet(); p.position.set(x, 0, z); s.add(p); return { x, z, n: 0, b: [] }; }); this.wall(); this.at(0); this.arm.set({ yaw: 0, r: .5, y: 1.35, phi: 0 });
  }
  /* 로봇 위치에 맞춰 붐을 늘이고 줄인다 */
  at(x) { this.rx = x; this.rob.position.x = x; const f2 = Math.max(-5.2, x - 1.85), f1 = Math.max(-5.24, (f2 - 5.25) / 2 + .1); this.b2.position.x = f2 - 1; this.b1.position.x = f1 - 1; }
  wall() {
    this.kept = []; this.st = []; for (let l = 0; l < 4; l++) for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const b = carton(.366, .35, .55); b.position.set(1.36 + l * .372 + (l < 3 ? rnd() * .014 : 0), .175 + r * .35, (c - 1.5) * .565 + (rnd() - .5) * .008); b.userData.l = l; this.C.add(b); (l < 3 ? this.st : this.kept).push(b); }
  }
  next_unload() {
    const A = this.arm, k = this.T / 10, rest = { yaw: 0, r: .5, y: 1.35, phi: 0 }, drive = (a, b, d) => this.tween(d, t => this.at(mix(a, b, t)));
    if (!this.st.length) {
      const fr = this.rx, sl = (a, b, d) => this.tween(d, t => this.C.position.x = mix(a, b, t));
      this.push([4, 5, rest, null, () => { this.unsee(); drive(fr, -3.45, 4.8); }, ['후진', '하차를 마친 로봇이 도크레벨러를 지나 물러납니다.']], [4, 3.4, null, null, () => sl(0, 11, 3.3), ['컨테이너 출차', '빈 컨테이너가 도크를 떠납니다.']], [4, 3.6, null, null, () => { this.kept.forEach(b => { this.C.remove(b); b.geometry.dispose(); }); this.wall(); sl(11, 0, 3.5); }, ['컨테이너 접안', '다음 컨테이너가 도크에 붙습니다.']], [4, 5.2, null, null, () => drive(-3.45, 0, 5), ['진입', '로봇이 도크레벨러를 건너 들어가고, 컨베이어 붐이 따라 늘어납니다.']]); return true;
    }
    const l = this.st[0].userData.l, tx = l * .372; if (Math.abs(this.rx - tx) > .01) { const f = this.rx; this.push([4, 2.6, rest, null, () => drive(f, tx, 2.5)]); return true; }
    const lay = this.st.filter(b => b.userData.l === l).sort((a, b) => (Math.abs(b.position.y - a.position.y) > .1 ? b.position.y - a.position.y : a.position.z - b.position.z)), b = lay[0]; this.st.splice(this.st.indexOf(b), 1);
    const { w, h } = b.userData, x = b.position.x - w / 2 - this.rx, y = b.position.y, z = b.position.z, P = (X, Y, Z, p) => A.pose(X, Y, Z, p), side = -1, cy = Math.max(1.3, Math.min(y, 1.5)), rear = P(-.9, .755 + h / 2, 0, PI);
    const mid = { yaw: side * PI / 2, r: .3, y: cy, phi: side * PI / 2, keepYaw: 1 }, r1 = { yaw: side * PI, r: .5, y: 1.16, phi: side * PI, keepYaw: 1 }, r2 = { ...r1, r: rear.r, y: rear.y + .003 };
    this.push([0, 1.35 * k, P(x - .14, y, z, 0), () => this.unsee(), () => this.see(b, this.eye0.clone().add(this.rob.position))], [1, .6 * k, P(x - .012, y, z, 0)], [1, .45 * k, P(x + .004, y, z, 0), () => { this.world(b); A.grab(b); }, null, ['흡착', '흡착 컵을 박스 앞면에 눌러 붙이고 진공을 겁니다.']],
      [2, .5 * k, P(x, Math.min(y + .035, 2.0), z, 0), null, null, ['들어 올리기', '아래 박스와 쓸리지 않게 살짝 들어 올립니다.']], [2, .9 * k, P(x - .3, Math.min(y + .035, 2.0), z * .85, 0), null, null, ['당기기', '벽처럼 쌓인 줄에서 박스를 곧게 빼냅니다.']], [2, .85 * k, P(.6, cy, z * .4, 0)], [2, 1.15 * k, mid], [2, 1.1 * k, r1], [3, .75 * k, { ...r2, y: r2.y + .03 }], [3, .3 * k, r2],
      [3, .3 * k, null, () => { A.drop(); this.world(b); b.position.y = .755 + h / 2; b.rotation.set(0, 0, 0); this.out.push(b); this.count++; }], [0, .5 * k, { ...r1, r: .3 }], [0, .7 * k, mid], [0, .55 * k, { ...rest, keepYaw: 1 }]); return true;
  }
  sort(b) { const bin = this.bins[Math.floor(rnd() * 3)]; if (bin.n >= 8) { bin.b.forEach(o => { this.s.remove(o); o.geometry.dispose(); }); bin.b = []; bin.n = 0; } const i = bin.n++; bin.b.push(b); const a = b.position.clone(), t = V(bin.x + (i % 2 - .5) * .42, .15 + .175 + Math.floor(i / 4) * .35, bin.z + ((i >> 1) % 2 - .5) * .56); this.tween(1.6, u => { b.position.lerpVectors(a, t, u); b.position.y += Math.sin(u * PI) * .45; }, () => b.material = b.userData.mat); }

  /* ---------- TDL LAB: 실제 구역 구성(6곳)을 따른 배치. 피킹, 토트 보관, 팔레트 보관 / 분류 / 하차·적재, 비전홀 ---------- */
  make_lab() {
    const s = this.s; this.st = []; const padM = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 1, envMapIntensity: .3 }), slab = mesh(rgeo(13.7, .04, 9.6, .02), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1, envMapIntensity: .45 }), 0, -.012, 0); slab.castShadow = false; s.add(slab);
    /* 바닥 글자 */
    const label = (g, text, w, d) => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const t = new THREE.CanvasTexture(c), draw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 512, 96); x.font = '600 62px "Pretendard Variable",Pretendard,sans-serif'; x.fillStyle = '#c4c4c4'; x.textBaseline = 'middle'; x.fillText(text, 4, 50); t.needsUpdate = true; this.dirty = 1; }; t.anisotropy = 8; draw(); document.fonts && document.fonts.load('600 62px "Pretendard Variable"', text).then(draw, () => {}); const p = new THREE.Mesh(new THREE.PlaneGeometry(2.24, .42), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.rotation.x = -PI / 2; p.position.set(-w / 2 + 1.26, .036, d / 2 - .26); g.add(p); };
    const put = (name, x, z, w, d, fn, k = 1, R = 7.3) => { const g = group(); g.position.set(x, 0, z); const pad = mesh(rgeo(w, .06, d, .03), padM, 0, 0, 0); pad.castShadow = false; g.add(pad); label(g, name, w, d); const o = group(); o.position.y = .03; o.scale.setScalar(k); g.add(o); s.add(g); this.st.push({ g, R, run: fn(o) }); };
    const cart = (n, hot) => { const c = carton(n, n * .8, n); if (hot) c.material = M.hot; return c; }, amr = (w = .8, d = .56) => group(box(w, .17, d, M.white, 0, .15, 0, .06), box(w * .9, .1, d * .9, M.dark, 0, .07, 0, .03), box(.012, .03, d * .5, M.lens, w / 2, .16, 0, .005));
    const shelf = (g, w, h, d, lv, cols, x = 0, z = 0, skip = () => 0) => { for (const a of [-w / 2, w / 2]) for (const b of [-d / 2, d / 2]) g.add(box(.035, h, .035, M.white, x + a, h / 2, z + b)); for (let l = 0; l < lv; l++) { const y = .12 + l * (h - .12) / lv; g.add(box(w, .025, d, M.white, x, y, z)); for (let c = 0; c < cols; c++) if (!skip(l, c)) g.add(box(w / cols * .74, (h / lv) * .55, d * .74, pick(M.cards)[0], x - w / 2 + (c + .5) * w / cols, y + .013 + (h / lv) * .275, z)); } };
    const tote = m => group(box(.4, .24, .34, m || M.light, 0, .12, 0, .03), box(.34, .02, .28, M.dark, 0, .235, 0, .01));
    /* 정해진 시각의 지점들을 부드럽게 잇는다: [시각, x, y, z] */
    const along = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], u = sm(t, a[0], b[0]); return [1, 2, 3].map(j => mix(a[j], b[j], u)); };

    /* 스마트글라스와 AMR 피킹 */
    put('피킹', -4.2, -2.85, 3.8, 3.1, g => {
      for (const x of [-1.15, 0, 1.15]) shelf(g, 1.0, 1.6, .42, 3, 2, x, -1.05); const r = amr(); r.add(box(.6, .02, .46, M.white, 0, .55, 0)); for (const x of [-.3, .3]) for (const z of [-.23, .23]) r.add(box(.025, .85, .025, M.white, x, .64, z)); r.add(box(.64, .02, .48, M.white, 0, 1.05, 0));
      const a = cart(.26, 1), b = cart(.26, 1), p = person(); p.add(box(.05, .05, .24, M.lens, .1, 1.58, 0, .012)); const v = new THREE.Mesh(new THREE.PlaneGeometry(.62, .4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false })), fr = group(...[-1, 1].map(k => box(.5, .02, .02, M.lamp, 0, k * .17, 0, .004)), ...[-1, 1].map(k => box(.02, .36, .02, M.lamp, k * .25, 0, 0, .004))); g.add(r, a, b, p, v, fr);
      return t => { t = t / 11 % 1; const x = -1.25 + .35 * sm(t, 0, .12) + 1.15 * sm(t, .4, .54) + 1.0 * sm(t, .8, .95), u = sm(t, .22, .35), w = sm(t, .62, .75), first = t < .4, tx = first ? -.9 : .25; r.position.set(x + .1, 0, .15); p.position.set(x - .55, 0, -.25); p.rotation.y = mix(0, PI / 2 * .8, sm(t, .1, .16) - sm(t, .35, .4) + sm(t, .5, .56) - sm(t, .76, .82));
        const at = (o, u, sx, y1) => o.position.set(mix(sx, x + .1, u), mix(.78, y1, u) + Math.sin(PI * u) * .3, mix(-.86, .15, u)); at(a, u, -.9, .67); at(b, w, .25, 1.17); const look = (t > .1 && t < .24) || (t > .5 && t < .64); fr.visible = v.visible = look; fr.position.set(tx, .78, -.72); v.position.set(x - 1.05, 1.66, -.5); a.visible = b.visible = t < .96; };
    });
    /* 보관대를 오르는 로봇이 토트를 꺼내 미니 AGV에 싣는다 */
    put('토트 보관', 0, -2.85, 3.8, 3.1, g => {
      const y = l => .12 + l * .44, sk = (l, c) => l === 3 && c === 1; for (const x of [-.95, .95]) for (const z of [-1.3, -.85]) g.add(box(.035, 2.35, .035, M.white, x, 1.175, z)); for (const x of [-.32, .32]) g.add(box(.03, 2.35, .03, M.white, x, 1.175, -.85));
      for (let l = 0; l < 5; l++) { g.add(box(1.94, .025, .48, M.white, 0, y(l), -1.08)); for (let c = 0; c < 4; c++) if (!sk(l, c)) { const o = tote(pick([M.light, M.steel, M.white])); o.position.set(-.7 + c * .467, y(l) + .013, -1.08); g.add(o); } }
      const X = -.233, r = group(box(.46, .1, .5, M.white, 0, .05, 0, .035), box(.38, .06, .54, M.dark, 0, .02, 0, .02), box(.46, .02, .02, M.lens, 0, .06, .25)), b = tote(M.accent); g.add(r);
      const bot = () => { const q = group(box(.46, .13, .4, M.white, 0, .1, 0, .04), box(.4, .06, .34, M.dark, 0, .05, 0, .02), box(.012, .025, .2, M.lens, .23, .11, 0, .004)); q.add(blob(.8, .7)); return q; }, bs = [bot(), bot()], d = rollers(.9, .5, .5); d.position.set(1.35, 0, .75); const p = person(); p.position.set(1.5, 0, 1.22); g.add(...bs, d, p, b); const T = 9;
      const K = [[0, X, 0, -.45], [.06, X, 0, -.6], [.26, X, 1.3, -.6], [.38, X, 1.3, -.6], [.56, X, 0, -.6], [.62, X, 0, -.3], [.74, X, 0, -.3], [.8, X, 0, -.45], [1, X, 0, -.45]];
      /* AGV 한 대의 두 주기: 받는 자리에서 기다리다가 작업대로 가고, 바깥 길로 돌아온다 */
      const Q = [[0, X, 0, .25], [.74, X, 0, .25], [.82, X, 0, .75], [.95, .62, 0, .75], [1.12, .62, 0, .75], [1.2, .62, 0, 1.2], [1.38, -1.2, 0, 1.2], [1.48, -1.2, 0, .25], [1.6, -.9, 0, .25], [1.76, -.9, 0, .25], [1.9, X, 0, .25], [2, X, 0, .25]];
      return t => { const n = Math.floor(t / T), u = t / T % 1, q = along(K, u); r.position.set(...q); bs.forEach((o, i) => { const v = u + ((n + i) % 2), a = along(Q, v), c = along(Q, Math.min(2, v + .004)); o.position.set(...a); if (Math.hypot(c[0] - a[0], c[2] - a[2]) > .001) o.rotation.y = Math.atan2(-(c[2] - a[2]), c[0] - a[0]); });
        const e = sm(u, .28, .36), h = sm(u, .64, .72), m = along(Q, u), f = sm(u, .95, 1); if (h === 0) b.position.set(X, mix(y(3) + .013, q[1] + .11, sm(u, .3, .36)), mix(-1.08, q[2], e)); else b.position.set(mix(m[0], 1.2, f), mix(mix(.11, .17, h), .5, f) + Math.sin(PI * f) * .12, mix(mix(q[2], m[2], h), .75, f)); };
    });
    /* 4-way 셔틀: 랙 안에서 앞뒤와 좌우로 움직여 팔레트를 넣고 뺀다 */
    put('팔레트 보관', 4.2, -2.85, 3.8, 3.1, g => {
      const xs = [-.35, .5, 1.35], zs = [-1.1, -.25], ly = [.18, 1.12], lane = .6, L = -1.3; for (const x of [-.78, .075, .925, 1.78]) for (const z of [-1.52, -.68, .18, 1.0]) g.add(box(.05, 2.05, .05, M.white, x, 1.025, z)); for (const y of ly) { for (const z of [-1.52, -.68, .18, 1.0]) g.add(box(2.6, .06, .04, M.white, .5, y - .05, z)); for (const x of xs) for (const k of [-.24, .24]) g.add(box(.05, .035, 1.7, M.grey, x + k, y - .02, -.68)); for (const k of [-.24, .24]) g.add(box(2.6, .035, .05, M.grey, .5, y - .02, lane + k)); }
      const load = hot => { const o = pallet(); o.scale.setScalar(.66); for (let i = 0; i < 8; i++) { const c = box(.52, .36, .52, hot ? M.hot : pick(M.cards), (i % 2 - .5) * .54, .33 + (i >> 2) * .365, ((i >> 1) % 2 - .5) * .54, .014); o.add(c); } return o; };
      ly.forEach((y, l) => xs.forEach((x, i) => zs.forEach((z, k) => { if (l === 1 && i === 2 && k === 1 || l === 0 && i === 1 && k === 1) return; const o = load(); o.position.set(x, y + .1, z); g.add(o); })));
      const sh = group(box(.58, .07, .58, M.dark, 0, .035, 0, .02), box(.5, .03, .5, M.white, 0, .08, 0, .012), ...[-1, 1].map(k => box(.3, .02, .012, M.lens, 0, .045, k * .292, .004)), ...[-1, 1].map(k => box(.012, .02, .3, M.lens, k * .292, .045, 0, .004))), hot = load(1), cage = group(box(.78, .04, .78, M.grey, 0, -.025, 0, .01)); for (const x of [-.42, .42]) for (const z of [-.42, .42]) g.add(box(.05, 2.25, .05, M.white, L + x, 1.125, lane + z)); g.add(box(.89, .06, .89, M.white, L, 2.27, lane, .015), sh, hot, cage);
      const [A, B] = ly, K = [[0, 1.35, B, -.25], [.08, 1.35, B, -.25], [.24, 1.35, B, lane], [.29, 1.35, B, lane], [.56, L, B, lane], [.6, L, B, lane], [.8, L, A, lane], [1, L, A, lane]];
      return t => { t = t / 22 % 1; const u = t < .5 ? t * 2 : 2 - t * 2, q = along(K, u); sh.position.set(...q); hot.position.set(q[0], q[1] + .1, q[2]); cage.position.set(L, u > .58 ? q[1] : B, lane); };
    }, .92);
    /* 휴머노이드가 물품을 건네면 3D 소터의 로봇이 칸마다 나눠 넣는다 */
    put('분류', 0, 0, 3.8, 1.75, g => {
      const X = [.1, .5, .9, 1.3, 1.7], Y = [.32, .72, 1.12, 1.52]; for (let i = 0; i <= 5; i++) for (const z of [-.72, -.28]) g.add(box(.03, 1.85, .03, M.white, -.1 + i * .4, .925, z)); for (const y of Y) { g.add(box(2.03, .025, .46, M.white, .9, y - .13, -.5)); X.forEach(x => { if (rnd() < .8) g.add(box(.3, .16, .34, pick([M.light, M.steel]), x, y - .035, -.5, .02)); }); } for (const y of [.12, 1.82]) g.add(box(2.7, .03, .03, M.grey, .6, y, -.2)); for (const x of [-.75, ...X]) g.add(box(.02, 1.7, .02, M.grey, x, .97, -.22));
      const h = group(cyl(.24, .16, M.dark, 0, .1, 0), cyl(.055, .55, M.grey, 0, .45, 0), box(.3, .5, .36, M.white, 0, .98, 0, .1), box(.22, .2, .24, M.white, 0, 1.39, 0, .08), box(.03, .06, .18, M.dark, .105, 1.4, 0, .012), blob(.9, .9)), arms = [-1, 1].map(k => { const a = group(cyl(.04, .46, M.white, .23, 0, 0), ball(.06, M.white), ball(.045, M.dark, .46)); a.children[0].rotation.z = PI / 2; a.position.set(.02, 1.1, k * .2); h.add(a); return a; }); h.position.set(-1.22, 0, -.02);
      const tb = group(box(.42, .04, .7, M.white, 0, .62, 0), ...[-.17, .17].map(x => box(.04, .6, .6, M.white, x, .3, 0)), cart(.2)); tb.children[3].position.set(0, .72, -.2); tb.position.set(-1.72, 0, -.02); const bots = [0, 1].map(() => group(box(.3, .05, .26, M.white, 0, 0, 0, .02), box(.26, .05, .05, M.dark, 0, 0, -.14, .012), box(.012, .02, .16, M.lens, .15, 0, 0, .004))), it = [cart(.2, 1), cart(.2, 1)]; g.add(h, tb, ...bots, ...it); const T = 6, D = [-.72, .78], cell = n => [X[(n * 3 + 1) % 5], Y[(n * 7 + 2) % 4]];
      return t => { const n = Math.floor(t / T), u = t / T % 1, k = sm(u, .3, .58) - sm(u, .7, .96), yaw = mix(PI, 0, k), low = u < .3 ? sm(u, .08, .22) : u < .5 ? 1 - sm(u, .3, .42) : sm(u, .56, .64) - sm(u, .68, .76); h.rotation.y = yaw; arms.forEach(a => a.rotation.z = -mix(.25, .72, low));
        bots.forEach((r, i) => { const v = u + ((n + i) % 2), c = cell(n - ((n + i) % 2)), P = [[0, D[0], D[1], 0], [.7, D[0], D[1], 0], [.86, c[0], D[1], 0], [1.04, c[0], c[1], 0], [1.2, c[0], c[1], 0], [1.32, c[0], .2, 0], [1.6, D[0], .2, 0], [1.74, D[0], .2, 0], [1.94, D[0], D[1], 0], [2, D[0], D[1], 0]], q = along(P, v); r.position.set(q[0], q[1] - .05, -.04); const b = it[i], f = sm(v, 1.08, 1.18); if (v < .2) b.position.set(-1.7, .72, -.02); else if (v < .66) { const R = .5; b.position.set(-1.22 + Math.cos(yaw) * R, Math.max(1.1 - Math.sin(mix(.25, .72, low)) * .46 + .02, .72), -.02 - Math.sin(yaw) * R); } else b.position.set(q[0], q[1] + .06, mix(-.04, -.5, f)); b.visible = v < 1.6; }); };
    });
    /* 로봇암 하차(뒤)와 혼합 박스 적재(앞) */
    put('하차·적재', -4.2, 2.6, 3.8, 3.4, g => {
      const zU = -1.12, zP = .72, W = 1.5, H = 1.95; for (const z of [-W / 2, W / 2]) g.add(box(1.3, .05, .05, M.white, -1.65, H, zU + z), box(.05, H, .05, M.white, -1.0, H / 2, zU + z)); g.add(box(1.3, H, .03, M.wallc, -1.65, H / 2, zU - W / 2), box(.03, H, W, M.wallc, -2.3, H / 2, zU), box(1.3, .04, W, M.light, -1.65, .0, zU), box(.05, .05, W, M.white, -1.0, H, zU)); const rf = new THREE.Mesh(new THREE.PlaneGeometry(1.3, W), M.roof); rf.rotation.x = -PI / 2; rf.position.set(-1.65, H + .01, zU); g.add(rf);
      const wall = []; for (let l = 0; l < 2; l++) for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const b = carton(.34, .35, .45); b.position.set(l ? -2.1 : -1.75, .2 + r * .35, zU + (c - 1) * .46); g.add(b); if (!l) wall.push(b); } const bu = this.body(.8, .72); bu.position.set(-.35, 0, zU); const U = new Arm('fwd', .68, .76, .26, [.26, .32]); U.root.position.set(-.35, 0, zU); U.ceil = 1.8; const cu = rollers(1.5, .62, .75); cu.position.set(1.05, 0, zU); g.add(bu, U.root, cu); const ou = carton(.34, .35, .45); g.add(ou), wall.reverse();
      const bd = this.body(.95, .8); bd.position.set(-.05, 0, zP); const A = new Arm('down', .82, .78, .3, [.3, .3]); A.root.position.set(-.05, 0, zP); const pl = pallet(); pl.position.set(1.05, 0, zP); pl.scale.set(.95, 1, .95); const tb = rollers(1.2, .6, .7); tb.position.set(-1.15, 0, zP); g.add(bd, A.root, pl, tb);
      const sp = [], mxs = [[.5, .3, .5], [.42, .36, .5], [.5, .36, .44], [.46, .3, .46]]; for (let i = 0; i < 8; i++) sp.push([(i % 2 - .5) * .52, .15, ((i >> 1) % 2 - .5) * .52]); const bs0 = [], bs = sp.map((p, i) => { const b = carton(...mxs[(i * 3 + (i >> 2)) % 4]); if (i > 3) p[1] = .15 + bs0[i - 4]; g.add(b); if (i < 4) bs0[i] = b.userData.h; return b; }); const TP = 4.4, TU = 4.4;
      return t => {
        const n = Math.floor(t / TP) % 8, u = t % TP / TP, [x, y, z] = sp[n], hh = bs[n].userData.h; bs.forEach((b, i) => { b.visible = i <= n; b.material = i === n ? M.hot : b.userData.mat; if (i < n) b.position.set(1.05 + sp[i][0], sp[i][1] + b.userData.h / 2, zP + sp[i][2]); }); const a = A.pose(-1.0, .7 + hh, 0), e = A.pose(1.1 + x, y + hh, z), k = sm(u, .25, .62) - sm(u, .72, 1), P = lerpPose(a, e, k); P.yaw = mix(PI, e.yaw, k); P.y += Math.sin(PI * k) * .5; P.phi = 0; A.set(P);
        const o = bs[n]; if (u < .25) o.position.set(-1.05 - .5 * (1 - sm(u, 0, .16)), .7 + hh / 2, zP); else if (u < .64) { const w = A.tw.localToWorld(V(A.tool, 0, 0)); g.worldToLocal(w); o.position.set(w.x, w.y - hh / 2, w.z); } else o.position.set(1.05 + x, y + hh / 2, zP + z);
        const m = Math.floor(t / TU) % 12, v = t % TU / TU, q = wall[m], home = [-1.75, .2 + (3 - Math.floor(m / 3)) * .35, zU + (1 - m % 3) * .46]; wall.forEach((b, i) => { b.visible = i >= m; b.material = i === m ? M.hot : b.userData.mat; if (i !== m) b.position.set(-1.75, .2 + (3 - Math.floor(i / 3)) * .35, zU + (1 - i % 3) * .46); }); const f = U.pose(home[0] + .17 + .35, home[1], home[2] - zU, PI), c = U.pose(.95, .75 + .175, 0, 0); if (f.yaw < 0) f.yaw += 2 * PI; const w = sm(v, .26, .62) - sm(v, .72, .98), out = Math.sin(PI * w), B = { yaw: mix(f.yaw, 0, w), r: mix(f.r, c.r, w) - out * .25, y: mix(f.y, c.y, w) + out * .12, phi: mix(PI, 0, w) }; U.set(B);
        q.rotation.y = 0; if (v < .22) q.position.set(...home); else if (v < .66) { const j = U.tw.localToWorld(V(U.tool + .17, 0, 0)); g.worldToLocal(j); q.position.set(j.x, j.y, j.z); q.rotation.y = B.phi - PI; } else q.position.set(.77, .925, zU);
        ou.visible = v < .5 && t > TU; ou.position.set(.77 + 1.0 * cl(v, 0, .5), .925, zU); };
    }, .8, 7.9);
    /* 비전홀(홍보관): 대형 화면, 전시대, 관람객 */
    put('비전홀', 2.55, 3.05, 8.1 - .7, 2.5, g => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; const Zs = [[0, 0, 29, 34], [32, 0, 29, 34], [64, 0, 29, 34], [32, 40, 29, 15], [0, 58, 28, 34], [41, 67, 52, 26]]; let was = -1; const draw = n => { x.fillStyle = '#161616'; x.fillRect(0, 0, 1024, 384); x.fillStyle = '#f2f2f2'; x.font = '700 76px "Pretendard Variable",Pretendard,sans-serif'; x.fillText('TDL LAB', 70, 180); x.fillStyle = '#8e8e8e'; x.fillRect(72, 220, 210, 10); x.fillRect(72, 246, 150, 10); Zs.forEach(([a, b, w, h], i) => { x.fillStyle = i === n ? '#ffffff' : '#4a4a4a'; x.fillRect(500 + a * 4.7, 44 + b * 3.1, w * 4.7, h * 3.1); }); tx.needsUpdate = true; };
      const R = 5.2, a = .62, sc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.5, 48, 1, true, PI - a / 2, a), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide })); tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1; tx.offset.x = 1; sc.position.set(1.75, 1.1, R - 1.05); const bk = mesh(new THREE.CylinderGeometry(R + .06, R + .06, 1.62, 48, 1, true, PI - a / 2 - .012, a + .024), M.wallc, 1.75, 1.1, R - 1.05); g.add(sc, bk, box(3.1, .28, .34, M.dark, 1.75, .14, -.98, .02));
      for (const [z, w] of [[.3, 1.9], [.8, 1.9]]) g.add(box(w, .09, .3, M.white, 1.85, .4, z, .03), box(.08, .36, .24, M.dark, 1.85 - w * .36, .18, z), box(.08, .36, .24, M.dark, 1.85 + w * .36, .18, z)); const ps = [[1.35, .3], [2.0, .3], [1.6, .8], [-.55, -.05], [-1.25, .55]].map(([px, z], i) => { const p = person(); p.position.set(px, i < 3 ? -.18 : 0, z); g.add(p); return p; }), guide = person(); guide.position.set(.05, 0, -.45); g.add(guide);
      const plinth = (px, z, o) => { g.add(cyl(.34, .82, M.white, px, .41, z), blob(1, 1).translateX(px).translateY(-z), o); o.position.set(px, .82, z); const gl = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .5, 32, 1, true), M.mesh); gl.position.set(px, 1.07, z); g.add(gl); return o; }, a1 = amr(.36, .26), a2 = group(cyl(.09, .1, M.dark, 0, .05, 0), box(.05, .26, .05, M.white, 0, .2, 0), box(.24, .05, .05, M.white, .09, .33, 0), box(.07, .05, .07, M.dark, .2, .28, 0)), a3 = group(box(.02, .07, .12, M.dark, 0, .2, -.08), box(.02, .07, .12, M.dark, 0, .2, .08), box(.16, .015, .015, M.dark, -.08, .22, -.14), box(.16, .015, .015, M.dark, -.08, .22, .14), cyl(.015, .17, M.grey, 0, .085, 0)), ex = [plinth(-2.75, -.55, a1), plinth(-1.85, -.55, a2), plinth(-.95, -.7, a3)]; g.add(box(1.5, .95, .4, M.white, -2.55, .475, .55, .08), box(1.56, .04, .46, M.dark, -2.55, .96, .55, .015)); const h = person(); h.position.set(-2.55, 0, .12); g.add(h);
      return t => { const n = Math.floor(t / 2) % 6; if (n !== was) draw(was = n); ex.forEach(o => o.rotation.y = t * .5); guide.position.x = .05 + Math.sin(t * .4) * .12; ps[4].position.x = -1.25 - .5 * (.5 - .5 * Math.cos(t * .25)); };
    }, 1, 9.6);
    this.lab = 1; this.st.forEach((q, i) => q.run(i * 1.7 + 2));
  }
  next_lab() { return false; }
}
{ const n = Stage.prototype.next, tk = Stage.prototype.tick; Stage.prototype.next = function () { return this.kind === 'pal' ? n.call(this) : this['next_' + this.kind](); }; Stage.prototype.tick = function (dt) { if (this.lab === 1) { this.t += dt; this.st.forEach((q, i) => q.run(this.t + i * 1.7 + 2)); } else tk.call(this, dt); }; }

/* ---------- 조작부 ---------- */
const IC = { pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>', close: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2.5"/></svg>', home: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.3-5.2M5 4v4h4"/></svg>' };
function ui(sim) {
  const kind = sim.dataset.scene; sim.innerHTML = `<div class="cv"></div><div class="over"><div class="hud" ><b></b><span></span></div><div class="ctl"><button class="ic" id="${kind}-play" aria-label="멈춤"></button><div class="seg" role="group" aria-label="재생 속도">${[1, 2, 4].map(s => `<button id="${kind}-x${s}" data-s="${s}" aria-pressed="${s === 2}">${s}배속</button>`).join('')}</div><button class="ic" id="${kind}-close" aria-pressed="false" aria-label="그리퍼 가까이 보기" title="그리퍼 가까이 보기">${IC.close}</button><button class="ic" id="${kind}-home" aria-label="시점 초기화" title="시점 초기화">${IC.home}</button>${kind === 'pal' ? '<button id="pal-swap">롤테이너 교체 보기</button>' : kind === 'unload' ? '<button id="unload-swap">진입 과정 보기</button>' : kind === 'depal' ? '<button id="depal-swap">팔레트 교체 보기</button>' : ''}<button id="${kind}-halt" class="warn">사람 접근시키기</button></div></div><ol class="steps">${STEPS[kind].map(a => `<li>${a[0]}</li>`).join('')}</ol>`;
  const n = document.createElement('p'); n.className = 'note wrap'; n.textContent = `1배속은 ${INFO[kind].cyc}입니다. 화면을 끌면 시점이 돌아갑니다. ${kind === 'pal' ? '설비 배치, 박스 구성, 교체 시간은 설명용입니다.' : kind === 'unload' ? '설비 배치, 박스 구성, 진입 과정은 설명용입니다.' : '박스 구성과 교체 시간은 설명용입니다.'}`; sim.after(n); return { cv: $('.cv', sim), sim, hud: $('.hud', sim), li: [...sim.querySelectorAll('.steps li')], c: $('.ctl', sim), kind };
}
function bind(st, u) {
  const { kind, c, hud, li, sim } = u, b = n => $(`#${kind}-${n}`), play = () => { b('play').innerHTML = st.playing ? IC.pause : IC.play; b('play').setAttribute('aria-label', st.playing ? '멈춤' : '재생'); };
  play(); b('play').onclick = () => { st.playing = !st.playing; play(); };
  c.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { st.speed = +x.dataset.s; c.querySelectorAll('[data-s]').forEach(y => y.setAttribute('aria-pressed', y === x)); });
  b('close').onclick = () => { st.close = !st.close; b('close').setAttribute('aria-pressed', st.close); st.dirty = 1; };
  b('home').onclick = () => { Object.assign(st.v, { ...st.home, t: st.home.t.clone() }); st.close = false; b('close').setAttribute('aria-pressed', false); st.dirty = 1; };
  b('halt').onclick = () => { st.halt(!st.halted); b('halt').textContent = st.halted ? '리셋하고 다시 시작' : '사람 접근시키기'; if (!st.halted && !st.playing) { st.playing = true; play(); } st.hud(); };
  const sw = $(`#${kind}-swap`); if (sw) sw.onclick = () => { if (st.halted) b('halt').onclick(); if (!st.playing) { st.playing = true; play(); } if (kind === 'pal') st.full = 1; else if (st.step !== 4) { st.st.forEach(x => x.parent.remove(x)); st.st = []; } };
  let was = ''; st.hud = () => { const s = st.idle ? ['대기', '다음 박스가 들어오기를 기다립니다.'] : st.cap || STEPS[kind][st.step], k = st.halted + s[0]; if (k === was) return; was = k; sim.classList.toggle('stop', st.halted); $('b', hud).textContent = st.halted ? '즉시 정지' : s[0]; $('span', hud).textContent = st.halted ? 'LiDAR 센서가 안전구역에 들어온 사람을 감지했습니다.' : s[1]; li.forEach((x, i) => x.classList.toggle('on', !st.idle && i === st.step)); }; st.hud();
}
function lab(st) {
  const gap = $('#gap'), bcr = $('#bcr'), q = $('#q'), msg = $('#qmsg'); q.innerHTML = '<i></i>'.repeat(6); let was = '';
  const set = () => { st.gap = +gap.value + (bcr.checked ? 3 : 0); $('#gapv').textContent = st.gap.toFixed(1) + '초'; }; gap.oninput = bcr.onchange = set; set();
  st.lab = () => { const n = st.line.length, full = !!st.over, k = n + '|' + full + (st.gap < 9); if (k === was) return; was = k; [...q.children].forEach((x, i) => x.classList.toggle('f', i < n)); q.classList.toggle('full', full); msg.textContent = full ? '컨베이어가 가득 찼습니다. 새 박스가 들어올 자리가 없습니다' : st.gap < 9 ? '투입이 로봇보다 빨라 대기 박스가 늘어납니다' : '로봇이 들어오는 박스를 모두 처리합니다'; };
}

const all = q => [...document.querySelectorAll(q)];
/* ---------- 학부 시절 공장 배치: PPT 배치도와 Flexsim 화면을 따른 장면 ---------- */
const PLAN_KINDS = ['insp', 'r2r', 'jcet', 'hana'];
class Plant { // 배치도 좌표(px)를 그대로 받아 바닥 좌표(m)로 옮긴다. rot은 배치도를 옆으로 눕힌 방향
  constructor(st, g, { s, cx, cy, k = 1, rot = 0 }) { Object.assign(this, { st, g, s, cx, cy, k, rot, runs: [], tags: [] }); }
  at(px, py) { const a = (px - this.cx) / this.s, b = (py - this.cy) / this.s; return this.rot ? [-b, a] : [a, b]; }
  rect(x0, y0, x1, y1) { const [a, b] = this.at(x0, y0), [c, d] = this.at(x1, y1); return [(a + c) / 2, (b + d) / 2, Math.abs(a - c), Math.abs(b - d)]; }
  pad(x0, y0, x1, y1, c = 'P', y = c === 'F' ? .008 : .02) { const [x, z, w, d] = this.rect(x0, y0, x1, y1), m = mesh(rgeo(w, .03, d, .012), PM[c], x, y - .015, z); m.castShadow = false; this.g.add(m); return this; }
  wall(x0, y0, x1, y1, h = .55) { const [x, z, w, d] = this.rect(x0, y0, x1, y1); this.g.add(box(Math.max(w, .1), h, Math.max(d, .1), PM.W, x, h / 2, z, .02)); return this; }
  block(x0, y0, x1, y1, h, m = M.white) { const [x, z, w, d] = this.rect(x0, y0, x1, y1); this.g.add(box(w, h, d, m, x, h / 2 + .02, z, .03)); return this; }
  tag(px, py, text, y = .5) { const [x, z] = this.at(px, py), c = document.createElement('canvas'), F = '600 52px "Pretendard Variable",Pretendard,sans-serif', q = c.getContext('2d'); q.font = F; const w = c.width = Math.ceil(q.measureText(text).width * 1.04) + 48; c.height = 88; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.minFilter = THREE.LinearFilter; const draw = () => { q.clearRect(0, 0, w, 88); q.fillStyle = '#ffffff'; q.beginPath(); q.arc(44, 44, 42, PI / 2, PI * 1.5); q.arc(w - 44, 44, 42, -PI / 2, PI / 2); q.fill(); q.font = F; q.fillStyle = '#15161a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, w / 2, 47); t.needsUpdate = true; this.st.dirty = 1; }; draw(); document.fonts && document.fonts.load(F, text).then(draw, () => {});
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false })); s.renderOrder = 9; s.userData.a = w / 88; s.position.set(x, y, z); this.g.add(s); this.tags.push(s); return this; }
  /* 작업대형 장비. f는 작업자가 서는 방향 [x, z] */
  desk(px, py, f = [0, 1], man = 0, w = 1.05, d = .62) { const k = this.k, [x, z] = this.at(px, py), q = group(box(w, .5, d * .8, M.light, 0, .29, 0, .04), box(w + .1, .07, d + .08, M.dark, 0, .6, 0, .02), box(.07, .5, .07, M.white, 0, .86, -d * .42), box(.42, .27, .05, M.dark, 0, 1.12, -d * .4, .02), blob(w * 1.7, d * 2.2, .28)); q.position.set(x, .02, z); q.rotation.y = Math.atan2(f[0], f[1]); q.scale.setScalar(k); this.g.add(q); if (man) { const p = person(); p.scale.setScalar(k); p.position.set(x + f[0] * (d / 2 + .34) * k, .02, z + f[1] * (d / 2 + .34) * k); p.rotation.y = Math.atan2(-(-f[1]), -f[0]); this.g.add(p); const o = this.runs.length; this.runs.push(t => { p.position.y = .02 + Math.max(0, Math.sin(t * 2 + o)) * .012; }); } return this; }
  rack(x0, y0, x1, y1, h = 1.5, lv = 3, fill = .85) { const [x, z, W, D] = this.rect(x0, y0, x1, y1), k = this.k, H = h * k, L = Math.max(W, D), d = Math.min(W, D), q = group(), n = Math.max(1, Math.round(L / (1.5 * k))); for (let i = 0; i <= n; i++) for (const a of [-1, 1]) q.add(box(.045 * k, H, .045 * k, M.white, -L / 2 + i * L / n, H / 2, a * (d / 2 - .02))); const per = Math.max(1, Math.floor(L / (.5 * k))), m4 = new THREE.Matrix4(), im = new THREE.InstancedMesh(rgeo(L / per * .78, H / lv * .52, d * .74, .015), M.steel, per * lv); let c = 0; for (let l = 0; l < lv; l++) { const y = .1 * k + l * (H - .1 * k) / lv; q.add(box(L, .035 * k, d, M.white, 0, y, 0, .008)); for (let i = 0; i < per; i++) if (rnd() < fill) im.setMatrixAt(c++, m4.makeTranslation(-L / 2 + (i + .5) * L / per, y + H / lv * .29, 0)); } im.count = c; im.castShadow = im.receiveShadow = true; q.add(im); q.position.set(x, .02, z); if (D > W) q.rotation.y = PI / 2; this.g.add(q); return this; }
  cartObj(hot) { const k = this.k, q = group(); for (const a of [-.24, .24]) for (const b of [-.3, .3]) q.add(box(.03, .95, .03, M.grey, b, .53, a), cyl(.045, .04, M.dark, b, .05, a)); for (const y of [.14, .5, .86]) q.add(box(.66, .03, .52, M.white, 0, y, 0, .008)); q.load = group(); for (const y of [.14, .5]) for (const b of [-.16, .16]) q.load.add(box(.26, .22, .38, hot ? PM.H : M.steel, b, y + .13, 0, .02)); q.add(q.load); q.scale.setScalar(k); return q; }
  /* 카트 줄: 사각형 안에 n칸 */
  carts(x0, y0, x1, y1, n, r = 1, empty = 0) { for (let j = 0; j < r; j++) for (let i = 0; i < n; i++) { const c = this.cartObj(), [x, z] = this.at(mix(x0, x1, (i + .5) / n), mix(y0, y1, (j + .5) / r)); c.position.set(x, .02, z); if (this.rot ? 0 : 1) c.rotation.y = PI / 2; if (empty) c.load.visible = false; this.g.add(c); } return this; }
  conv(pts, w = .72, h = .62) { const k = this.k, P = pts.map(p => this.at(...p)); w *= k; h *= k; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l0 = Math.hypot(c - a, d - b), e0 = i ? w / 2 : 0, e1 = i < P.length - 2 ? w / 2 : 0, L = l0 + e0 + e1, q = group(), n = Math.max(2, Math.round(L / (.15 * k))), im = new THREE.InstancedMesh(CG || (CG = new THREE.CylinderGeometry(.05, .05, 1, 10).rotateX(PI / 2)), M.roller, n), m4 = new THREE.Matrix4(), u = [(c - a) / l0, (d - b) / l0]; for (let j = 0; j < n; j++) im.setMatrixAt(j, m4.makeScale(k, k, w * .88).setPosition(-L / 2 + (j + .5) * L / n, h - .05 * k, 0)); im.castShadow = im.receiveShadow = true; q.add(im, box(L, .02, w * .86, M.dark, 0, h - .11 * k, 0, .004)); for (const s of [-1, 1]) q.add(box(L - (e0 + e1), .11 * k, .04 * k, M.white, (e0 - e1) / 2, h - .05 * k, s * w * .47, .01)); const m = Math.max(1, Math.round(L / (1.6 * k))); for (let j = 0; j <= m; j++) for (const s of [-1, 1]) q.add(box(.045 * k, h - .1 * k, .045 * k, M.light, mix(-L / 2 + .1 * k, L / 2 - .1 * k, j / m), (h - .1 * k) / 2, s * w * .4, .008)); q.position.set((a + c) / 2 + u[0] * (e1 - e0) / 2, .02, (b + d) / 2 + u[1] * (e1 - e0) / 2); q.rotation.y = -Math.atan2(u[1], u[0]); this.g.add(q); } this.ct = h + .02; return this; }
  /* 바닥 동선. 사람은 실선, AMR은 점선 */
  line(pts, dash) { const P = pts.map(p => this.at(p[0], p[1])), w = .05; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], L = Math.hypot(c - a, d - b), n = dash ? Math.max(1, Math.round(L / .28)) : 1; for (let j = 0; j < n; j++) { const l = dash ? L / n * .5 : L + w, o = new THREE.Mesh(LG || (LG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)), dash ? PM.A : PM.L); o.scale.set(l, 1, w); o.position.set(mix(a, c, (j + .5) / n), .028 + (dash ? .002 : 0), mix(b, d, (j + .5) / n)); o.rotation.y = -Math.atan2(d - b, c - a); this.g.add(o); } } return this; }
  /* 정해진 길을 일정한 속도로 따라간다: [px, py, 머무는 시간] */
  track(pts, v) { const K = [[0, ...this.at(pts[0][0], pts[0][1])]]; let t = 0; pts.forEach((p, i) => { const q = this.at(p[0], p[1]); if (i) { const l = K[K.length - 1]; t += Math.hypot(q[0] - l[1], q[1] - l[2]) / v; K.push([t, ...q]); } if (p[2]) { t += p[2]; K.push([t, ...q]); } }); return { K, T: t }; }
  pos({ K }, t) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], u = cl(t, a[0], b[0] + 1e-6), dx = b[1] - a[1], dz = b[2] - a[2]; return [mix(a[1], b[1], u), mix(a[2], b[2], u), Math.hypot(dx, dz) > .01 ? Math.atan2(-dz, dx) : null]; }
  /* 왕복: 갈 때는 싣고, 올 때는 비운다 */
  trip(pts, { v = 1.5, w = 1.3, off = 0, cart = 0, amr = 0, both = 0, show = 1 } = {}) { const k = this.k, go = pts.map((p, i) => i === pts.length - 1 ? [p[0], p[1], w] : [p[0], p[1]]), back = pts.slice(0, -1).reverse().map((p, i, a) => i === a.length - 1 ? [p[0], p[1], w] : [p[0], p[1]]), tr = this.track([...go, ...back], v * (.35 + .65 * k)), half = this.track(go, v * (.35 + .65 * k)).T; if (show) this.line(pts, amr); const q = group(); let load;
    if (amr) { q.add(box(.78, .2, .56, M.dark, 0, .16, 0, .05), box(.7, .03, .5, M.white, 0, .275, 0, .01), blob(1.3, 1, .4)); load = group(box(.3, .24, .4, PM.H, -.17, .41, 0, .02), box(.3, .24, .4, PM.H, .17, .41, 0, .02)); q.add(load); q.scale.setScalar(k * 1.15); } else { const p = person(); p.children.slice(0, 2).forEach(o => o.material = PM.H); q.add(p); if (cart) { const c = this.cartObj(1); c.scale.setScalar(1); c.position.x = .72; q.add(c); load = c.load; } else { load = box(.3, .22, .36, PM.H, .3, 1.02, 0, .02); q.add(load); } q.scale.setScalar(k); }
    q.position.y = .02; this.g.add(q); let r = null; this.runs.push(t => { const u = (t + off * tr.T) % tr.T, [x, z, a] = this.pos(tr, u); q.position.x = x; q.position.z = z; if (a !== null) { if (r === null) r = a; let e = (a - r) % (2 * PI); if (e > PI) e -= 2 * PI; if (e < -PI) e += 2 * PI; r += e * .16; q.rotation.y = r; } load.visible = both || u < half - w * .4 || u > tr.T - w * .4; }); return this; }
  /* 컨베이어 위 물품: n개가 같은 간격으로 흐른다 */
  flow(pts, n = 3, { v = 1.1, y, size = .34, off = 0 } = {}) { const k = this.k, tr = this.track(pts, v * (.35 + .65 * k)), Y = (y ?? this.ct) + size * k * .4; for (let i = 0; i < n; i++) { const b = box(size * k, size * k * .8, size * k, PM.H, 0, 0, 0, .02); this.g.add(b); this.runs.push(t => { const u = (t + (i / n + off) * tr.T) % tr.T, [x, z] = this.pos(tr, u), s = Math.min(1, u / .35, (tr.T - u) / .35); b.position.set(x, Y, z); b.scale.setScalar(Math.max(.01, s)); }); } return this; }
}
let CG, LG, PM;
const N = [0, -1], S_ = [0, 1], E = [1, 0], W_ = [-1, 0];
const PLANS = {
  /* NXP 검사 구역. PPT 배치도를 Flexsim 화면과 같은 방향으로 눕힘 */
  insp: { cam: [PI / 2, .82, 22.5, 0, 0, .35], v: [
    P => { P.set(520, 585); P.pad(208, 204, 832, 965, 'F').pad(283, 208, 658, 330).pad(275, 360, 692, 634, 'Q').pad(252, 712, 575, 803).pad(458, 831, 692, 912).pad(787, 294, 830, 916, 'D').pad(208, 920, 830, 964, 'D'); P.carts(300, 215, 640, 323, 6, 1, 1); P.rack(252, 663, 691, 703, 1.6, 3); P.carts(253, 716, 571, 800, 6); P.carts(470, 836, 680, 908, 4); inspDesks(P, 283, 360);
      P.trip([[741, 250], [741, 728], [600, 728]], { cart: 1, v: 2 }); P.trip([[590, 755], [590, 815], [560, 860]], { cart: 1, off: .4 }); P.trip([[708, 690], [716, 690], [716, 497], [668, 497]], { off: .2 }); P.trip([[668, 515], [762, 515], [762, 872], [705, 872]], { off: .6 });
      P.tag(470, 268, '추가 대기').tag(483, 497, '검사 구역', 1.6).tag(400, 690, '랙·메인 대기', 1.9).tag(575, 872, 'Bake 대기', 1.2).tag(741, 230, '입구'); },
    P => { P.set(1471, 578); P.pad(1160, 196, 1783, 960, 'F').pad(1480, 267, 1645, 356).pad(1226, 372, 1642, 646, 'Q').pad(1226, 654, 1544, 741).pad(1408, 837, 1642, 916).pad(1739, 294, 1781, 912, 'D').pad(1160, 916, 1781, 959, 'D'); P.rack(1203, 222, 1642, 262, 1.6, 3); P.carts(1483, 270, 1642, 353, 3); P.carts(1226, 657, 1544, 738, 6); P.carts(1420, 842, 1630, 912, 4); inspDesks(P, 1234, 372);
      P.trip([[1704, 240], [1690, 312], [1662, 312]], { cart: 1, w: 2 }); P.trip([[1704, 240], [1704, 796], [1610, 796]], { cart: 1, v: 2, off: .5 }); P.trip([[1406, 285], [1420, 365], [1434, 440]], { off: .3 }); P.trip([[1434, 576], [1462, 650], [1482, 780]], { off: .1 });
      P.tag(1340, 242, '랙', 1.9).tag(1562, 312, '대기', 1.4).tag(1434, 509, '검사 구역', 1.6).tag(1385, 698, '검사 완료 카트', 1.4).tag(1525, 876, 'Bake 대기', 1.2).tag(1704, 212, '입구'); }] },
  /* NXP Reel·Tray 검사 구역 */
  r2r: { at: [[25, 0, .55], [28.6, -.5, 1.55], [28.6, -.5, 1.55]], cam: [PI / 2, .9, 28.6, -.5, 0, 1.55], v: [
    P => { P.set(1307 - 807, 560 + 27); P.pad(155, 330, 481, 796, 'F').pad(481, 330, 527, 645, 'F').pad(527, 375, 797, 645, 'F').pad(167, 442, 224, 791).pad(497, 430, 553, 596).pad(243, 453, 367, 778, 'Q').pad(375, 457, 449, 668, 'Q');
      P.carts(170, 446, 221, 788, 1, 6); P.carts(500, 434, 550, 592, 1, 3); for (let i = 0; i < 5; i++) P.desk(305, 486 + i * 64, E, i < 3); for (let i = 0; i < 4; i++) P.desk(412, 484 + i * 52, W_, i < 2, .95, .55); P.block(380, 678, 430, 714, .9, M.light); for (const x of [200, 264]) P.desk(x, 358, S_, x > 220); P.desk(341, 354, S_, 1); P.desk(190, 414, S_); P.desk(450, 356, S_, 1); for (const x of [587, 670, 752]) { P.desk(x, 408, S_, x < 700); P.desk(x, 614, N, 0); }
      P.trip([[230, 700], [345, 700]], { off: .1 }); P.trip([[350, 620], [364, 440], [240, 398]], { off: .5 }); P.trip([[330, 400], [392, 446], [440, 446]], { off: .3 }); P.trip([[462, 640], [462, 735]], { cart: 1, off: .2 }); P.trip([[568, 512], [690, 512]], { off: .6 }); P.trip([[690, 470], [540, 415], [356, 392]], { off: .15 }); P.trip([[366, 385], [430, 392]], { off: .7 }); P.trip([[474, 400], [474, 640], [474, 735]], { cart: 1, off: .75 });
      P.tag(196, 610, '대기 카트', 1.5).tag(305, 570, 'Reel 검사', 1.7).tag(412, 560, 'QA', 1.6).tag(262, 352, 'End-Lot', 1.7).tag(525, 500, '대기 카트', 1.5).tag(670, 512, 'Tray 검사', 1.2); },
    P => { P.set(1307, 560); r2rBase(P, 1); P.conv([[981, 818], [981, 527]]); [572, 616, 660, 704, 748].forEach((y, i) => { P.conv([[1000, y], [1014, y]], .5); P.desk(1040, y, E, i > 1, .8, .5); });
      trayLine(P); P.conv([[1306, 818], [1306, 545], [1633, 545], [1633, 434], [1428, 434]]); P.rack(963, 458, 1110, 494, 1.4, 3, .7); P.rack(1390, 306, 1423, 412, 1.4, 3, .7); for (const [x, m] of [[1037, 1], [1121, 0], [1287, 1]]) P.desk(x, 320, S_, m); for (const [x, y, f, m] of [[1150, 503, W_, 1], [1150, 545, W_, 0], [1150, 587, W_, 0], [1228, 520, E, 1], [1228, 566, E, 1]]) P.desk(x, y, f, m, .85, .5); P.pad(1120, 627, 1213, 740).carts(1128, 632, 1205, 735, 2, 2);
      apron(P); P.feed(981, -1, 3, 0).forEach((v, i) => { const y = [748, 704, 660][i]; P.ride([[981, 806], [981, y, .1], [1036, y, 3.5]], v); }); P.feed(1306, 1, 2, 12).forEach((v, i) => { const x = [1420, 1496][i]; P.ride([[1306, 806], [1306, 545], [x, 545, .1], [x, 590, 3]], v); }); P.flow([[1567, 545], [1633, 545], [1633, 434], [1432, 434]], 2);
      P.trip([[1066, 620], [1080, 520]], { off: .2 }); P.trip([[1037, 444], [1037, 352]], { off: .5 }); P.trip([[1068, 352], [1118, 470]], { off: .1 }); P.trip([[1372, 400], [1308, 352]], { off: .4 }); P.trip([[1276, 352], [1256, 490]], { off: .8 }); P.trip([[1190, 600], [1180, 622]], { off: .3 }); P.trip([[1166, 752], [1166, 930]], { cart: 1, off: .6 });
      P.tag(1306, 650, '컨베이어', 1.1).tag(1040, 660, 'Reel 검사', 1.7).tag(1036, 476, 'Reel 대기 랙', 1.8).tag(1407, 350, 'Tray 대기 랙', 1.8).tag(1150, 312, 'End-Lot', 1.7).tag(1190, 545, 'QA', 1.7).tag(1496, 500, 'Tray 검사', 1.7).tag(1166, 690, '카트 대기', 1.4); },
    P => { P.set(1307, 560); r2rBase(P, 0); const Y = y => y - 1012, X = x => x + 11; P.conv([[979, 818], [979, 320], [1142, 320]]); P.conv([[1261, 818], [1261, 504], [1634, 504], [1634, 395], [1368, 395], [1368, 320], [1142, 320]]); P.conv([[1142, 320], [1142, 762]]);
      [1567, 1612, 1656, 1700, 1744].forEach((y, i) => { P.conv([[998, Y(y)], [1014, Y(y)]], .5); P.desk(1041, Y(y), E, i > 1, .8, .5); }); [1030, 1078, 1244].forEach(x => P.desk(X(x), 372, S_, 1, .8, .5)); [[1088, 1505, W_], [1088, 1549, W_], [1088, 1593, W_], [1176, 1520, E], [1176, 1564, E]].forEach(([x, y, f], i) => P.desk(X(x), Y(y), f, i !== 1, .8, .5)); [1382, 1467, 1551].forEach((x, i) => { P.desk(X(x), 454, N, 0, .85, .5); P.desk(X(x), 556, S_, i < 2, .85, .5); P.conv([[X(x), 486], [X(x), 474]], .5); P.conv([[X(x), 522], [X(x), 536]], .5); });
      apron(P, 868, 1385); const reel = i => { const y = [732, 688, 644][i], e = 1041 + (i % 2) * 48, q = 500 + i * 44; return [[979, 806], [979, y, .1], [1038, y, 3], [979, y, .1], [979, 320], [e, 320, .1], [e, 364, 3.7], [e, 320, .1], [1142, 320], [1142, q, .1], [1104, q, 1.05], [1142, q, .1], [1142, 760]]; }, tray = i => { const x = [1393, 1478][i], q = 508 + i * 44; return [[1261, 806], [1261, 504], [x, 504, .1], [x, 556, 3], [x, 504, .1], [1634, 504], [1634, 395], [1368, 395], [1368, 320], [1255, 320, .1], [1255, 364, 1.2], [1255, 320, .1], [1142, 320], [1142, q, .1], [1180, q, 1.05], [1142, q, .1], [1142, 760]]; };
      const TR = P.track(reel(0), 1.1).T, TT = P.track(tray(0), 1.1).T, ph = md(TR + 2 - TT, CY), rs = P.feed(979, -1, 3, 0), ts = P.feed(1261, 1, 2, ph), it = [...rs.map((v, i) => ({ s: v, r: reel(i) })), ...ts.map((v, i) => ({ s: v, r: tray(i) }))]; const a0 = rs[0] + TR; it.forEach(o => { const a = o.s + P.track(o.r, 1.1).T; o.sh = Math.round((a0 + 4 - a) / CY) * CY; o.s += o.sh; o.a = a + o.sh; }); it.sort((m, n) => m.a - n.a); outfeed(P, 1142, 800, it); it.forEach(o => P.ride(o.r, o.s, o));
       P.tag(1261, 640, '컨베이어', 1.1).tag(1040, 644, 'Reel 검사', 1.7).tag(1150, 362, 'End-Lot', 1.7).tag(1200, 545, 'QA', 1.7).tag(1478, 454, 'Tray 검사', 1.7); }] },
  /* 스태츠칩팩. 공정 1~3과 신규 스토커 */
  jcet: { cam: [PI / 2, .9, 22.6, -.1, 0, .2], v: [
    P => { P.set(668, 672); jcetBase(P); const o = { cart: 1, v: 2.2 };
      P.trip([[671, 609], [864, 609], [864, 432], [985, 432]], o); P.trip([[716, 432], [463, 432], [463, 943], [354, 943]], { ...o, off: .3 }); P.trip([[985, 432], [1224, 432], [1224, 745], [1139, 745], [1139, 943], [990, 943]], { ...o, off: .55 }); P.trip([[545, 800], [545, 745], [864, 745], [864, 432], [720, 432]], { ...o, off: .7 }); P.trip([[820, 760], [820, 943], [680, 943]], { ...o, off: .1 });
      P.tag(850, 374, '공정 2', 1.2).tag(610, 640, '공정 1', 1).tag(235, 943, '공정 3', 1).tag(860, 986, '공정 3', 1).tag(669, 834, '카트 보관', .9).tag(1093, 650, '카트 보관', .9); },
    P => { P.set(668, 672); jcetBase(P, 1); P.rack(1023, 533, 1223, 575, 2.6, 5, .8).rack(1023, 592, 1223, 633, 2.6, 5, .8); const B = [[519, 432], [1193, 432], [538, 663], [396, 943], [490, 943], [1118, 943]]; B.forEach(([x, y]) => { P.pad(x - 26, y - 26, x + 26, y + 26, 'D', .026); P.rack(x - 21, y - 14, x + 21, y + 14, 1.05, 2, .7); });
      P.trip([[761, 432], [560, 432]], { off: .1 }); P.trip([[938, 432], [1152, 432]], { off: .5 }); P.trip([[774, 609], [559, 609], [559, 632]], { off: .3 }); P.trip([[545, 800], [545, 700]], { off: .8 }); P.trip([[116, 943], [355, 943]], { off: .2 }); P.trip([[725, 943], [532, 943]], { off: .6 }); P.trip([[911, 943], [1076, 943]], { off: .9 });
      const a = { amr: 1, both: 1, v: 1.7, w: 1.6 }; P.trip([[1123, 660], [1123, 734], [453, 734], [453, 432], [480, 432]], a); P.trip([[1252, 583], [1258, 583], [1258, 432], [1232, 432]], { ...a, off: .2 }); P.trip([[1090, 660], [1090, 756], [517, 756], [517, 700]], { ...a, off: .4 }); P.trip([[1060, 660], [1060, 778], [430, 778], [430, 905]], { ...a, off: .75 }); P.trip([[1150, 660], [1150, 905]], { ...a, off: .5 });
      P.tag(850, 374, '공정 2', 1.2).tag(690, 640, '공정 1', 1).tag(235, 943, '공정 3', 1).tag(860, 986, '공정 3', 1).tag(1123, 583, '신규 스토커', 2.2).tag(519, 420, '버퍼 스테이션', 1.1); }] },
  /* 하나마이크론비나 입고 보관 구역. 개선안은 PPT의 1안(안전재고 7일) */
  hana: { cam: [PI / 2, 1.0, 20.6, .1, 0, .25], v: [
    P => { P.s = 60 / 1.156; P.set(621, 600); P.pad(212, 370, 1035, 590, 'F').pad(336, 590, 1035, 850, 'F'); P.wall(212, 370, 1035, 384).wall(212, 370, 222, 590).wall(212, 580, 318, 590).wall(336, 590, 346, 803).wall(336, 793, 790, 803).wall(850, 793, 1035, 803).wall(1025, 370, 1035, 803).wall(368, 384, 376, 520);
      P.rack(240, 480, 258, 580, 1.2, 2); P.rack(390, 402, 486, 433, 1.6, 3, .8).rack(496, 402, 635, 433, 1.6, 3, .8).rack(662, 402, 757, 433, 1.6, 3, .8); P.desk(783, 412, S_, 1).desk(823, 412, S_, 0); for (const [a, b] of [[488, 512], [544, 566], [570, 592]]) P.rack(670, a, 773, b, 1.7, 3); for (const y of [462, 496, 530, 580, 600, 620]) P.rack(817, y, 935, y + 16, 1.9, 4); P.desk(735, 634, S_, 1); P.block(975, 500, 1012, 550, 1.2, M.light);
      P.desk(387, 643, E, 1, 1.2, .8).desk(387, 708, E, 1, 1.2, .8); P.rack(420, 618, 434, 670, 1.1, 2).rack(449, 618, 462, 670, 1.1, 2).rack(420, 684, 434, 738, 1.1, 2).rack(449, 684, 462, 738, 1.1, 2); P.rack(587, 744, 728, 775, 1.4, 3, .7); P.carts(740, 742, 768, 768, 2); P.block(510, 745, 552, 783, .8, M.light).block(560, 595, 600, 626, .8, M.light);
      const o = { cart: 1, v: 2.2 }; P.trip([[303, 470], [303, 548], [500, 548], [500, 612]], { ...o, off: .1 }); P.trip([[449, 450], [449, 548], [578, 548], [578, 450]], { off: .5, v: 2 }); P.trip([[496, 702], [633, 702], [633, 728]], { ...o, off: .3 }); P.trip([[655, 728], [655, 452], [795, 452], [795, 560]], { ...o, off: .55 }); P.trip([[795, 575], [795, 672], [808, 702], [808, 800]], { ...o, off: .8 });
      P.tag(300, 430, '입고', .8).tag(520, 420, '빈 용기 보관', 1.4).tag(400, 676, '소터', 1.4).tag(657, 760, '검사 대기', 1.2).tag(722, 540, 'N₂ 랙', 1.5).tag(876, 560, '보관 랙', 1.6).tag(808, 790, '다음 공정', .8); },
    P => { P.set(606, 595); P.pad(122, 330, 1090, 520, 'F').pad(232, 520, 1090, 750, 'F').pad(800, 750, 872, 800, 'F').pad(890, 750, 1030, 850, 'F'); P.wall(122, 330, 1090, 344).wall(122, 330, 132, 520).wall(122, 511, 240, 521).wall(232, 521, 244, 748).wall(232, 738, 806, 748).wall(866, 738, 896, 748).wall(1030, 738, 1090, 748).wall(1080, 330, 1090, 748).wall(300, 344, 308, 455);
      P.rack(236, 414, 300, 432, 1.2, 2).rack(132, 460, 150, 510, 1.2, 2); const lane = (x0, x1, y) => { P.conv([[x0, y], [x1, y]], .62); for (const s of [-1, 1]) P.rack(x0 + 14, y + s * 19 - 7, x1 - 14, y + s * 19 + 7, .95, 2, .7); };
      P.conv([[557, 528], [557, 492], [365, 492], [365, 370], [1052, 370], [1052, 505], [1030, 505], [1030, 690], [940, 690], [940, 828]], .7); lane(388, 1030, 411); lane(388, 1030, 452); for (const s of [-1, 1]) P.rack(402, 370 + s * 18 - 6, 1016, 370 + s * 18 + 6, .95, 2, .7); lane(650, 794, 500); lane(904, 1008, 500); lane(640, 1008, 585); P.rack(640, 616, 1012, 630, 1.3, 3, .6).rack(585, 712, 775, 734, 1.3, 3, .6);
      P.rack(252, 628, 272, 732, 1.4, 3).rack(280, 712, 528, 734, 1.4, 3); P.block(548, 478, 566, 500, 1.35, M.white).block(808, 480, 860, 508, .9, M.light).block(534, 710, 578, 734, .8, M.light); P.desk(470, 522, S_, 1).desk(266, 548, E, 0); for (const [x, y] of [[399, 600], [503, 600], [346, 660], [451, 660], [557, 660]]) P.desk(x, y, S_, x === 399 || x === 451 || x === 557, 1.2, .8); P.block(960, 814, 1022, 844, .5, M.light); P.conv([[912, 846], [912, 768]], .5);
      [370, 411, 452].forEach((y, i) => P.flow([[557, 526, .4], [557, 492, 1.2], [365, 492], [365, y], [560 + i * 170, y, 2.5], [1052, y], [1052, 505], [1030, 505], [1030, 690], [940, 690], [940, 828, .4]], 3, { v: 1.8, off: i * .11 }));
      P.trip([[327, 560], [300, 560], [300, 692], [420, 692]], { off: .2 }); P.trip([[451, 632], [428, 632], [428, 560], [470, 552]], { off: .6 }); P.trip([[836, 780], [836, 663], [688, 663], [688, 700]], { cart: 1, off: .4 });
      P.tag(212, 388, '입고', .8).tag(451, 640, '소터', 1.4).tag(470, 530, '검사', 1.3).tag(580, 488, 'N₂ 주입', 1.7).tag(720, 411, '스토커', 2).tag(1030, 610, '자동 출고', 1.2).tag(720, 722, '빈 용기 보관', 1.4).tag(990, 830, '다음 공정', .9); }] }
};
Plant.prototype.set = function (x, y) { this.cx = x; this.cy = y; };
function inspDesks(P, x0, y0) { for (const [j, y] of [y0 + 88, y0 + 200].entries()) for (let i = 0; i < 5; i++) P.desk(x0 + 42 + i * 80, y, j ? E : W_, i > (j ? 1 : 2) ? 1 : 0, 1.15, .62); }
function r2rBase(P) { P.pad(962, 303, 1357, 818, 'F').pad(1357, 370, 1652, 627, 'F'); }
function trayLine(P) { [1420, 1496, 1567].forEach((x, i) => { P.desk(x, 494, N, 0, .85, .5); P.desk(x, 596, S_, i < 2, .85, .5); P.conv([[x, 527], [x, 514]], .5); P.conv([[x, 563], [x, 576]], .5); }); }
function jcetBase(P, be) { P.pad(430, 325, 1285, 1022, 'F').pad(60, 862, 430, 1022, 'F').pad(508, 343, 1214, 520, 'Q').pad(508, 526, 835, 697, 'Q').pad(892, 526, 988, 663, 'Q').pad(75, 878, 414, 1008, 'Q').pad(508, 878, 1107, 1008, 'Q');
  const D = (a, y, f) => a.forEach((x, i) => P.desk(x, y, f, i % 3 === 1, .95, .55)); D([572, 666, 761, 938, 1033, 1128], 372, S_); D([572, 666, 938, 1033, 1128], 490, N); D([569, 671, 774], 553, S_); P.desk(938, 553, S_, 1, .95, .55).desk(545, 838, N, 0, .95, .55); D([116, 195, 274, 354], 900, S_); D([116, 195, 274, 354], 988, N); D([549, 725, 911, 990, 1069], 900, S_); D([549, 637, 725, 911, 990, 1069], 988, N);
  for (const [a, b, c, d, n] of [[727, 641, 831, 690, 3], [588, 808, 750, 861, 5], [911, 808, 1077, 857, 5], [707, 464, 816, 513, 3], [585, 884, 685, 934, 3], ...(be ? [] : [[1035, 632, 1152, 675, 4]])]) P.pad(a, b, c, d, 'D', .026).carts(a, b, c, d, n, 1); }

/* ---------- NXP 컨베이어 투입과 배출: 한 주기 CY초로 서로 맞물려 움직인다 ---------- */
const CY = 30, md = (a, b) => ((a % b) + b) % b;
Plant.prototype.cartN = function (n, full) { const c = this.cartObj(); c.load.clear(); for (let i = 0; i < n; i++) { const b = box(.26, .22, .36, PM.H, (i % 2 ? 1 : -1) * .16, [.86, .5, .14][i >> 1] + .13, 0, .02); b.visible = !!full; c.load.add(b); } return c; };
/* 시각표를 따라 걷는 작업자: [시각, px, py, 멈췄을 때 바라보는 방향] */
Plant.prototype.actor = function (K) { const q = person(), hold = box(.3, .22, .36, PM.H, .32, 1.02, 0, .02); q.children.slice(0, 2).forEach(o => o.material = PM.H); q.add(hold); q.position.y = .02; this.g.add(q); let r = null; const P = K.map(([t, x, y, f]) => [t, ...this.at(x, y), f]); return { q, hold, set: t => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], u = cl(t, a[0], b[0]), dx = b[1] - a[1], dz = b[2] - a[2], g = Math.hypot(dx, dz) > .02 ? Math.atan2(-dz, dx) : a[3] ?? r ?? 0; q.position.x = mix(a[1], b[1], u); q.position.z = mix(a[2], b[2], u); if (r === null || !q.visible) r = g; let e = md(g - r + PI, 2 * PI) - PI; r += e * .18; q.rotation.y = r; } }; };
/* 투입: 카트를 투입구 옆 대기구역까지 끌고 와서 한 개씩 컨베이어에 올린다. 올리는 시각을 돌려준다 */
Plant.prototype.feed = function (cx, side, n, ph) { const X = d => cx + side * d, D = 78, toCart = side > 0 ? 0 : PI, toBelt = side > 0 ? PI : 0, t0 = 4.4, K = [[0, X(D), 958], [3.6, X(D), 786], [4.4, X(50), 812, toCart]]; for (let j = 0; j < n; j++) { const b = t0 + 4 * j; K.push([b + .7, X(50), 812], [b + 1.5, X(25), 806, toBelt], [b + 2.3, X(25), 806], [b + 3.1, X(50), 812, toCart], [b + 4, X(50), 812, toCart]); } const e = t0 + 4 * n - .9; K.pop(); K.push([e + .7, X(50), 850], [e + 1.2, X(D), 850], [e + 3.8, X(D), 962]);
  const xs = [X(D - 28), X(D + 28)].sort((a, b) => a - b); this.pad(xs[0], 728, xs[1], 846).line([[X(D), 958], [X(D), 850]]); const w = this.cartObj(), [wx, wz] = this.at(X(D), 750); w.position.set(wx, .02, wz); w.rotation.y = PI / 2; const c = this.cartN(n, 1), a = this.actor(K); c.rotation.y = PI / 2; this.g.add(w, c); this.tag(X(D), 742, '투입 대기', 1.5);
  this.runs.push(t => { const u = md(t - ph, CY); a.q.visible = u < e + 3.8; a.set(u); c.visible = a.q.visible; const y = u < 3.6 ? mix(958, 786, u / 3.6) + 29 : u < e + 1.2 ? 815 : mix(815, 927, cl(u, e + 1.2, e + 3.8)), [x, z] = this.at(X(D), y); c.position.set(x, .02, z); let h = 0; c.load.children.forEach((b, j) => { const s = t0 + 4 * j; b.visible = u < s + .5; if (u >= s + .5 && u < s + 2.2) h = 1; }); a.hold.visible = !!h; }); return [...Array(n)].map((_, j) => ph + t0 + 4 * j + 2.2); };
/* 투입한 물품이 정해진 길을 따라간다. end가 있으면 끝에서 로봇암 순서를 기다린다 */
Plant.prototype.ride = function (pts, s, end) { const tr = this.track(pts, 1.1), k = Math.ceil((tr.T + (end ? CY : 0)) / CY), Y = this.ct + .137; for (let i = 0; i < k; i++) { const b = box(.34, .272, .34, PM.H, 0, 0, 0, .02); this.g.add(b); this.runs.push(t => { const u = md(t - s, CY) + i * CY, on = end ? u < end.pick - s : u < tr.T; b.visible = on; if (!on) return; let [x, z] = this.pos(tr, Math.min(u, tr.T)); if (end && u > tr.T - 6) z = Math.min(z, end.stop(u + s)); b.position.set(x, Y, z); const g = end ? 1 : Math.min(1, (tr.T - u) / .3); b.scale.setScalar(Math.max(.01, g)); }); } return tr.T; };
/* 배출: 로봇암이 집은 물품을 배출 컨베이어에 올리면 곧바로 후행 공정으로 이어진다 */
function outfeed(P, px, py, items) {
  const [x, z] = P.at(px, py), A = new Arm('down', .85, .45, .28, [.24, .24]), g = group(), S = 3.6, base = items[0].a, y1 = 852; g.position.set(x, .02, z); g.add(A.root, cyl(.3, .4, M.dark, 0, .2, 0)); P.g.add(g); P.conv([[px, 834], [px, 970]]);
  items.forEach((o, i) => { o.p = Math.max(o.a, i ? items[i - 1].p + S : 0); o.pick = o.p + .6; }); const zq = P.at(px, 760)[1]; items.forEach((o, i) => { o.stop = T => { let q = 0; for (let m = 0; m < i; m++) q += 1 - sm(T, items[m].pick, items[m].pick + .7); return zq - q * .44; }; });
  const mk = () => box(.34, .272, .34, PM.H, 0, 0, 0, .02), b = mk(), out = items.map(mk), Y = P.ct + .137, z1 = P.at(px, y1)[1], L = P.at(px, 966)[1] - z1; g.add(b); P.g.add(...out); const top = P.ct + .272 - .02, home = A.pose(0, top, zq - z, 0), drop = A.pose(0, top + .01, z1 - z, 0); drop.yaw = home.yaw + PI;
  P.runs.push(t => { const T = base + md(t - base, CY); let n = -1; items.forEach((o, i) => { if (T >= o.p && T < o.p + S) n = i; }); const v = n < 0 ? 0 : T - items[n].p, k = n < 0 ? 0 : sm(v, .7, 2.05) - sm(v, 2.35, 3.5), p = lerpPose(home, drop, k); p.y += Math.sin(PI * k) * .3 + (n < 0 ? .25 : .25 * (1 - sm(v, 0, .5)) * (1 - k) + .25 * sm(v, 3, 3.6)); p.phi = 0; A.set(p); A.hose(); b.visible = n >= 0 && v >= .6 && v < 2.15; if (b.visible) { const h = A.tw.localToWorld(V(A.tool, 0, 0)); g.worldToLocal(h); b.position.set(h.x, h.y - .137, h.z); }
    out.forEach((o, i) => { const u = md(T - items[i].p, CY) - 2.15, d = Math.max(0, u - .3) * 1.1; o.visible = u >= 0 && d < L; o.position.set(x, Y, z1 + d); o.scale.setScalar(Math.max(.01, Math.min(1, (L - d) / .3))); }); });
  P.tag(px + 58, py - 10, '로봇암', 1.5).tag(px - 74, 905, '후행 공정으로', .9);
}
function apron(P, x0 = 868, x1 = 1412) { P.pad(x0, 720, 951, 970, 'F').pad(951, 818, 1357, 970, 'F').pad(1357, 720, x1, 970, 'F'); }
Stage.prototype.make_plan = function () { PM = PM || (m => ({ F: m('#a8a8a8'), P: m('#858585'), Q: m('#c1c1c1'), D: m('#828282'), W: m('#e2e2e2'), H: m('#262626'), L: new THREE.MeshBasicMaterial({ color: 0x161616 }), A: new THREE.MeshBasicMaterial({ color: 0x575757 }) }))((c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: .9 })); this.pv = []; this.speed = 1; this.show(PLANS[this.kind].v.length === 3 ? 1 : 1); };
Stage.prototype.show = function (i) { const D = PLANS[this.kind], C = { insp: { s: 50, rot: 1 }, r2r: { s: 40 }, jcet: { s: 70, k: .62 }, hana: { s: 60, k: .55 } }[this.kind]; if (!this.pv[i]) { const g = group(), P = new Plant(this, g, { cx: 0, cy: 0, ...C }); D.v[i](P); g.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true; }); this.s.add(g); this.pv[i] = P; } this.pv.forEach((p, j) => p && (p.g.visible = j === i)); this.vi = i; if (D.at) { const [R, x, z] = D.at[i]; this.v.R = R; this.v.t.set(x, 0, z); } this.pv[i].runs.forEach(f => f(this.t)); this.tagSize(); this.dirty = 1; };
Stage.prototype.tagSize = function () { const h = this.el.clientHeight || 600, px = this.el.clientWidth > 700 ? 30 : 17, s = px / h * 2 * Math.tan(PI / 12); (this.pv || []).forEach(p => p && p.tags.forEach(o => o.scale.set(s * o.userData.a, s, 1))); };
PLAN_KINDS.forEach(k => { INFO[k] = { cam: PLANS[k].cam }; Stage.prototype['make_' + k] = Stage.prototype.make_plan; });
{ const tk = Stage.prototype.tick, sz = Stage.prototype.size; Stage.prototype.tick = function (dt) { if (!this.pv) return tk.call(this, dt); this.t += dt; this.pv[this.vi].runs.forEach(f => f(this.t)); }; Stage.prototype.size = function () { sz.call(this); this.pv && this.tagSize(); }; }
/* 배치 전환 버튼과 설명 */
function planUI(box) { const kind = box.dataset.plan, bs = [...box.querySelectorAll('[data-v]')], pl = $('.pplay', box); let st, i = 1; const pick = n => { i = n; bs.forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === n)); box.querySelectorAll('[data-for]').forEach(x => x.hidden = +x.dataset.for !== n); if (st) st.show(n); }; bs.forEach(b => b.onclick = () => pick(+b.dataset.v)); const lb = on => { pl.innerHTML = on ? IC.pause : IC.play; pl.setAttribute('aria-label', on ? '멈춤' : '재생'); }; lb(!reduce); pl.onclick = () => { if (st) { st.playing = !st.playing; lb(st.playing); } }; pick(1); return () => { st = new Stage($('.cv', box), kind); stages.push(st); st.show(i); }; }
/* ---------- 부천시: 기업 선정 기준을 만든 과정 ---------- */
function board(el) {
  const W = [['핵심 기술 관련도', 50.3], ['1인당 매출액', 26], ['매출 추세', 13.4], ['3개년 전망', 6.8], ['거리', 3.5]], A = ['대표자', '위치', '취급 분야', '산업코드', '대표번호', '거리', '매출액', '직원 수', '중요 기술 관련도', '추세', '전망'], K = { '중요 기술 관련도': 0, '매출액': 1, '직원 수': 1, '추세': 2, '전망': 3, '거리': 4 };
  const S = [A, ['거리', '매출액', '직원 수', '중요 기술 관련도', '추세', '전망', '산업코드', '위치'], ['거리', '매출액', '중요 기술 관련도', '추세', '전망']], T = ['기업별 기본 정보를 폭넓게 수집했습니다.', '분석에 필요한 세부 정보만 남겼습니다.', '매출액을 직원 수로 나눈 1인당 매출액 등 5개 기준으로 정리했습니다.', 'AHP 쌍대 비교로 기준별 가중치를 산출하고, 기업별 점수에 곱해 유치 대상을 도출했습니다.'];
  const st = $('.bst', el), cap = $('.bcap', el), bs = [...el.querySelectorAll('[data-b]')], pl = $('.bplay', el), chips = A.map(t => { const c = document.createElement('span'); c.className = 'chip'; c.textContent = t; st.append(c); return c; }), bars = W.map(([, p], i) => { const b = document.createElement('span'); b.className = 'bbar' + (i ? '' : ' hit'); b.innerHTML = `<i></i><b>${p.toFixed(1)}%</b>`; st.append(b); return b; }); let n = 0, on = !reduce, tm;
  const lay = () => { const w = st.clientWidth; if (!w) return; const last = n === 3, L = S[Math.min(n, 2)], nm = w < 520, gx = nm ? 8 : 12, H = nm ? 40 : 52; chips.forEach((c, i) => { const t = A[i]; c.textContent = n >= 2 && t === '매출액' ? '1인당 매출액' : last && K[t] !== undefined && t !== '직원 수' ? W[K[t]][0] : t; });
    const h = st.clientHeight, rows = [[]]; let x = 0; L.forEach(t => { const c = chips[A.indexOf(t)], cw = c.offsetWidth; if (x + cw > w && x) { rows.push([]); x = 0; } rows[rows.length - 1].push([c, cw]); x += cw + gx; }); const live = new Set(L.map(t => chips[A.indexOf(t)])), rh = H + gx, y0 = (h - rows.length * rh + gx) / 2, place = (c, x, y) => c.style.transform = `translate(${x}px,${y}px)`; chips.forEach(c => c.classList.toggle('off', !live.has(c)));
    if (!last) { rows.forEach((r, j) => { let x = (w - r.reduce((a, q) => a + q[1] + gx, -gx)) / 2; r.forEach(([c, cw]) => { place(c, x, y0 + j * rh); x += cw + gx; }); }); if (n >= 2) { const a = chips[A.indexOf('매출액')]; chips[A.indexOf('직원 수')].style.transform = a.style.transform; } }
    const rr = h / 5, bx = nm ? 128 : 190; W.forEach(([, p], i) => { bars[i].style.cssText = `top:${i * rr + (rr - H) / 2}px;left:${bx}px;right:0;height:${H}px`; $('i', bars[i]).style.width = last ? `calc((100% - 76px) * ${p / 50.3})` : 0; bars[i].classList.toggle('on', last); }); if (last) A.forEach((t, i) => { if (K[t] !== undefined) place(chips[i], 0, K[t] * rr + (rr - H) / 2); });
    cap.textContent = T[n]; bs.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
  const run = () => { clearInterval(tm); if (on) tm = setInterval(() => { if (!el.closest('main').hidden) { n = (n + 1) % 4; lay(); } }, 3600); }, lb = () => { pl.innerHTML = on ? IC.pause : IC.play; pl.setAttribute('aria-label', on ? '멈춤' : '재생'); }; bs.forEach((b, i) => b.onclick = () => { n = i; on = false; lb(); run(); lay(); }); pl.onclick = () => { on = !on; lb(); run(); }; if (reduce) n = 3; lb(); run(); new ResizeObserver(lay).observe(st); document.fonts && document.fonts.ready.then(lay); lay();
}
const plans = {}; all('[data-plan]').forEach(b => plans[b.dataset.plan] = planUI(b)); all('.board').forEach(board);

/* ---------- 랩 투어 ---------- */
function tour(st) {
  const it = [...document.querySelectorAll('#mou li')], all = $('#lab-all'), pl = $('#lab-play'); let auto = !reduce, sel = -1, t = 0;
  const go = i => { sel = i; st.fR = i < 0 ? 0 : st.st[i].R; st.focus = i < 0 ? null : st.st[i].g.position.clone().add(V(0, .95, 0)); it.forEach((x, j) => { x.classList.toggle('on', j === i); $('button', x).setAttribute('aria-pressed', j === i); }); all.setAttribute('aria-pressed', i < 0); st.dirty = 1; }; st.go = go;
  it.forEach((x, i) => $('button', x).onclick = () => { auto = false; go(sel === i ? -1 : i); }); all.onclick = () => { auto = false; go(-1); }; const lb = () => { pl.innerHTML = st.playing ? IC.pause : IC.play; pl.setAttribute('aria-label', st.playing ? '멈춤' : '재생'); }; lb(); pl.onclick = () => { st.playing = !st.playing; if (!st.playing) auto = false; lb(); }; st.speed = 1;
  st.tour = dt => { if (!auto) return; t += dt; if (t > (sel < 0 ? 4 : 6)) { t = 0; go(sel >= 5 ? -1 : sel + 1); } };
}

/* ---------- 화면 전환과 시작 ---------- */
const uis = {}; document.querySelectorAll('.sim[data-scene]').forEach(x => uis[x.dataset.scene] = ui(x));
const made = {}, make = (k, f) => { if (made[k]) return; made[k] = 1; try { M = M || materials(); f(); } catch (e) { console.error(e); document.querySelectorAll('.cv').forEach(c => { if (!$('canvas', c)) c.innerHTML = '<p class="fail">이 브라우저에서는 3D 장면을 열 수 없습니다. 설명과 결과는 그대로 볼 수 있습니다.</p>'; }); } };
const views = [...document.querySelectorAll('[data-view]')];
function park() { for (const s of stages) { const show = !s.el.closest('[hidden]'); if (!show && !s.off) { s.off = 1; s.r.forceContextLoss(); } else if (show && s.off) { s.off = 0; s.r.forceContextRestore(); } } }
function route(first) {
  let h = location.hash.slice(1); if (h === 'layout') h = 'univ'; const cat = h === 'lx' || h === 'univ' ? h : null; if (cat) { all('[data-cat]').forEach(g => g.hidden = g.dataset.cat !== cat); all('.tabs a').forEach(a => a.setAttribute('aria-current', a.hash === '#' + cat)); } const v = views.find(x => x.id === h) || views[0], home = v === views[0]; views.forEach(x => x.hidden = x !== v); document.body.classList.toggle('case', !home);
  if (home) { make('hero', () => stages.push(new Stage($('.hero .cv'), 'unload', true))); const t = cat ? $('#work') : h && document.getElementById(h); if (t && t !== v) t.scrollIntoView(); else if (!first) scrollTo(0, 0); }
  else { scrollTo(0, 0); if (uis[v.id]) make(v.id, () => { const u = uis[v.id], s = new Stage(u.cv, u.kind); stages.push(s); bind(s, u); if (u.kind === 'pal') lab(s); }); v.querySelectorAll('[data-plan]').forEach(b => make(b.dataset.plan, plans[b.dataset.plan])); if (v.id === 'tdl') make('lab', () => { const L = new Stage($('#labcv'), 'lab'); stages.push(L); tour(L); }); }
}
addEventListener('hashchange', () => { route(); setTimeout(park, 60); }); route(1);
let last = performance.now();
const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; for (const s of stages) { if (!s.vis || s.off || s.gone) continue; const run = s.playing && !s.halted; if (run) s.tick(dt * s.speed); s.tour && run && s.tour(dt); if (run || s.dirty || s.close) { s.look(); s.dirty = s.moving ? 1 : 0; s.r.render(s.s, s.c); } s.hud && s.hud(); s.lab !== 1 && s.lab && s.lab(); } requestAnimationFrame(frame); };
requestAnimationFrame(frame);
}

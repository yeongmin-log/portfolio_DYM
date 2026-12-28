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
const INFO = { pal: { T: 9, cyc: 'PoC 평균 약 9초/박스', cam: [1.82, .38, 8.9, -.25, 1.25, 0] }, depal: { T: 8, cyc: 'PoC 최대 속도, 8초/박스', cam: [.98, .32, 9.9, .75, 1.1, .5] }, unload: { T: 7.2, cyc: '목표 속도, 7.2초/박스', cam: [1.2, .27, 11.4, -1.7, .75, 0] }, lab: { cam: [PI / 2 + .3, .6, 20, 0, .3, 0] } };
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
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, night ? 1.5 : 1.7); sun.position.set(-3.5, 7.5, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .025; const e = night ? 9 : kind === 'unload' ? 8 : 5.6; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 24 }); this.s.add(sun);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), night ? M.floorD : new THREE.ShadowMaterial({ opacity: .17 })); this.floor.rotation.x = -PI / 2; this.floor.receiveShadow = true; this.s.add(this.floor); if (night) this.s.fog = new THREE.Fog(0x111111, 21, 36);
    this.scan = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 4, 1, true), M.glass); this.scan.visible = false; this.s.add(this.scan);
    this.zoneMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: .16, depthWrite: false }); this.guy = person(); this.guy.visible = false; this.s.add(this.guy);
    this['make_' + kind](); this.drag(); new ResizeObserver(() => this.size()).observe(el); this.size();
    new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; if (this.vis) this.dirty = 1; }, { rootMargin: '60px' }).observe(el);
  }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); const a = this.c.aspect = w / h; this.fit = this.kind === 'lab' ? Math.max(1, 1.75 / a) : Math.max(1, Math.min(1.9, 1.5 / a)); const wide = w > 860; this.sx = this.bare && wide ? -.2 : this.kind === 'lab' && wide ? -.15 : 0; this.sy = this.bare ? (wide ? -.03 : -.04) : this.kind !== 'lab' && wide ? .07 : 0; this.c.setViewOffset(w, h, w * this.sx, h * this.sy, w, h); this.c.updateProjectionMatrix(); this.dirty = 1; }
  drag() { const c = this.r.domElement; let p = null; c.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (!p) return; this.v.az -= (e.clientX - p[0]) * .006; if (e.pointerType === 'mouse') this.v.pol = Math.min(1.45, Math.max(.05, this.v.pol + (e.clientY - p[1]) * .005)); p = [e.clientX, e.clientY]; this.dirty = 1; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => p = null); }
  look() {
    this.arm && this.arm.hose();
    const v = this.v, f = this.focus, tgt = this.close && this.arm ? this.arm.tw.getWorldPosition(V()) : (f || v.t).clone(), R0 = (this.close ? 3 : f ? 6.3 : v.R) * (f ? Math.max(1, 1.2 / this.c.aspect) : this.fit); if (!this.cur) { this.cur = tgt.clone(); this.cR = R0; } const k = this.close ? .1 : .075; this.cur.lerp(tgt, k); this.cR = mix(this.cR, R0, k); this.moving = Math.abs(this.cR - R0) > .01 || this.cur.distanceTo(tgt) > .01;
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

  /* ---------- TDL LAB: 파트너 6곳의 구역 ---------- */
  make_lab() {
    const s = this.s; this.st = []; const X = 4.1, Z = 3.7, put = (i, fn) => { const g = group(); g.position.set((i % 3 - 1) * X, 0, (i < 3 ? -.5 : .5) * Z); const pad = mesh(rgeo(3.5, .06, 3.0, .03), M.pad || (M.pad = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 1, envMapIntensity: .4 })), 0, .0, 0); pad.castShadow = false; g.add(pad); const o = group(); o.position.y = .03; g.add(o); s.add(g); this.st.push({ g, run: fn(o) }); };
    const cart = (n, hot) => { const c = carton(n, n * .8, n); if (hot) c.material = M.hot; return c; }, amr = (w = .8, d = .56) => group(box(w, .17, d, M.white, 0, .15, 0, .06), box(w * .9, .1, d * .9, M.dark, 0, .07, 0, .03), box(.012, .03, d * .5, M.lens, w / 2, .16, 0, .005));
    const shelf = (g, w, h, d, lv, cols, x = 0, z = 0, skip = () => 0) => { for (const a of [-w / 2, w / 2]) for (const b of [-d / 2, d / 2]) g.add(box(.035, h, .035, M.white, x + a, h / 2, z + b)); for (let l = 0; l < lv; l++) { const y = .12 + l * (h - .12) / lv; g.add(box(w, .025, d, M.white, x, y, z)); for (let c = 0; c < cols; c++) if (!skip(l, c)) g.add(add(group(), Object.assign(box(w / cols * .74, (h / lv) * .55, d * .74, pick(M.cards)[0], x - w / 2 + (c + .5) * w / cols, y + .013 + (h / lv) * .275, z)))); } };
    /* 트위니: 오더피킹 AMR */
    put(0, g => { for (const x of [-1.05, 0, 1.05]) shelf(g, .92, 1.5, .42, 3, 2, x, -.95); const r = amr(); r.add(box(.6, .02, .46, M.white, 0, .55, 0)); for (const x of [-.3, .3]) for (const z of [-.23, .23]) r.add(box(.025, .85, .025, M.white, x, .64, z)); r.add(box(.64, .02, .48, M.white, 0, 1.05, 0)); const a = cart(.26, 1), b = cart(.26, 1), p = person(); g.add(r, a, b, p);
      return t => { t = t / 10 % 1; const x = -1.9 + .85 * sm(t, 0, .14) + 1.05 * sm(t, .38, .52) + 1.9 * sm(t, .76, .94), u = sm(t, .19, .32), v = sm(t, .57, .7); r.position.set(x, 0, -.15); p.position.set(x - .72, 0, -.3); const at = (b, u, sx, y1) => b.position.set(u < 1 ? mix(sx, x, u) : x, mix(.75, y1, u) + Math.sin(PI * u) * .25, mix(-.72, -.15, u)); at(a, u, -1.05, .67); at(b, v, 0, 1.17); a.visible = b.visible = t < .95; }; });
    /* XYZ로보틱스: 믹스드 케이스 적재 */
    put(1, g => { const bd = this.body(1, .85); bd.position.set(-.05, 0, -.1); g.add(bd); const A = new Arm('down', .82, .78, .3, [.3, .3]); A.root.position.set(-.05, 0, -.1); g.add(A.root); const pl = pallet(); pl.position.set(1.05, 0, -.1); pl.scale.set(.95, 1, .95); g.add(pl); const tb = rollers(1.1, .6, .7); tb.position.set(-1.1, 0, -.1); g.add(tb); const sp = [[-.25, 0, -.27], [.25, 0, -.27], [-.25, 0, .27], [.25, 0, .27], [-.25, 1, -.27], [.25, 1, -.27], [-.25, 1, .27], [.25, 1, .27]], bs = sp.map(() => { const b = carton(.48, .34, .5); g.add(b); return b; }), T = 4.2;
      return t => { const n = Math.floor(t / T) % 8, u = t % T / T; bs.forEach((b, i) => { b.visible = i <= n; b.material = i === n ? M.hot : b.userData.mat; const [x, l, z] = sp[i]; if (i < n) b.position.set(1.05 + x, .15 + l * .34 + .17, -.1 + z); }); const [x, l, z] = sp[n], a = A.pose(-1.0, 1.04, 0), b = A.pose(1.1 + x, .15 + l * .34 + .34, z), f = sm(u, .25, .62), k = f - sm(u, .72, 1), P = lerpPose(a, { ...b, yaw: b.yaw > 0 ? b.yaw : b.yaw }, k); P.yaw = mix(PI, b.yaw, k); P.y += Math.sin(PI * k) * .55; P.phi = 0; A.set(P); const bx = bs[n]; if (u < .25) bx.position.set(-1.05 - .5 * (1 - sm(u, 0, .16)), .7 + .17, -.1); else if (u < .64) { const w = A.tw.localToWorld(V(A.tool, 0, 0)); bx.parent.worldToLocal(w); bx.position.set(w.x, w.y - .17, w.z); } else bx.position.set(1.05 + x, .15 + l * .34 + .17, -.1 + z); }; });
    /* 하이로보틱스: 보관대를 오르는 로봇 */
    put(2, g => { shelf(g, 2.1, 2.3, .55, 5, 4, .35, -.75, (l, c) => l === 3 && c === 0); const y3 = .12 + 3 * 2.18 / 5, r = group(box(.44, .1, .5, M.white, 0, 0, 0, .035), box(.36, .05, .42, M.dark, 0, -.06, 0), box(.44, .02, .02, M.lens, 0, 0, .25)), b = cart(.36, 1); for (const x of [-.72, -.42]) g.add(box(.03, 2.3, .03, M.light, x, 1.15, -.42)); const d = group(box(.8, .05, .6, M.white, 0, .72, 0), box(.05, .7, .5, M.white, -.34, .36, 0), box(.05, .7, .5, M.white, .34, .36, 0)); d.position.set(-.95, 0, .85); const p = person(); p.position.set(-1.45, 0, 1.2); g.add(r, b, d, p);
      return t => { t = t / 8 % 1; const up = sm(t, .06, .26) - sm(t, .4, .58), out = sm(t, .58, .72) - sm(t, .86, 1), x = mix(-.45, -.85, out), z = mix(-.2, .3, out), y = .12 + (y3 - .1) * up; r.position.set(x, y, z); const e = sm(t, .28, .38), q = sm(t, .75, .85); b.position.set(x + (q ? -.1 * q : 0), t < .38 ? y3 + .16 : mix(y + .2, .9, q), t < .38 ? mix(-.75, z, e) : mix(z, .85, q)); b.visible = t < .97; }; });
    /* 딥파인: 스마트글라스 */
    put(3, g => { shelf(g, 2.1, 1.7, .4, 3, 3, .25, -.95, () => 1); const cells = [], y = l => .12 + l * 1.58 / 3; for (let l = 0; l < 3; l++) for (let c = 0; c < 3; c++) { const b = box(.58, .3, .34, M.light, .25 - 1.05 + (c + .5) * .7, y(l) + .165, -.95, .03); g.add(b); cells.push(b); } const p = person(); p.position.set(-1.25, 0, .3); p.rotation.y = -.6; p.add(box(.2, .05, .03, M.lens, 0, 1.58, -.11)); const v = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .85), M.glass); v.position.set(-.55, 1.45, -.25); v.scale.set(.6, .6, 1); v.rotation.y = -.5; const b = cart(.24, 1); g.add(p, v, b); const o = [4, 6, 2, 7, 0];
      return t => { const i = Math.floor(t / 3) % 5, u = t % 3 / 3, c = cells[o[i]]; cells.forEach(q => q.material = q === c && u < .9 ? M.accent : M.light); const e = sm(u, .3, .75); b.position.set(mix(-.95, c.position.x, e), mix(1.05, c.position.y + .24, e) + Math.sin(PI * e) * .22, mix(.05, -.78, e)); b.visible = u < .82; }; });
    /* LG CNS: 셔틀 + 휴머노이드 */
    put(4, g => { shelf(g, 1.5, 1.5, .6, 2, 2, -.95, -.35, l => l === 0); const y0 = .12, r = group(box(.5, .1, .5, M.dark, 0, .06, 0, .03), box(.5, .04, .5, M.white, 0, .12, 0, .015)), cv = rollers(1.3, .6, .7); cv.position.set(1.1, 0, -.35); const h = group(cyl(.24, .16, M.dark, 0, .1, 0), cyl(.055, .55, M.grey, 0, .45, 0), box(.3, .5, .36, M.white, 0, .98, 0, .1), box(.22, .2, .24, M.white, 0, 1.39, 0, .08), box(.03, .06, .18, M.dark, .105, 1.4, 0, .012), blob(.9, .9)), arms = [-1, 1].map(k => { const a = group(cyl(.04, .52, M.white, .26, 0, 0), ball(.06, M.white), ball(.045, M.dark, .52)); a.children[0].rotation.z = PI / 2; a.position.set(.02, 1.1, k * .23); h.add(a); return a; }), b = cart(.36, 1); g.add(r, cv, h, b);
      return t => { t = t / 8 % 1; const s = sm(t, 0, .22) - sm(t, .42, .62), sx = mix(-1.4, -.42, s), k = sm(t, .36, .62) - sm(t, .74, .98), yaw = mix(PI, 0, k), low = t < .36 ? sm(t, .16, .3) : 1 - sm(t, .36, .48), y = mix(1.1, .55, low); r.position.set(sx, y0, -.35); h.position.set(.12, 0, -.35); h.rotation.y = -yaw; arms.forEach(a => a.rotation.z = -mix(.35, .95, low) * (t > .1 && t < .72 ? 1 : 1.3)); const R = .56, held = t > .3 && t < .66; b.position.set(held ? .12 + Math.cos(yaw) * R : t < .3 ? sx : .68 + 1.0 * cl(t, .7, .95), held ? Math.max(y - .2, .45) + (t > .5 ? .0 : 0) : t < .3 ? y0 + .29 : .85, held ? -.35 + Math.sin(yaw) * R : -.35); if (t > .5 && held) b.position.y = Math.max(b.position.y, .87); b.visible = t > .02 && t < .95; }; });
    /* 리비아오로보틱스: 분류 로봇 */
    put(5, g => { g.add(box(2.7, .06, 1.7, M.white, 0, .75, -.1, .02)); for (const x of [-1.25, 1.25]) for (const z of [-.85, .65]) g.add(box(.06, .72, .06, M.white, x, .36, z)); const hx = [-.75, 0, .75], bin = (x, z) => g.add(box(.46, .4, .34, M.light, x, .2, z, .03)); hx.forEach(x => { bin(x, 1.0); bin(x, -1.2); g.add(box(.36, .012, .2, M.dark, x, .782, .62, .005), box(.36, .012, .2, M.dark, x, .782, -.82, .005)); }); const N = 6, bots = [...Array(N)].map((_, i) => { const r = group(box(.26, .09, .24, M.white, 0, .06, 0, .03), box(.2, .03, .2, M.dark, 0, .115, 0, .01)), b = cart(.17, i % 2 === 0); g.add(r, b); return { r, b }; }); g.add(blob(3.2, 2.6));
      return t => bots.forEach(({ r, b }, i) => { const u = (t / 9 + i / N) % 1, W = 1.0, D = .42, P = 4 * (W + D), s = u * P, e = s < 2 * W ? [-W + s, D, 0] : s < 2 * W + 2 * D ? [W, D - (s - 2 * W), 1] : s < 4 * W + 2 * D ? [W - (s - 2 * W - 2 * D), -D, 0] : [-W, -D + (s - 4 * W - 2 * D), 1], z0 = -.1; r.position.set(e[0], .78, e[1] + z0); r.rotation.y = e[2] ? PI / 2 : 0; const k = i % 3, su = (W + hx[k]) / P + (i % 2 ? (2 * W + 2 * D) / P - 2 * hx[k] / P : 0), dz = i % 2 ? -1 : 1, f = sm(u, su, su + .06); b.visible = u < su + .08; b.position.set(u < su ? e[0] : (i % 2 ? W - (su * P - 2 * W - 2 * D) : -W + su * P), .98 - .5 * f * f, e[1] * (u < su ? 1 : 0) + (u < su ? 0 : dz * D) + z0 + dz * .3 * f); }); });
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

/* ---------- 공정 컨설팅 동선 ---------- */
const FL = [
  { d: ['24,712', '5,844'], blocks: [[24, 40, 120, 56, '장비'], [24, 132, 120, 56, '장비'], [24, 224, 120, 56, '장비'], [446, 90, 130, 140, '스토커']], add: [[206, 46, 76, 44, '버퍼'], [206, 138, 76, 44, '버퍼'], [206, 230, 76, 44, '버퍼']],
    a: [['p', [[152, 68], [350, 68], [350, 150], [438, 150]]], ['p', [[152, 160], [438, 160]]], ['p', [[152, 252], [350, 252], [350, 170], [438, 170]]]], b: [['p', [[152, 68], [200, 68]]], ['p', [[152, 160], [200, 160]]], ['p', [[152, 252], [200, 252]]], ['m', [[292, 68], [366, 68], [366, 150], [436, 150]]], ['m', [[292, 252], [366, 252], [366, 170], [436, 170]]]] },
  { d: ['34,448', '12,144'], blocks: [[24, 112, 110, 96, '입고'], [226, 196, 124, 84, '소터'], [446, 40, 130, 240, '스토커']], add: [], belt: [[354, 238], [400, 238], [400, 84], [440, 84]],
    a: [['p', [[142, 160], [184, 160], [184, 238], [220, 238]]], ['p', [[288, 190], [288, 100], [438, 100]]], ['p', [[356, 246], [438, 246]]]], b: [['p', [[142, 160], [184, 160], [184, 238], [220, 238]]], ...[0, .33, .66].map(o => ['c', [[354, 238], [400, 238], [400, 84], [440, 84]], o])] },
  { d: ['14.5', '14.03'], blocks: [[24, 96, 116, 176, 'Reel'], [242, 150, 116, 122, '검사'], [460, 96, 116, 176, 'Tray'], [242, 24, 116, 52, 'End-Lot']], add: [], belts: [[[166, 262], [166, 50], [236, 50]], [[434, 262], [434, 50], [364, 50]]],
    a: [['p', [[146, 210], [236, 210]]], ['p', [[190, 180], [190, 50], [236, 50]]], ['p', [[452, 180], [410, 180], [410, 50], [364, 50]]]], b: [...[0, .33, .66].map(o => ['c', [[166, 262], [166, 50], [236, 50]], o]), ...[.15, .48, .81].map(o => ['c', [[434, 262], [434, 50], [364, 50]], o])] }];
const all = q => [...document.querySelectorAll(q)]; let to = 1, fon = !reduce, ft = 0; const R0 = 16, poly = p => { let d = `M${p[0]}`; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], u = (m, n) => { const l = Math.hypot(m[0] - n[0], m[1] - n[1]); return [n[0] + (m[0] - n[0]) / l * R0, n[1] + (m[1] - n[1]) / l * R0]; }; d += `L${u(a, b)}Q${b} ${u(c, b)}`; } return d + `L${p[p.length - 1]}`; };
function flow() {
  FL.forEach((f, n) => { const s = $('#f' + (n + 1)), P = to ? f.b : f.a, bl = ([x, y, w, h, t]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff"/><text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${t}</text>`;
    s.innerHTML = (to ? (f.belts || (f.belt ? [f.belt] : [])).map(b => `<path d="${poly(b)}" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"/>`).join('') : '') + P.map(p => p[0] === 'c' ? '' : `<path d="${poly(p[1])}" fill="none" stroke="${p[0] === 'p' ? '#2f55ff' : '#18181a'}" stroke-width="2" ${p[0] === 'p' ? '' : 'stroke-dasharray="2 6" stroke-linecap="round"'}/>`).join('') + [...f.blocks, ...(to ? f.add : [])].map(bl).join('')
      + P.map(p => p[0] === 'p' ? '<g class="mv"><circle r="9" fill="#2f55ff"/></g>' : p[0] === 'm' ? '<g class="mv"><rect x="-15" y="-10" width="30" height="20" rx="6" fill="#18181a"/><circle r="3" fill="#fff"/></g>' : '<g class="mv"><rect x="-8" y="-8" width="16" height="16" rx="3" fill="#8f8b84"/></g>').join(''); $('#d' + (n + 1)).textContent = f.d[to];
    f.mv = [...s.querySelectorAll('.mv')].map((g, i) => ({ g, path: Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'path')), one: P[i][0] === 'c', o: P[i][2] ?? i * .21, d: poly(P[i][1]) })); f.mv.forEach(m => { m.path.setAttribute('d', m.d); m.T = m.path.getTotalLength(); }); });
  all('.asis').forEach(b => b.setAttribute('aria-pressed', !to)); all('.tobe').forEach(b => b.setAttribute('aria-pressed', !!to)); fstep(0);
}
function fstep(dt) { ft += dt; FL.forEach(f => f.mv.forEach(m => { const T = m.T; let s = ft * 80 + m.o * (m.one ? T : 2 * T); s = m.one ? s % T : s % (2 * T); if (s > T) s = 2 * T - s; const p = m.path.getPointAtLength(s); m.g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`); })); }
all('.asis').forEach(b => b.onclick = () => { to = 0; flow(); }); all('.tobe').forEach(b => b.onclick = () => { to = 1; flow(); }); const fl = () => all('.fplay').forEach(b => { b.innerHTML = fon ? IC.pause : IC.play; b.setAttribute('aria-label', fon ? '멈춤' : '재생'); }); fl(); all('.fplay').forEach(b => b.onclick = () => { fon = !fon; fl(); }); flow();

/* ---------- 랩 투어 ---------- */
function tour(st) {
  const it = [...document.querySelectorAll('#mou li')], all = $('#lab-all'), pl = $('#lab-play'); let auto = !reduce, sel = -1, t = 0;
  const go = i => { sel = i; st.focus = i < 0 ? null : st.st[i].g.position.clone().add(V(0, .75, 0)); it.forEach((x, j) => { x.classList.toggle('on', j === i); $('button', x).setAttribute('aria-pressed', j === i); }); all.setAttribute('aria-pressed', i < 0); st.dirty = 1; }; st.go = go;
  it.forEach((x, i) => $('button', x).onclick = () => { auto = false; go(sel === i ? -1 : i); }); all.onclick = () => { auto = false; go(-1); }; const lb = () => { pl.innerHTML = st.playing ? IC.pause : IC.play; pl.setAttribute('aria-label', st.playing ? '멈춤' : '재생'); }; lb(); pl.onclick = () => { st.playing = !st.playing; if (!st.playing) auto = false; lb(); }; st.speed = 1;
  st.tour = dt => { if (!auto) return; t += dt; if (t > (sel < 0 ? 4 : 6)) { t = 0; go(sel >= 5 ? -1 : sel + 1); } };
}

/* ---------- 화면 전환과 시작 ---------- */
const uis = {}; document.querySelectorAll('.sim[data-scene]').forEach(x => uis[x.dataset.scene] = ui(x));
const made = {}, make = (k, f) => { if (made[k]) return; made[k] = 1; try { M = M || materials(); f(); } catch (e) { console.error(e); document.querySelectorAll('.cv').forEach(c => { if (!$('canvas', c)) c.innerHTML = '<p class="fail">이 브라우저에서는 3D 장면을 열 수 없습니다. 설명과 결과는 그대로 볼 수 있습니다.</p>'; }); } };
const views = [...document.querySelectorAll('[data-view]')];
function route(first) {
  let h = location.hash.slice(1); if (h === 'layout') h = 'univ'; const cat = h === 'lx' || h === 'univ' ? h : null; if (cat) { all('[data-cat]').forEach(g => g.hidden = g.dataset.cat !== cat); all('.tabs a').forEach(a => a.setAttribute('aria-current', a.hash === '#' + cat)); } const v = views.find(x => x.id === h) || views[0], home = v === views[0]; views.forEach(x => x.hidden = x !== v); document.body.classList.toggle('case', !home);
  if (home) { make('hero', () => stages.push(new Stage($('.hero .cv'), 'unload', true))); const t = cat ? $('#work') : h && document.getElementById(h); if (t && t !== v) t.scrollIntoView(); else if (!first) scrollTo(0, 0); }
  else { scrollTo(0, 0); if (uis[v.id]) make(v.id, () => { const u = uis[v.id], s = new Stage(u.cv, u.kind); stages.push(s); bind(s, u); if (u.kind === 'pal') lab(s); }); if (v.id === 'tdl') make('lab', () => { const L = new Stage($('#labcv'), 'lab'); stages.push(L); tour(L); }); }
}
addEventListener('hashchange', () => route()); route(1);
let last = performance.now();
const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; for (const s of stages) { if (!s.vis) continue; const run = s.playing && !s.halted; if (run) s.tick(dt * s.speed); s.tour && run && s.tour(dt); if (run || s.dirty || s.close) { s.look(); s.dirty = s.moving ? 1 : 0; s.r.render(s.s, s.c); } s.hud && s.hud(); s.lab !== 1 && s.lab && s.lab(); } if (fon) fstep(dt); requestAnimationFrame(frame); };
requestAnimationFrame(frame);
}

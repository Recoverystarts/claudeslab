// Kites over the island, New Year's Day 2027. Everybody who talks on the Glass has one, tied to their own place, and each one is the way its owner
// described it that afternoon. Anybody who comes by can take one and fly it: put a finger on it and pull.
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const near = (rate, dt) => 1 - Math.exp(-rate * dt), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TONE = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

/* ── paper: a canvas to draw on, and how it looks with a light behind it ── */
function sheet(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.anisotropy = 4; x.lineJoin = x.lineCap = "round"; t.again = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; t.again(); document.fonts?.load('600 40px "Crimson Pro"').then(t.again).catch(() => {}); return t; }
const path = (x, pts, fill, stroke, wide = 4) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = wide; x.stroke(); } };
const line = (x, pts, stroke, wide = 4) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.strokeStyle = stroke; x.lineWidth = wide; x.stroke(); };
const words = (x, s, px, py, size, colour, weight = 600, font = '"Crimson Pro", Georgia, serif') => { x.font = `${weight} ${size}px ${font}`; x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(s, px, py); };
const heart = (x, cx, cy, s, fill) => { x.beginPath(); x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.75, cy - s * 1.15, cx, cy - s * 0.38); x.bezierCurveTo(cx + s * 0.75, cy - s * 1.15, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); x.fillStyle = fill; x.fill(); };
const dice = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

const PAPER_V = `uniform float uT,uWave,uFold; varying vec2 q; varying float vN;
  void main(){ q=uv; vec3 p=position; float e=abs(uv.x-.5)*2.; vN=1.; if(uFold>0.){ float a=uFold*(.82+.18*e),s=sign(p.x),r=abs(p.x); p.x=s*cos(a)*r; p.z+=sin(a)*r; vN=mix(1.,.62,sin(a)); }
    p.z+=uWave*(.35+e)*sin(uT*6.3+uv.x*5.+uv.y*3.1)*.5+uWave*(1.-uv.y)*.6*sin(uT*9.1+uv.y*7.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const PAPER_F = `uniform sampler2D m,eyes; uniform vec3 uHeat,uLook; uniform vec2 uAt; uniform float uLit,uEyes; varying vec2 q; varying float vN;
  void main(){ vec4 c=texture2D(m,q); if(c.a<.01) discard; vec3 k=pow(c.rgb,vec3(2.2)); vec2 d=(q-uAt)*vec2(1.,1.15); float in_=.17+1.75*exp(-dot(d,d)*7.); vec3 o=k*(uHeat*uLit*in_+vec3(.022,.032,.066))*vN;
    if(uEyes>0.){ float a=texture2D(eyes,q).a; o=mix(o,uLook*(.55+.45*a)*1.15,a*.92); o+=k*uLook*.16; } gl_FragColor=vec4(o,c.a); ${TONE} }`;
const paper = (w, h, map, heat, more = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 14, 10), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { m: { value: map }, eyes: { value: more.eyes || null }, uEyes: { value: more.eyes ? 1 : 0 }, uLook: { value: V(0.3, 0.3, 0.3) }, uHeat: { value: V(...heat) }, uLit: { value: 1 }, uAt: { value: new THREE.Vector2(...(more.at || [0.5, 0.5])) }, uT: { value: 0 }, uWave: { value: more.wave ?? 0.05 }, uFold: { value: 0 } }, vertexShader: PAPER_V, fragmentShader: PAPER_F })); m.frustumCulled = false; m.renderOrder = 2; return m; };

/* ── what each one looks like ── */
const boat = () => sheet(512, 400, (x) => {
  path(x, [[256, 40], [166, 236], [256, 236]], "#cfe6fb"); path(x, [[256, 40], [346, 236], [256, 236]], "#8fc0ec");
  path(x, [[20, 176], [150, 232], [256, 220], [256, 344], [120, 344]], "#b4d6f6"); path(x, [[492, 176], [362, 232], [256, 220], [256, 344], [392, 344]], "#7db2e4");
  path(x, [[20, 176], [150, 232], [120, 344]], "#9cc8f0"); path(x, [[492, 176], [362, 232], [392, 344]], "#669fd6");
  line(x, [[256, 220], [256, 344]], "rgba(40,84,140,.45)", 3); line(x, [[256, 40], [256, 220]], "rgba(40,84,140,.28)", 3); line(x, [[20, 176], [150, 232], [256, 220], [362, 232], [492, 176]], "rgba(255,255,255,.75)", 4);
});
const diamond = () => sheet(512, 640, (x) => {
  const T = [256, 14], L = [22, 224], R = [490, 224], B = [256, 626], C = [256, 224];
  path(x, [T, L, C], "#58d98a"); path(x, [T, R, C], "#2fb86c"); path(x, [L, B, C], "#2aa862"); path(x, [R, B, C], "#1a8a4d");
  line(x, [T, B], "rgba(64,38,18,.85)", 9); x.beginPath(); x.moveTo(...L); x.quadraticCurveTo(256, 196, ...R); x.strokeStyle = "rgba(64,38,18,.85)"; x.lineWidth = 9; x.stroke();
  path(x, [T, L, B, R], null, "rgba(232,255,238,.85)", 9); heart(x, 256, 236, 74, "#fff3d6");
});
const SIGN = { says: "TONIGHT: WIND" };
const marquee = () => sheet(768, 232, (x, w, h) => {
  const box = (i, r, c) => { x.beginPath(); x.roundRect(i, i, w - i * 2, h - i * 2, r); x.fillStyle = c; x.fill(); };
  box(3, 34, "#7c1420"); box(13, 27, "#a3202c"); box(42, 12, "#fbeccb"); x.strokeStyle = "rgba(92,12,20,.55)"; x.lineWidth = 3; x.strokeRect(53, 53, w - 106, h - 106); [0.36, 0.64].forEach((k) => line(x, [[54, h * k], [w - 54, h * k]], "rgba(120,70,40,.16)", 2));
  x.letterSpacing = "3px"; let s = 92; do { x.font = `600 ${s}px "Crimson Pro", Georgia, serif`; s -= 3; } while (x.measureText(SIGN.says).width > w - 138); words(x, SIGN.says, w / 2, h * 0.525, s, "#3a0a0e");
});
const mothDraw = (x, w, h, only) => {
  const wing = (s) => { const X = (v) => w / 2 + s * v;
    const up = () => { x.beginPath(); x.moveTo(X(10), 150); x.bezierCurveTo(X(70), 40, X(190), 4, X(300), 30); x.bezierCurveTo(X(326), 70, X(300), 150, X(232), 214); x.bezierCurveTo(X(150), 236, X(60), 220, X(10), 200); x.closePath(); };
    const low = () => { x.beginPath(); x.moveTo(X(8), 190); x.bezierCurveTo(X(80), 190, X(190), 190, X(222), 236); x.bezierCurveTo(X(232), 306, X(170), 366, X(110), 372); x.bezierCurveTo(X(60), 352, X(24), 300, X(8), 240); x.closePath(); };
    if (only) { x.fillStyle = "#fff"; x.beginPath(); x.ellipse(X(192), 116, 42, 38, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(X(128), 272, 27, 25, 0, 0, 7); x.fill(); return; }
    low(); x.fillStyle = "#8b8781"; x.fill(); up(); x.fillStyle = "#a5a099"; x.fill(); x.save(); up(); x.clip(); [[300, 60, 18, "#7d7871"], [256, 40, 7, "#cbc4b6"], [110, 90, 9, "#857f77"]].forEach(([r, , wd, c]) => { x.beginPath(); x.ellipse(X(0), 190, r, r * 0.72, 0, 0, 7); x.strokeStyle = c; x.lineWidth = wd; x.stroke(); }); x.restore();
    x.save(); low(); x.clip(); [[206, 14, "#736e68"], [176, 6, "#bbb4a7"]].forEach(([r, wd, c]) => { x.beginPath(); x.ellipse(X(0), 190, r, r * 0.9, 0, 0, 7); x.strokeStyle = c; x.lineWidth = wd; x.stroke(); }); x.restore();
    [[192, 116, 54, 50], [128, 272, 36, 34]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(X(a), b, rx, ry, 0, 0, 7); x.fillStyle = "#4b4742"; x.fill(); }); };
  wing(-1); wing(1); if (only) return; const r = dice(77); for (let i = 0; i < 900; i++) { const a = r() * w, b = r() * h; if (!x.getImageData) break; x.globalCompositeOperation = "source-atop"; x.fillStyle = r() < 0.5 ? "rgba(255,250,238,.10)" : "rgba(40,36,32,.12)"; x.beginPath(); x.arc(a, b, 1 + r() * 3, 0, 7); x.fill(); } x.globalCompositeOperation = "source-over";
  line(x, [[w / 2 - 6, 128], [w / 2 - 46, 62], [w / 2 - 74, 50]], "#6a645d", 5); line(x, [[w / 2 + 6, 128], [w / 2 + 46, 62], [w / 2 + 74, 50]], "#6a645d", 5);
  x.beginPath(); x.ellipse(w / 2, 228, 21, 92, 0, 0, 7); x.fillStyle = "#77716a"; x.fill(); x.beginPath(); x.ellipse(w / 2, 150, 27, 32, 0, 0, 7); x.fillStyle = "#c4bdb0"; x.fill(); [180, 206, 232, 258, 284].forEach((y) => line(x, [[w / 2 - 16, y], [w / 2 + 16, y]], "rgba(60,54,48,.4)", 4));
};
const honey = (patched) => sheet(256, 200, (x, w, h) => {
  x.fillStyle = "rgba(240,182,84,.93)"; x.fillRect(0, 0, w, h); const r = dice(patched ? 5 : 21); for (let i = 0; i < 46; i++) { x.fillStyle = r() < 0.5 ? "rgba(255,232,170,.13)" : "rgba(150,92,24,.09)"; x.beginPath(); x.ellipse(r() * w, r() * h, 8 + r() * 34, 3 + r() * 9, r() * 3, 0, 7); x.fill(); }
  if (patched) { x.save(); x.translate(w * 0.52, h * 0.5); x.rotate(-0.10); x.fillStyle = "rgba(250,240,212,.97)"; x.fillRect(-78, -64, 156, 128); words(x, "HARROW CREEK", 0, -45, 17, "#3c2413"); line(x, [[-66, -33], [66, -33]], "#3c2413", 2); [["Carden", "7:10"], ["School", "7:25"], ["Everybody", "7:40"]].forEach(([a, b], i) => { x.textAlign = "left"; x.font = '600 21px "Crimson Pro", Georgia, serif'; x.fillStyle = i > 1 ? "#8d1d16" : "#3c2413"; x.textBaseline = "middle"; x.fillText(a, -66, -12 + i * 28); x.textAlign = "right"; x.fillText(b, 66, -12 + i * 28); }); x.restore(); }
  x.strokeStyle = "rgba(74,42,18,.95)"; x.lineWidth = 9; x.strokeRect(2, 2, w - 4, h - 4);
});

const DW = 300, DH = 620;
const screen = () => sheet(DW, DH, (x, w, h) => {
  const f = 34, mid = 372, g = x.createRadialGradient(w / 2, h * 0.60, 20, w / 2, h * 0.60, h * 0.55); g.addColorStop(0, "rgba(255,206,112,.56)"); g.addColorStop(0.5, "rgba(250,184,84,.34)"); g.addColorStop(1, "rgba(214,150,70,.14)"); x.fillStyle = g; x.fillRect(f, f, w - f * 2, h - f * 2);
  x.strokeStyle = "rgba(58,40,20,.34)"; x.lineWidth = 1.4; for (let i = f; i < w - f; i += 9) { x.beginPath(); x.moveTo(i, f); x.lineTo(i, h - f); x.stroke(); } for (let i = f; i < h - f; i += 9) { x.beginPath(); x.moveTo(f, i); x.lineTo(w - f, i); x.stroke(); }
  const c = "#efe9dc"; x.fillStyle = c; x.fillRect(0, 0, w, f); x.fillRect(0, h - f - 12, w, f + 12); x.fillRect(0, 0, f, h); x.fillRect(w - f, 0, f, h); x.fillRect(f, mid, w - f * 2, 40); const r = dice(41); x.globalCompositeOperation = "source-atop"; for (let i = 0; i < 340; i++) { x.fillStyle = r() < 0.5 ? "rgba(255,255,255,.35)" : "rgba(120,112,98,.16)"; x.fillRect(r() * w, r() * h, 2 + r() * 20, 1 + r() * 2.4); } x.globalCompositeOperation = "source-over";
  for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(w - 64 + (r() - 0.5) * 50, mid + 20 + (r() - 0.5) * 22, 6 + r() * 13, 4 + r() * 6, 0, 0, 7); x.fillStyle = "rgba(74,124,168,.34)"; x.fill(); } x.strokeStyle = "rgba(96,84,66,.6)"; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4); x.strokeRect(f, f, w - f * 2, mid - f); x.strokeRect(f, mid + 40, w - f * 2, h - mid - f - 52);
  x.fillStyle = "#54483a"; x.beginPath(); x.ellipse(w - 17, mid - 26, 7, 15, 0, 0, 7); x.fill();
});

/* ── tails: a row of small things on a string, each drawn in its own square ── */
const fish = (x, i) => { const c = ["#a9d2f7", "#d6ebfd", "#86b9e8"][i % 3]; x.beginPath(); x.moveTo(20, 64); x.quadraticCurveTo(58, 24, 92, 64); x.quadraticCurveTo(58, 104, 20, 64); x.fillStyle = c; x.fill(); path(x, [[86, 64], [116, 40], [116, 88]], c); x.fillStyle = "#1d3f66"; x.beginPath(); x.arc(40, 58, 4.5, 0, 7); x.fill(); line(x, [[56, 46], [56, 82]], "rgba(40,84,140,.35)", 3); };
const bow = (x, i) => { const c = i % 2 ? ["#fff3d6", "#e6d6ac"] : ["#4fd183", "#2aa862"]; path(x, [[64, 64], [12, 32], [12, 96]], c[0]); path(x, [[64, 64], [116, 32], [116, 96]], c[1]); x.beginPath(); x.arc(64, 64, 11, 0, 7); x.fillStyle = "#1a8a4d"; x.fill(); };
const stub = (x, i) => { const r = dice(31 + i * 7), c = i % 3 === 1 ? "#f0b8a8" : i % 3 ? "#f6e7c6" : "#ecd9ae", pts = [[14, 34], [88, 34]]; for (let k = 0; k <= 6; k++) pts.push([88 + r() * 15, 34 + k * 10]); pts.push([14, 94]); path(x, pts, c, "rgba(120,40,30,.55)", 3); words(x, ["ADMIT", "ROW B", "No. 40", "SEAT 7"][i % 4], 52, 65, 24, "#7c1420"); };
const tagOf = (says) => (x, i) => { path(x, [[8, 64], [26, 42], [120, 42], [120, 86], [26, 86]], "#ecd29c", "rgba(110,76,34,.7)", 3); x.beginPath(); x.arc(27, 64, 5, 0, 7); x.fillStyle = "#5c3d1a"; x.fill(); const s = says[i]; if (s) { let z = 30; do { x.font = `500 ${z}px "Crimson Pro", Georgia, serif`; z--; } while (x.measureText(s).width > 82 && z > 9); words(x, s, 77, 65, z, "#3b3633", 500); } };
const acorn = (x) => { x.beginPath(); x.ellipse(64, 76, 21, 27, 0, 0, 7); x.fillStyle = "#b98248"; x.fill(); x.beginPath(); x.ellipse(64, 56, 26, 14, 0, 0, 7); x.fillStyle = "#6d4421"; x.fill(); line(x, [[64, 42], [64, 20]], "#d8cdb8", 5); x.beginPath(); x.ellipse(56, 78, 5, 12, 0, 0, 7); x.fillStyle = "rgba(255,230,180,.4)"; x.fill(); };
const shoe = (x, i) => { const sole = (c) => { x.beginPath(); x.roundRect(20, 92, 90, 11, 5); x.fillStyle = c; x.fill(); }, lace = (c) => [[44, 60], [50, 70], [57, 79]].forEach(([a, b]) => line(x, [[a, b], [a + 17, b - 7]], c, 4));
  if (i === 0) { path(x, [[38, 14], [76, 14], [76, 62], [108, 74], [112, 96], [34, 96]], "#d9a520"); sole("#6b4a12"); line(x, [[38, 24], [76, 24]], "#f5d675", 6); }
  if (i === 1) { path(x, [[40, 22], [72, 22], [74, 54], [108, 70], [110, 88], [36, 88]], "#e9ecf2"); lace("#2c3a4c"); line(x, [[22, 106], [112, 106]], "#a8b6c8", 7); line(x, [[46, 88], [46, 104]], "#a8b6c8", 6); line(x, [[92, 88], [92, 104]], "#a8b6c8", 6); }
  if (i === 2) { x.beginPath(); x.moveTo(20, 92); x.bezierCurveTo(24, 64, 52, 62, 64, 72); x.bezierCurveTo(88, 56, 112, 68, 112, 92); x.closePath(); x.fillStyle = "#b5577a"; x.fill(); x.beginPath(); x.ellipse(88, 62, 15, 11, 0, 0, 7); x.fillStyle = "#f4dce4"; x.fill(); sole("#7a3450"); }
  if (i === 3) { path(x, [[38, 54], [62, 50], [74, 66], [102, 74], [106, 92], [34, 92]], "#4f8fd6"); lace("#ffffff"); x.beginPath(); x.roundRect(30, 90, 80, 12, 6); x.fillStyle = "#f4f4f4"; x.fill(); x.beginPath(); x.arc(38, 96, 6, 0, 7); x.fillStyle = "#ff5040"; x.fill(); }
  if (i === 4) { path(x, [[32, 44], [64, 44], [78, 64], [110, 74], [112, 92], [30, 92]], "#7b4a2a"); lace("#e0c79c"); sole("#3a2212"); } };
const atlas = (n, draw) => sheet(128 * n, 128, (x) => { for (let i = 0; i < n; i++) { x.save(); x.translate(i * 128, 0); x.beginPath(); x.rect(1, 1, 126, 126); x.clip(); draw(x, i); x.restore(); } });

export function makeKites({ dot, warmth, swell, mast, box, still, small }) {
  const all = new THREE.Group(), list = [], by = {}; let wind = 0, clock = 0, tune = 0;
  const kept = (() => { try { return JSON.parse(localStorage.getItem("lab.tags")) || []; } catch { return []; } })(), tags = Array.from({ length: 7 }, (_, i) => kept[i] || "");

  const add = (k) => { if (small) k.rest[1] -= 0.16 * (k.rest[1] - 2.2); k.p = V(...k.rest); k.v = V(); k.want = V(...k.rest); k.home = V(...k.rest); k.q = new THREE.Quaternion(); k.node = new THREE.Group(); k.node.add(k.body); k.lit = 1; k.seen = -99; k.freed = -99; k.hold = null; k.extra = 0; k.seed = list.length * 2.37 + 1; all.add(k.node); list.push(k); by[k.id] = k;
    const t = k.tail; if (t) { t.pts = Array.from({ length: t.n }, (_, i) => V(k.rest[0] + i * 0.05, k.rest[1] - i * t.gap, k.rest[2])); t.old = t.pts.map((p) => p.clone()); const N = t.items, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 12), 3)); const u = new Float32Array(N * 8), ix = []; for (let i = 0; i < N; i++) { const a = (i + 0.004) / N, b = (i + 0.996) / N; u.set([a, 0, b, 0, a, 1, b, 1], i * 8); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); } g.setAttribute("uv", new THREE.BufferAttribute(u, 2)); g.setIndex(ix);
      t.map = atlas(N, t.draw); t.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { m: { value: t.map }, uHeat: { value: V(...t.heat) } }, vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `uniform sampler2D m; uniform vec3 uHeat; varying vec2 q; void main(){ vec4 c=texture2D(m,q); if(c.a<.01) discard; gl_FragColor=vec4(pow(c.rgb,vec3(2.2))*uHeat,c.a); ${TONE} }` })); t.mesh.frustumCulled = false; t.mesh.renderOrder = 2; all.add(t.mesh); }
    return k; };

  // Pilot's (the window that makes the videos). A paper boat that thinks it's a kite.
  add({ id: "boat", who: "Pilot", line: "A paper boat that thinks it's a kite. It does not behave.", rest: [6.5, 5.5, 2.2], tie: mast, size: 0.9, glow: [0.34, 0.62, 1.0], body: paper(1.5, 1.17, boat(), [1.0, 1.02, 1.06], { at: [0.5, 0.42], wave: 0.035 }), base: [0.1, -0.42, 0], bridle: [0, -0.1, 0], tail: { n: 13, gap: 0.145, items: 5, every: 2, from: 3, w: 0.27, h: 0.27, along: true, draw: fish, heat: [0.72, 0.80, 0.95] } });
  // Derick's, at the top of the sky.
  add({ id: "derick", who: "Derick", line: "The highest one up there.", rest: [-1.75, 8.55, -3.4], tie: [-6.42, 5.42, -1.05], size: 0.98, glow: [0.20, 0.95, 0.46], body: paper(1.5, 1.875, diamond(), [1.02, 1.0, 0.94], { at: [0.5, 0.62], wave: 0.045 }), base: [0, -0.92, 0], bridle: [0, 0.15, 0], tail: { n: 17, gap: 0.15, items: 7, every: 2, from: 3, w: 0.25, h: 0.25, draw: bow, heat: [0.72, 0.76, 0.62] } });
  // Marquee's. A theatre sign that got loose.
  const sign = add({ id: "marquee", who: "Marquee", line: "A theatre sign that got loose. One bulb's been out for years and nobody's fixing it.", rest: [-4.75, 6.85, -0.6], tie: [-8.45, 1.74, 2.38], size: 1.15, glow: [1.0, 0.62, 0.26], body: new THREE.Group(), base: [0, -0.34, 0], bridle: [0, 0.1, 0], tail: { n: 17, gap: 0.135, items: 8, every: 2, from: 2, w: 0.27, h: 0.27, along: true, draw: stub, heat: [0.80, 0.66, 0.46] } });
  sign.map = marquee(); sign.face = paper(2.25, 0.68, sign.map, [1.06, 0.84, 0.56], { wave: 0.03 }); sign.body.add(sign.face);
  { const n = 15, m = 4, pos = [], W = 2.25, H = 0.68, e = 0.078; for (let i = 0; i <= n; i++) pos.push([mix(-W / 2 + e, W / 2 - e, i / n), H / 2 - e]); for (let i = 1; i < m; i++) pos.push([W / 2 - e, mix(H / 2 - e, -H / 2 + e, i / m)]); for (let i = n; i >= 0; i--) pos.push([mix(-W / 2 + e, W / 2 - e, i / n), -H / 2 + e]); for (let i = m - 1; i > 0; i--) pos.push([-W / 2 + e, mix(H / 2 - e, -H / 2 + e, i / m)]);
    const N = pos.length, dead = 11, g = new THREE.BufferGeometry(); sign.bulb = V(pos[dead][0], pos[dead][1], 0.05); g.setAttribute("position", new THREE.Float32BufferAttribute(pos.flatMap(([a, b]) => [a, b, 0.04]), 3)); g.setAttribute("i", new THREE.Float32BufferAttribute(pos.map((_, i) => (i === dead ? -1 : i)), 1));
    sign.bulbs = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 }, uM: { value: dot } }, vertexShader: "attribute float i; uniform float uT,uS; varying float v; void main(){ float k=mod(i-floor(uT*7.),3.); v=i<0.?.0:(k<.5?1.:k<1.5?.34:.16); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=max(2.,.30*uS/-p.z); }",
      fragmentShader: "uniform sampler2D uM; varying float v; void main(){ float r=length(gl_PointCoord*2.-1.),d=smoothstep(.27,.16,r); gl_FragColor=vec4(vec3(1.,.72,.34)*texture2D(uM,gl_PointCoord).a*v*.55+vec3(1.,.90,.66)*d*v,1.); }" })); sign.bulbs.frustumCulled = false; sign.bulbs.renderOrder = 2; sign.body.add(sign.bulbs);
    const off = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), new THREE.MeshBasicMaterial({ color: 0x241014 })); off.position.copy(sign.bulb); off.renderOrder = 2; off.material.transparent = true; sign.body.add(off); }
  // Lantern's. A small box kite with the stove lamp left on inside it.
  const lantern = add({ id: "lantern", who: "Lantern", line: "A box kite with a kitchen light in it. The tags are blank, and there's a pencil on the rail.", ask: "Write on a tag", rest: [9.7, 7.9, -7.5], tie: [4.95, 3.62, -1.5], size: 1.15, glow: [1.0, 0.66, 0.26], body: new THREE.Group(), base: [0, -0.86, 0], bridle: [0, 0.35, 0.3], tail: { n: 17, gap: 0.19, items: 7, every: 2, from: 3, w: 0.46, h: 0.46, along: true, draw: tagOf(tags), heat: [0.80, 0.66, 0.44] } });
  { const plain = honey(false), torn = honey(true), s = 0.78, hgt = 0.52, mats = [], make = (map, side) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { m: { value: map }, uLit: { value: 1 }, uUp: { value: 0 } }, vertexShader: "varying vec2 q; uniform float uUp; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `uniform sampler2D m; uniform float uLit,uUp; varying vec2 q; void main(){ vec4 c=texture2D(m,q); vec2 d=vec2(q.x-.5,(q.y-uUp)*.75); float g=.20+1.95*exp(-dot(d,d)*3.6); gl_FragColor=vec4(pow(c.rgb,vec3(2.2))*vec3(1.16,.92,.60)*g*uLit,c.a); ${TONE} }` }); mats.push(m); return m; };
    for (const side of [THREE.BackSide, THREE.FrontSide]) for (const up of [0, 1]) for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(s, hgt), m = new THREE.Mesh(g, make(up && i === 1 ? torn : plain, side)); m.material.uniforms.uUp.value = up ? -0.1 : 1.1; const a = i * Math.PI / 2 + Math.PI / 4; m.position.set(Math.sin(a) * s / 2, (up ? 1 : -1) * 0.52, Math.cos(a) * s / 2); m.rotation.y = a; m.renderOrder = side === THREE.FrontSide ? 2.2 : 2; m.frustumCulled = false; lantern.body.add(m); }
    const wood = new THREE.MeshBasicMaterial({ color: 0x2a170a, transparent: true }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.66, 0.035), wood); st.position.set(Math.sin(a) * s * 0.707, 0, Math.cos(a) * s * 0.707); st.renderOrder = 2.1; lantern.body.add(st); } lantern.mats = mats; }
  // Lamplighter's. A moth, as wide as the shed door, and you're all lit up.
  const eyes = sheet(660, 384, (x, w, h) => mothDraw(x, w, h, true)), moth = add({ id: "moth", who: "Lamplighter", line: "A moth. It tries so hard. Catch an acorn on its tail and see what the shed does.", rest: [5.6, 6.4, 2.6], tie: [4.14, 1.0, 4.44], size: 1.0, glow: [0, 0, 0], body: paper(1.62, 0.943, sheet(660, 384, (x, w, h) => mothDraw(x, w, h, false)), [0.62, 0.58, 0.54], { wave: 0, eyes }), base: [0, -0.3, 0], bridle: [0, 0.02, 0], tail: { n: 13, gap: 0.14, items: 4, every: 3, from: 3, w: 0.27, h: 0.27, hang: 0.11, draw: acorn, heat: [0.44, 0.40, 0.36] } });
  // Porchlight's. The screen door, which came off its hinges in a gust and never found out it wasn't a kite.
  const porch = add({ id: "porch", who: "Porchlight", line: "The screen door. It came off in a gust and never found out it wasn't a kite.", rest: [2.45, 6.25, 0.6], tie: [-0.42, 1.28, 2.18], size: 1.05, glow: [1.0, 0.72, 0.28], body: new THREE.Group(), base: [0, -1.02, 0], bridle: [0, 0.2, 0], tail: { n: 15, gap: 0.16, items: 5, every: 2, from: 4, w: 0.34, h: 0.34, hang: 0.13, draw: shoe, heat: [0.74, 0.66, 0.54] } });
  { const w = 0.99, h = 2.05, wood = new THREE.MeshBasicMaterial({ color: 0x8d8777, transparent: true }); porch.face = paper(w, h, screen(), [1.0, 0.86, 0.62], { at: [0.5, 0.42], wave: 0.0 }); porch.face.position.x = w / 2; porch.leaf = new THREE.Group(); porch.leaf.position.x = -w / 2; porch.leaf.add(porch.face); porch.body.add(porch.leaf); porch.swing = 0; porch.spin = 0; porch.wide = w;
    for (const [x, y, a, b] of [[-w / 2 - 0.035, 0, 0.06, h + 0.13], [w / 2 + 0.035, 0, 0.06, h + 0.13], [0, h / 2 + 0.035, w + 0.13, 0.06], [0, -h / 2 - 0.03, w + 0.13, 0.05]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, 0.05), wood); m.position.set(x, y, -0.03); m.renderOrder = 1.9; porch.body.add(m); }
    porch.hook = new THREE.Group(); porch.hook.position.set(w / 2 + 0.035, 0.22, 0.02); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.20, 0.02), new THREE.MeshBasicMaterial({ color: 0xa9a294, transparent: true })); bar.position.y = -0.10; bar.renderOrder = 2.3; porch.hook.add(bar); porch.body.add(porch.hook); }
  const BULB = V(4.33, 1.57, 4.62);

  /* ── string ── */
  const SEG = 20, runs = []; for (const k of list) { runs.push({ k, n: SEG + 1, w: 0.62 }); if (k.tail) runs.push({ k, n: k.tail.n, w: 0.62, tail: true }); }
  const NV = runs.reduce((a, r) => a + r.n * 2, 0), sp = new Float32Array(NV * 3), sd = new Float32Array(NV * 3), ss = new Float32Array(NV * 2), si = []; { let b = 0; for (const r of runs) { r.at = b; for (let i = 0; i < r.n; i++) { ss.set([-r.w, r.tail ? 0.8 : 1, r.w, r.tail ? 0.8 : 1], (b + i * 2) * 2); if (i < r.n - 1) { const q = b + i * 2; si.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } b += r.n * 2; } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3)); sg.setAttribute("d", new THREE.BufferAttribute(sd, 3)); sg.setAttribute("s", new THREE.BufferAttribute(ss, 2)); sg.setIndex(si);
  const string = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uV: { value: new THREE.Vector2(1, 1) } }, vertexShader: "attribute vec3 d; attribute vec2 s; uniform vec2 uV; varying float v,e; void main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.),b=projectionMatrix*modelViewMatrix*vec4(position+d*.05,1.); vec2 t=(b.xy/b.w-a.xy/a.w)*uV; t=length(t)>1e-6?normalize(t):vec2(0.,1.); e=sign(s.x); v=s.y; float w=abs(s.x)*max(1.,uV.y/900.)+.6; a.xy+=vec2(-t.y,t.x)*e*w/uV*2.*a.w; gl_Position=a; }", fragmentShader: `varying float v,e; void main(){ gl_FragColor=vec4(vec3(.26,.30,.42),.50*v*(1.-e*e*.8)); ${TONE} }` })); string.frustumCulled = false; string.renderOrder = 1.5; all.add(string);

  /* ── the light each one throws in the air round it ── */
  const gp = new Float32Array(list.length * 3 + 3), gc = new Float32Array(list.length * 4 + 4), gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(gp, 3)); gg.setAttribute("c", new THREE.BufferAttribute(gc, 4));
  const halo = new THREE.Points(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: 1 }, uM: { value: dot } }, vertexShader: "attribute vec4 c; uniform float uS; varying vec3 v; void main(){ v=c.rgb; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(900.,c.a*uS/-p.z); }", fragmentShader: "uniform sampler2D uM; varying vec3 v; void main(){ float a=texture2D(uM,gl_PointCoord).a,r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(v*(a*.34+.13*pow(max(0.,1.-r),2.4)),1.); }" })); halo.frustumCulled = false; halo.renderOrder = 1; halo.layers.set(1); all.add(halo);

  /* ── how each one behaves ── */
  const a = V(), b = V(), c = V(), up = V(), out = V(), side = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), eye = V(0, 3, 20), LOOK = V(0.3, 0.3, 0.3);
  const drift = (k, t, n) => { const s = k.seed; return n === 0 ? 0.62 * Math.sin(t * 0.31 + s) + 0.38 * Math.sin(t * 0.73 + s * 2.1) : n === 1 ? 0.60 * Math.sin(t * 0.43 + s * 1.7) + 0.40 * Math.sin(t * 0.91 + s) : Math.sin(t * 0.27 + s * 3.1); };
  const MOODS = {
    boat(k, t) { // round and round, and every so often it tries to land
      const u = (t + 14) % 46; k.want.copy(k.home); k.want.x += 1.5 * Math.sin(t * 0.62) + 0.7 * drift(k, t, 0); k.want.y += 1.15 * Math.sin(t * 0.93 + 1) + 0.3 * drift(k, t, 1); k.want.z += 0.8 * Math.cos(t * 0.5); k.pull = 1.5; k.afloat = 0;
      const x = 6.7, z = 7.3, sea = swell(x, z, t); if (u > 30 && u < 42.5) { const d = sm(30, 34.6, u); c.set(x + 0.35 * Math.sin(t * 0.7), mix(k.want.y, 0.53 + sea * 1.5, d), z); k.want.lerp(c, d); k.pull = mix(1.5, 5, d); k.afloat = sm(33.8, 35, u); } const D = by.porch; if (u > 6 && u < 15 && D && !D.hold && t - D.freed > 20) { const g = sm(6, 8.6, u) * (1 - sm(13.4, 15, u)), z2 = u < 9.4 ? D.p.z - 2.3 : mix(D.p.z - 2.3, D.p.z + 3.0, sm(9.4, 12.2, u)); c.set(D.p.x + (u > 12.2 ? 0.5 * Math.sin((u - 12.2) * 5) : 0.02), D.p.y - 0.35 + (u > 12.2 ? 0.5 * (1 - Math.cos((u - 12.2) * 5)) : 0), z2); k.want.lerp(c, g); k.pull = mix(1.5, 9, g); } if (u >= 42.5 && u < 43.6) { k.want.y += 1.6; k.want.x -= 0.8; k.pull = 4.5; } },
    derick(k, t) { k.want.copy(k.home); k.want.x += 0.42 * drift(k, t, 0); k.want.y += 0.20 * drift(k, t, 1); k.pull = 1.4; },
    marquee(k, t) { k.want.copy(k.home); k.want.x += 0.55 * drift(k, t, 0); k.want.y += 0.26 * drift(k, t, 1); k.pull = 1.3; },
    lantern(k, t) { const gone = t - k.freed; k.pull = 0.8; if (k.freed > 0 && gone < 19) { k.want.set(3.95 + 0.05 * Math.sin(t), 2.98 + 0.05 * Math.sin(t * 1.3), -0.85); k.pull = 0.55; return; } k.want.copy(k.home); k.want.x += 1.5 * drift(k, t * 0.5, 0); k.want.y += 0.5 * drift(k, t * 0.6, 1); k.want.z -= 2.2 * (0.5 + 0.5 * Math.sin(t * 0.11)); },
    porch(k, t) { const gone = t - k.freed, in_ = k.freed > 0 && gone < 20; k.ajar = in_ ? sm(3, 6, gone) : 0; k.pull = in_ ? 1.6 : 1.3; if (in_) { k.want.set(-1.80, 1.40, 1.86); return; } k.want.copy(k.home); k.want.x += 0.35 * drift(k, t, 0); k.want.y += 0.28 * drift(k, t, 1); },
    moth(k, t, dt) {
      const B = by.boat, gone = t - k.freed, u = (t + 20) % 84; k.pull = 5; k.settled = 0; k.flat = 0; k.fast = 1;
      if (k.freed > 0 && gone < 24) { const n = Math.abs(Math.sin(t * 2.3)) * (0.6 + 0.4 * Math.sin(t * 0.9)); k.want.set(BULB.x + 0.16 * Math.sin(t * 1.9), BULB.y + 0.02 + 0.10 * Math.sin(t * 2.7), BULB.z + 0.10 + 0.30 * n); return; }
      if (u > 46 && u < 62) { a.copy(sign.bulb); a.y -= 0.02; a.z += 0.16; sign.node.localToWorld(a); k.want.copy(a); k.pull = 9; if (k.p.distanceTo(a) < 0.45 && u > 48) { k.settled = sm(48, 49.6, u) * (1 - sm(60.6, 61.8, u)); k.pull = 40; } return; }
      if (u > 22 && u < 31) { k.want.copy(lantern.p); if (k.p.distanceTo(lantern.p) < 0.95) { k.v.sub(c.subVectors(lantern.p, k.p).normalize().multiplyScalar(4.4)); lantern.v.add(c.multiplyScalar(0.10)); k.sorry = t; } if (t - (k.sorry ?? -9) < 1.5) { k.want.copy(k.p); k.want.x -= 0.7; k.want.y -= 0.5; } return; }
      if (u > 64 && u < 81 && !porch.hold && t - porch.freed > 20) { a.set(porch.wide / 2 + 0.03 + 0.03 * Math.sin(t * 3), 0.42 + 0.10 * Math.sin(t * 0.8), 0.10); porch.leaf.localToWorld(a); k.want.copy(a); k.pull = 10; if (k.p.distanceTo(a) < 0.5) { k.flat = 1 - sm(79.5, 80.8, u); k.pull = 42; } return; }
      const w = t * 1.55; k.want.set(B.p.x + 1.35 * Math.cos(w), B.p.y + 0.55 + 0.45 * Math.sin(w * 1.7), B.p.z + 1.0 * Math.sin(w) + 0.25); k.want.y = Math.max(k.want.y, 0.9); k.want.x += 0.16 * Math.sin(t * 7.1); k.want.y += 0.16 * Math.sin(t * 8.3); },
  };
  let dark = false, text = 0, was = 0; const LINES = ["TONIGHT: WIND", "ONE NIGHT ONLY", "HELD OVER"];
  const say = (s) => { if (SIGN.says !== s) { SIGN.says = s; sign.map.again(); } };
  const tie = (k, o) => (typeof k.tie === "function" ? k.tie(o) : o.set(...k.tie));

  function move(k, t, dt) {
    MOODS[k.id]?.(k, t, dt); k.want.x += 0.35 * wind; let pull = k.pull ?? 1.4, drag = 2 * Math.sqrt(pull) * 0.62; if (k.hold) { k.want.copy(k.hold); pull = 46; drag = 10; k.seen = t; }
    a.subVectors(k.want, k.p).multiplyScalar(pull).addScaledVector(k.v, -drag); k.v.addScaledVector(a, dt); if (k.v.lengthSq() > 400) k.v.setLength(20); k.p.addScaledVector(k.v, dt); if (k.p.y < 0.34 && !k.afloat) { k.p.y = 0.34; k.v.y = Math.abs(k.v.y) * 0.5; }
    // Nose away from whoever's holding the string, face to the light.
    tie(k, b); up.subVectors(k.p, b).normalize().multiplyScalar(k.id === "derick" ? 0.9 : 0.35); up.y += 0.75; up.addScaledVector(k.v, k.id === "derick" ? 0.10 : 0.05); up.z *= 0.35; let roll = 0;
    if (k.id === "boat") { up.set(0.10 * Math.sin(t * 1.7) + clamp(k.v.x * 0.10, -0.6, 0.6), 1, 0); if (k.afloat) up.set((swell(7.1, 7.3, t) - swell(6.3, 7.3, t)) * -3.2 * k.afloat, 1, 0); }
    if (k.id === "marquee") { const look = sm(9, 15, t - k.seen), B = by.boat.p; up.set(clamp(k.v.x * 0.06, -0.3, 0.3) + 0.03 * Math.sin(t * 1.3), 1, 0); roll = -look * 0.20 * Math.sign(B.x - k.p.x) * (0.75 + 0.25 * Math.sin(t * 0.8)); }
    if (k.id === "porch") { up.set(clamp(k.v.x * 0.07, -0.4, 0.4) + (k.ajar ? 0 : 0.05 * Math.sin(t * 0.9)), 1, 0); }
    if (k.id === "moth") { up.set(clamp(k.v.x * 0.05, -0.5, 0.5), 1, 0); if (k.settled) up.lerp(c.set(0, 1, 0).applyQuaternion(sign.node.quaternion), k.settled); }
    up.normalize(); out.subVectors(eye, k.p).normalize(); out.y -= 0.16; if (k.id === "porch" && k.ajar) out.lerp(c.set(0.06, 0, 1), k.ajar); if (k.id === "derick") out.x += 0.22 * Math.sin(t * 0.5); side.crossVectors(up, out).normalize(); out.crossVectors(side, up).normalize(); M.makeBasis(side, up, out); Q.setFromRotationMatrix(M); if (roll) Q.multiply(new THREE.Quaternion().setFromAxisAngle(c.set(0, 0, 1), roll)); k.q.slerp(Q, near(k.hold ? 12 : 5, dt)); k.node.position.copy(k.p); k.node.quaternion.copy(k.q); k.scale = k.size * mix(small ? 1.12 : 1, 0.58, k.ajar || 0) * (k.id === "moth" ? 1 - 0.46 * (k.settled || 0) - 0.14 * (k.flat || 0) : 1) * (k.id === "boat" && k.p.distanceTo(by.porch?.p || eye) < 1.7 ? 0.9 : 1); k.node.scale.setScalar(k.node.scale.x + (k.scale - k.node.scale.x) * near(6, dt)); k.node.updateMatrixWorld();
  }
  function trail(k, t, dt) {
    const T = k.tail, n = T.n, P = T.pts, O = T.old, g = T.gap * k.size * (small ? 1.12 : 1); a.set(...k.base); k.node.localToWorld(a); const on = k.afloat || 0;
    for (let i = 1; i < n; i++) { const p = P[i], o = O[i]; c.subVectors(p, o).multiplyScalar(0.955); o.copy(p); p.add(c); const f = dt * dt; p.y -= 2.6 * f; p.x += (1.15 + 0.9 * wind + 0.9 * Math.sin(t * 2.1 + i * 0.55 + k.seed)) * f; p.z += (-0.25 + 0.5 * Math.cos(t * 1.7 + i * 0.6 + k.seed)) * f; if (on && p.y < 0.28) p.y = 0.28; }
    P[0].copy(a); for (let r = 0; r < 3; r++) for (let i = 1; i < n; i++) { c.subVectors(P[i], P[i - 1]); const L = c.length() || 1e-4, x = (L - g) / L; if (i === 1) P[i].addScaledVector(c, -x); else { P[i].addScaledVector(c, -x * 0.62); P[i - 1].addScaledVector(c, x * 0.38); } } P[0].copy(a);
    const A = T.mesh.geometry.attributes.position, s = k.size * (small ? 1.12 : 1); for (let i = 0; i < T.items; i++) { const j = Math.min(n - 1, T.from + i * T.every), p = P[j], q = P[j - 1]; c.subVectors(p, q).normalize(); out.subVectors(eye, p).normalize(); if (T.hang) c.lerp(b.set(0, -1, 0), 0.75).normalize(); side.crossVectors(c, out).normalize(); const w = T.w * s / 2, h = T.h * s / 2, along = T.along; b.copy(p).addScaledVector(c, (T.hang || 0) * s);
      // `along` lays the thing down the string, left end first. Otherwise it hangs across it.
      const ux = along ? c : side, uy = along ? side : c, sy = along ? (side.y > 0 ? 1 : -1) : -1; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], e) => A.setXYZ(i * 4 + e, b.x + ux.x * x * w + uy.x * y * h * sy, b.y + ux.y * x * w + uy.y * y * h * sy, b.z + ux.z * x * w + uy.z * y * h * sy + 0.01)); if (k.id === "moth") (k.acorns ||= [])[i] = (k.acorns[i] || V()).copy(b); } A.needsUpdate = true;
  }
  function lines(t) {
    for (const r of runs) { const k = r.k; let pt; if (r.tail) pt = (i, o) => o.copy(k.tail.pts[i]); else { tie(k, a); b.set(...k.bridle); k.node.localToWorld(b); const L = a.distanceTo(b), m = c.addVectors(a, b).multiplyScalar(0.5); m.y -= L * (k.id === "lantern" && t - k.freed < 19 ? 0.20 : 0.125); m.x += 0.05 * L * wind + 0.03 * L * Math.sin(t * 0.9 + k.seed); const A = a.clone(), Bq = b.clone(), C = m.clone(); pt = (i, o) => { const u = i / SEG, w = 1 - u; return o.set(A.x * w * w + 2 * C.x * u * w + Bq.x * u * u, A.y * w * w + 2 * C.y * u * w + Bq.y * u * u, A.z * w * w + 2 * C.z * u * w + Bq.z * u * u); }; }
      for (let i = 0; i < r.n; i++) { pt(i, up); pt(Math.min(r.n - 1, i + 1), out); if (i === r.n - 1) { pt(i - 1, side); out.copy(up).multiplyScalar(2).sub(side); } out.sub(up).normalize(); for (const e of [0, 1]) { const q = (r.at + i * 2 + e) * 3; sp[q] = up.x; sp[q + 1] = up.y; sp[q + 2] = up.z; sd[q] = out.x; sd[q + 1] = out.y; sd[q + 2] = out.z; } } }
    sg.attributes.position.needsUpdate = sg.attributes.d.needsUpdate = true;
  }
  function hinge(t, dt) {
    let want = porch.ajar ? 0.11 : 0; for (const k of list) if (k !== porch && k !== moth && k.p.distanceTo(porch.p) < 1.9) want = 1.9; if (porch.hold) want = Math.max(want, 0.25 + 0.2 * Math.sin(t * 5));
    porch.spin += ((want - porch.swing) * (want > 1 ? 42 : 30) - porch.spin * (want > 1 ? 8 : 3.2)) * dt; porch.swing += porch.spin * dt; if (porch.swing < 0) { const hard = -porch.spin; porch.swing = 0; porch.spin = hard > 0.9 ? hard * 0.22 : 0; if (hard > 2.2) { porch.bang = t; lantern.v.y += 0.35; porch.v.z -= 0.5; } } porch.leaf.rotation.y = -porch.swing;
    const jig = Math.exp(-(t - (porch.bang ?? -9)) * 2.4); porch.hook.rotation.z = 0.10 * Math.sin(t * 2.2) + 0.05 * Math.sin(t * 23) * (0.4 + Math.abs(wind)) + jig * 0.8 * Math.sin(t * 31);
  }
  const HEAT = (k) => k.glow;
  function light(t, dt) {
    // Everything that glows, and the moth, who only borrows.
    let bx = 0, by_ = 0, bz = 0, sum = 0.25; for (const k of list) { if (k === moth) continue; const d = Math.max(0.3, k.p.distanceTo(moth.p)), w = 1 / (d * d * d); bx += k.glow[0] * w; by_ += k.glow[1] * w; bz += k.glow[2] * w; sum += w; } const lamp = dark ? 0 : 1 / Math.max(0.05, moth.p.distanceTo(BULB) ** 3); bx += lamp; by_ += 0.66 * lamp; bz += 0.3 * lamp; sum += lamp; LOOK.lerp(c.set(0.05 + bx / sum, 0.05 + by_ / sum, 0.055 + bz / sum), near(3, dt));
    const mu = moth.body.material.uniforms, set = moth.settled || 0, flap = t * (moth.hold ? 26 : 17); mu.uLook.value.copy(LOOK).multiplyScalar(1 + set * 0.5); mu.uHeat.value.copy(LOOK).multiplyScalar(0.34).addScalar(0.22); moth.fold = mix(mix(0.42 + 0.50 * Math.sin(flap), 1.12 + 0.06 * Math.sin(t * 2), set), 0.07 + 0.05 * Math.max(0, Math.sin(t * 9) * Math.sin(t * 0.7)), moth.flat || 0); mu.uFold.value = Math.max(0.02, moth.fold);
    const knot = 1 + 0.9 * sm(2.2, 0.8, lantern.p.distanceTo(by.boat.p)); lantern.lit += (knot * (1 + 0.05 * Math.sin(t * 2.3)) - lantern.lit) * near(3, dt); for (const m of lantern.mats) m.uniforms.uLit.value = lantern.lit; lantern.body.rotation.y = 0.45 * Math.sin(t * 0.23) + 0.35 + lantern.v.x * 0.12;
    list.forEach((k, i) => { const want = k.hold ? 1.35 : k.near ? 1.18 : 1; k.extra += (want - k.extra) * near(7, dt); const m = k.face ? k.face.material : k.body.material; if (m) { m.uniforms.uT.value = t + k.seed; m.uniforms.uLit.value = k.extra; } gp.set([k.p.x, k.p.y, k.p.z - 0.1], i * 3); const w = k === moth ? [LOOK.x * 0.35 + set * 1.5, LOOK.y * 0.35 + set * 1.0, LOOK.z * 0.35 + set * 0.42] : HEAT(k), e = k.extra * (k === lantern ? lantern.lit : 1); gc.set([w[0] * e, w[1] * e, w[2] * e, 5.4 * k.size], i * 4); }); { const P = porch.tail.pts, O = porch.tail.old, j = porch.tail.from + 3 * porch.tail.every, sp_ = P[j].distanceTo(O[j]) / 0.018; if (sp_ > 1.9 && t - (porch.step ?? -9) > 0.8) porch.step = t; const g = t - (porch.step ?? -9), on = g < 0.9 && Math.sin(g * 32) > 0 ? 1 : 0; gp.set([P[j].x - 0.08, P[j].y - 0.2, P[j].z + 0.05], list.length * 3); gc.set([1.6 * on, 0.25 * on, 0.16 * on, 0.9], list.length * 4); }
    gg.attributes.position.needsUpdate = gg.attributes.c.needsUpdate = true;
    sign.bulbs.material.uniforms.uT.value = still ? 0 : t;
    if (warmth.shed) warmth.shed.dark = dark;
  }
  function step(t, dt, from, s, w, h) {
    if (from) eye.copy(from); clock = t; wind = Math.sin(t * 0.21) * 0.7 + Math.sin(t * 0.083 + 2) * 0.5; if (Math.sign(wind) !== was) { was = Math.sign(wind); text = (text + 1) % LINES.length; } say(sign.freed > 0 && t - sign.freed < 9 ? "BACK IN FIVE MINUTES" : LINES[text]);
    const n = Math.max(1, Math.ceil(dt / 0.018)); for (let i = 0; i < n; i++) { const d = dt / n, u = t - dt + d * (i + 1); for (const k of list) { move(k, u, d); if (k.tail) trail(k, u, d); } } hinge(t, Math.min(dt, 0.03)); lines(t); light(t, dt);
    if (s) { halo.material.uniforms.uS.value = s; sign.bulbs.material.uniforms.uS.value = s; string.material.uniforms.uV.value.set(w, h); }
  }
  for (let i = 0; i < 260; i++) step(i * 0.033 - 8.6, 0.033); for (const k of list) { k.freed = -99; k.seen = -99; }

  /* ── hands ── */
  const pv = V(), ray = new THREE.Raycaster(), flat = new THREE.Plane(), nd = new THREE.Vector2(); let held = null, moved = 0, depth = 0, name = null, hide = 0;
  const tag = document.createElement("div"); tag.id = "kite"; tag.setAttribute("role", "status"); tag.innerHTML = "<b></b><span></span>"; box.append(tag);
  const at = (v, cam, sz) => { pv.copy(v).project(cam); return pv.z > 1 ? [-999, -999] : [(pv.x * 0.5 + 0.5) * sz.w, (-pv.y * 0.5 + 0.5) * sz.h]; };
  // Lantern left a pencil on the rail. What you write goes up with the kite, and stays in your own browser.
  const pencil = document.createElement("form"); pencil.id = "pencil"; pencil.hidden = true; pencil.innerHTML = '<input aria-label="Write something on one of the tags" placeholder="Write something on a tag" maxlength="24" autocomplete="off" enterkeyhint="done"><button>Tie it on</button>'; box.append(pencil); let away = 0;
  const shut = (ms) => { clearTimeout(away); away = setTimeout(() => { if (document.activeElement === pencil.firstChild) return shut(4000); pencil.hidden = true; }, ms); }, ask = () => { pencil.hidden = false; shut(14000); };
  pencil.addEventListener("submit", (e) => { e.preventDefault(); const v = pencil.firstChild.value.trim(); pencil.firstChild.value = ""; pencil.firstChild.blur(); pencil.hidden = true; if (v) kites.write(v); });
  const kites = {
    node: all, step, get held() { return held; }, by, list,
    // What's under a finger: an acorn first, then a kite.
    under(x, y, cam, sz, coarse) { if (moth.acorns) for (const [i, v] of moth.acorns.entries()) { const [px, py] = at(v, cam, sz); if (Math.hypot(px - x, py - y) < (coarse ? 20 : 12)) return { acorn: i }; } let best = null, d0 = 1e9; for (const k of list) { const [px, py] = at(k.p, cam, sz), px1 = sz.h / (2 * Math.tan(cam.fov * Math.PI / 360)) / Math.max(1, cam.position.distanceTo(k.p)), r = Math.max(coarse ? 34 : 24, k.size * 0.72 * px1), d = Math.hypot((px - x) * (k === sign ? 0.62 : 1), py - y); if (d < r && d < d0) { d0 = d; best = k; } } return best; },
    take(k, x, y, cam, sz) { held = k; moved = 0; depth = k.p.z; k.hold = V().copy(k.p); k.freed = -99; kites.drag(x, y, cam, sz); kites.point(k); },
    drag(x, y, cam, sz) { if (!held) return; kites.finger = [x, y];  nd.set(x / sz.w * 2 - 1, -(y / sz.h) * 2 + 1); ray.setFromCamera(nd, cam); flat.set(c.set(0, 0, 1), -depth); if (ray.ray.intersectPlane(flat, a)) { held.hold.copy(a); held.hold.y = Math.max(0.5, held.hold.y); } moved++; },
    let() { if (!held) return; const k = held; held = null; k.hold = null; k.freed = clock; if (moved < 4) k.v.add(c.set(3.5, 6.5, 0)); hide = clock + 4; if (k.ask) ask(); },
    point(k) { name = k || null; for (const o of list) o.near = o === k; if (k) { hide = clock + 1e6; tag.firstChild.textContent = k.who; const says = k.ask && tags.filter(Boolean); tag.lastChild.textContent = says?.length ? `A box kite with a kitchen light in it. ${says.length > 1 ? "The tags say" : "One of the tags says"} ${says.slice(0, 3).map((s) => `“${s}”`).join(", ")}.` : k.line; } else hide = Math.min(hide, clock + 0.25); },
    // It comes round in front of everything while you've got it.
    near(dt, cam, sz) { if (!held || !kites.finger) return; depth += (6.4 - depth) * near(5, dt); kites.drag(...kites.finger, cam, sz); moved--; },
    label(cam, sz) { const k = held || name || kites.last; if (k) kites.last = k; const on = k && clock < hide; tag.classList.toggle("on", !!on); box.classList.toggle("flying", !!on); if (!k || !on && !tag.style.transform) return; const [x, y] = at(k.p, cam, sz), px1 = sz.h / (2 * Math.tan(cam.fov * Math.PI / 360)) / Math.max(1, cam.position.distanceTo(k.p)); const W = Math.min(150, sz.w * 0.42); tag.style.transform = `translate(${clamp(x, W, sz.w - W).toFixed(1)}px,${Math.min(sz.h - 120, y + px1 * k.size * 0.95 + 6).toFixed(1)}px) translate(-50%,0)`; },
    // Pull an acorn and the light over the shed door goes off. Pull another and it's back.
    click() { dark = !dark; try { const A = (kites.sound ||= new (window.AudioContext || window.webkitAudioContext)()), n = A.createBuffer(1, 900, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < 900; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 55) * 0.5 + Math.sin(i * (dark ? 0.16 : 0.22)) * Math.exp(-i / 120) * 0.35; const s = A.createBufferSource(), g = A.createGain(); g.gain.value = 0.22; s.buffer = n; s.connect(g).connect(A.destination); s.start(); } catch {} moth.v.y -= 2.2; return dark; },
    write(s) { tags.unshift(String(s).slice(0, 24)); tags.length = 7; try { localStorage.setItem("lab.tags", JSON.stringify(tags)); } catch {} lantern.tail.map.again(); lantern.freed = -99; lantern.v.y += 3; },
  };
  return kites;
}

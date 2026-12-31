// The raft, live. The raft itself was built in Blood (raft/src/blood/) and carried over; the water, sky and lights are drawn here.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Bank, Meaning, door } from "../recall.mjs";

const $ = (s) => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 860px)");
const coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/* ── the sea ─────────────────────────────────────────────── */
const W = (Math.PI * 2) / 12;
const WAVES = [[0.62, 0.35, 3 * W, 0, 0.052], [-0.48, 1.05, 4 * W, 1.3, 0.034], [1.9, 1.15, 6 * W, 0.4, 0.018], [-2.6, 2.2, 8 * W, 2.1, 0.011]];
const swell = (x, z, t) => WAVES.reduce((h, w) => h + w[4] * Math.sin(w[0] * x + w[1] * z - w[2] * t + w[3]), 0);

const LAMP = new THREE.Vector3(0, 1.47, 0.875);           // where the flame is, on the raft
const MAX = 5;                                            // lights that can be up at once

let renderer, scene, camera, raft, water, stars, lampLight, lampGlow, flame, ready = false;
// How hard to work. It starts where the machine probably is and eases off until it moves smoothly.
const TIERS = [{ r: 1.75, mirror: 1024, every: 1 }, { r: 1.25, mirror: 768, every: 1 }, { r: 1, mirror: 512, every: 2 }, { r: 0.8, mirror: 384, every: 2 }, { r: 0.62, mirror: 256, every: 3 }];
let tier = coarse ? 1 : 0, pace = TIERS[tier];
const lights = [];                                        // { mesh, glow, at, up, want, bright }
const view = { az: 0.452, el: 0.150, r: 5.2, taz: 0.452, tel: 0.150, tr: 5.2, idle: 0 };
let talk = 0, burn = 1, clock = 0, last = 0;

function noiseMap(size = 256) {
  // A tile of small ripples, as slopes. Sines with whole-number waves, so it repeats without a seam.
  const d = new Uint8Array(size * size * 4), k = [];
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(Math.pow(r(), 1.7) * 22), a = r() * 6.283; k.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.283, 1 / Math.pow(f, 0.72)]); }
  const T = 6.28318 / size; let i = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let gx = 0, gy = 0;
    for (const [a, b, p, m] of k) { const c = Math.cos((a * x + b * y) * T + p) * m; gx += a * c; gy += b * c; }
    d[i++] = clamp(128 + gx * 3.1, 0, 255); d[i++] = clamp(128 + gy * 3.1, 0, 255); d[i++] = 128; d[i++] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const SKY = `vec3 sky(vec3 d){ float h=clamp(d.y,0.,1.); vec3 c=mix(vec3(.0105,.0200,.0440),vec3(.0016,.0048,.0165),pow(h,.55)); return c+vec3(.006,.008,.011)*exp(-h*9.); }`;

function makeWater() {
  const n = coarse ? 130 : 190, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setXY(i, u * 4.6 + 40 * u ** 5, v * 4.6 + 40 * v ** 5); }
  g.computeBoundingSphere();
  const size = pace.mirror;
  const w = new Reflector(g, {
    textureWidth: size, textureHeight: size, clipBias: 0.02, multisample: 0,
    shader: {
      name: "sea",
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT: { value: 0 }, uN: { value: noiseMap() },
        uLamp: { value: new THREE.Vector3() }, uBurn: { value: 1 }, uEye: { value: new THREE.Vector3() },
        uL: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, -9, 0, 0)) }, uGuide: { value: new THREE.Vector3(-0.13, 0.21, -1).normalize() },
      },
      vertexShader: `uniform mat4 textureMatrix; uniform float uT; varying vec4 vUv; varying vec3 vP; varying vec2 vG;
        #include <common>
        void main(){ vec3 q=position; float x=q.x, z=-q.y; float h=0.; vec2 g=vec2(0.);
          ${WAVES.map((w) => `{float a=${w[0].toFixed(3)}*x+${w[1].toFixed(3)}*z-${w[2].toFixed(5)}*uT+${w[3].toFixed(2)}; h+=${w[4].toFixed(4)}*sin(a); g+=${w[4].toFixed(4)}*cos(a)*vec2(${w[0].toFixed(3)},${w[1].toFixed(3)});}`).join("")}
          q.z+=h; vUv=textureMatrix*vec4(position,1.); vP=(modelMatrix*vec4(q,1.)).xyz; vG=g; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D uN; uniform float uT,uBurn; uniform vec3 uLamp,uEye,uGuide; uniform vec4 uL[${MAX}]; varying vec4 vUv; varying vec3 vP; varying vec2 vG;
        ${SKY}
        vec3 warm=vec3(1.,.45,.117);
        void main(){
          vec3 V=uEye-vP; float dist=length(V); V/=dist; vec2 q=vP.xz;
          vec2 s=(texture2D(uN,q*.13+uT*vec2(.0055,.0032)).xy+texture2D(uN,q.yx*.29+uT*vec2(-.0094,.0066)).xy+texture2D(uN,q*.71+uT*vec2(.017,-.0125)).xy)-1.5;
          float fade=1./(1.+dist*dist*.0055);
          vec2 slope=vG+s*.52*fade; vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
          vec4 uv=vUv; uv.xy+=vec2(slope.x,-slope.y)*.34*uv.w*(.35+.65/(1.+dist*.12));
          vec3 R=reflect(-V,N); R.y=abs(R.y);
          vec3 refl=texture2DProj(tDiffuse,uv).rgb;
          float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);
          vec3 c=vec3(.0008,.0030,.0046)+refl*F*1.05;
          vec3 L=uLamp-vP; float d2=dot(L,L); L/=sqrt(d2); vec3 H=normalize(L+V);
          c+=warm*uBurn*(max(dot(N,L),0.)*.020/d2+pow(max(dot(N,H),0.),900.)*16./(1.+d2)*(.15+F*4.));
          vec3 Hg=normalize(uGuide+V); c+=vec3(.75,.85,1.)*pow(max(dot(N,Hg),0.),4200.)*.42;
          for(int i=0;i<${MAX};i++){ vec4 b=uL[i]; if(b.w<.002) continue; vec3 l=b.xyz-vP; float r2=dot(l,l); float under=step(b.y,vP.y+.03);
            // Below the surface it is a glow in the water. Above, a light on it.
            vec2 o=(b.xz-vP.xz)-slope*.35; float dep=max(vP.y-b.y,0.);
            c+=warm*b.w*exp(-dot(o,o)*(9./(1.+dep*7.)))*exp(-dep*2.6)*(.05+.28*under);
            l/=sqrt(r2); vec3 h=normalize(l+V); c+=warm*b.w*(1.-under)*(max(dot(N,l),0.)*.0035/(r2+.02)+pow(max(dot(N,h),0.),700.)*1.3/(.4+r2)*(.15+F*4.)); }
          vec3 far=sky(normalize(vec3(-V.x,.012,-V.z))); c=mix(c,far,smoothstep(9.,40.,dist)*.93);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  w.rotation.x = -Math.PI / 2; w.frustumCulled = false;
  const mirror = w.onBeforeRender; let turnOf = 0; w.onBeforeRender = (...a) => { if (turnOf++ % pace.every === 0) mirror.apply(w, a); };
  return w;
}

function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor=vec4(sky(normalize(d)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.renderOrder = -2; return m;
}

// One star for every page of the lab, gathered by room, and a scatter of plain ones behind them.
const ROOMS = { note: [-0.35, 0.44, 0.62], cup: [0.62, 0.36, 0.40], felt: [-1.18, 0.40, 0.40], paper: [1.35, 0.50, 0.34], story: [0.18, 0.86, 0.26], visit: [2.1, 0.5, 0.2], adventure: [2.5, 0.34, 0.2], family: [2.9, 0.5, 0.2], lab: [-2.0, 0.5, 0.3] };
function makeStars(pages) {
  let s = 911; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), g2 = () => (r() + r() + r() - 1.5) / 0.75;
  const bg = coarse ? 900 : 1500, n = bg + pages.length + 1, pos = new Float32Array(n * 3), a = new Float32Array(n * 3);
  const put = (i, az, el, size, tone) => { const c = Math.cos(el); pos.set([Math.sin(az) * c * 80, Math.sin(el) * 80, -Math.cos(az) * c * 80], i * 3); a.set([size, r() * 6.28, tone], i * 3); };
  for (let i = 0; i < bg; i++) put(i, r() * 6.283, Math.asin(0.01 + 0.98 * r() ** 1.3), 0.55 + 1.5 * r() ** 9, 0);
  pages.forEach((p, k) => { const c = ROOMS[p.room] || ROOMS.lab; p.star = bg + k; put(bg + k, c[0] + g2() * c[2] * 0.75 - 0.25, clamp(c[1] + g2() * c[2] * 0.42, 0.06, 1.35), 1.5 + 0.9 * r(), 1); });
  put(n - 1, -0.129, 0.208, 6.2, 2);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("a", new THREE.BufferAttribute(a, 3)); geo.setAttribute("lit", new THREE.BufferAttribute(new Float32Array(n), 1));
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
    vertexShader: `attribute vec3 a; attribute float lit; uniform float uT,uS; varying float v,k,l; void main(){ v=(.72+.28*sin(uT*(.6+a.x*.35)+a.y))*(1.+lit*2.4); k=a.z; l=lit; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(a.x*2.1+lit*9.)*uS+1.4; }`,
    fragmentShader: `varying float v,k,l; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float c=exp(-r*r*7.)+.10*exp(-r*3.)*step(.5,k); float cross_=k>1.5?exp(-abs(p.x)*26.-abs(p.y)*2.6)+exp(-abs(p.y)*26.-abs(p.x)*2.6):0.;
      vec3 t=mix(vec3(.78,.86,1.),vec3(1.,.86,.62),clamp(step(.5,k)*step(k,1.5)*.55+l,0.,1.)); gl_FragColor=vec4(t*v*(c*(k>1.5?1.3:.9)+cross_*.6)*smoothstep(1.,.8,r),1.); }` }));
  m.renderOrder = -1; m.frustumCulled = false; return m;
}

let soft;
function glow(size, color, k = 1) {
  if (!soft) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.08, 0.62], [0.2, 0.26], [0.45, 0.075], [0.75, 0.014], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); soft = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: k, toneMapped: false })); s.scale.setScalar(size); return s;
}

async function buildScene(pages) {
  renderer = new THREE.WebGLRenderer({ canvas: $("#sea"), antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info"), card = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
  if (/Intel(?!.*Arc)|SwiftShader|llvmpipe|Basic Render/i.test(card)) pace = TIERS[(tier = 1)];
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200); camera.layers.enable(1);
  scene.add(makeSky(), (stars = makeStars(pages)), new THREE.HemisphereLight(0x2b4a86, 0x03060c, 0.5));
  const moon = new THREE.DirectionalLight(0x5f86d8, 0.24); moon.position.set(-4.5, 7, -5.5); scene.add(moon);
  water = makeWater(); scene.add(water);
  raft = new THREE.Group(); scene.add(raft);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/raft/raft.glb");
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = (o.name || o.parent.name || "").replace(/[_\d]+$/, ""), m = (o.material = o.material.clone());
    m.vertexColors = true; m.color.set(0xffffff); m.metalness = name === "lantern" ? 0.25 : 0;
    if (name === "sail") { m.side = THREE.DoubleSide; }
    if (name === "face") m.roughness = 0.35;
    if (name === "fur") m.color.setScalar(0.62);
    o.castShadow = !/lantern|cord|hide|face/.test(name); o.receiveShadow = !/lantern|cord|sail|fur/.test(name);
    if (name === "sail") sailLight(m);
    if (name === "fur") o.layers.set(1);                  // seen by the eye, left out of the reflection
  });
  raft.add(gltf.scene);
  lampLight = new THREE.PointLight(new THREE.Color(1, 0.45, 0.117), 12, 0, 2); lampLight.position.copy(LAMP); lampLight.castShadow = true;
  lampLight.shadow.mapSize.setScalar(coarse ? 512 : 1024); lampLight.shadow.camera.near = 0.12; lampLight.shadow.camera.far = 5; lampLight.shadow.bias = -0.002; lampLight.shadow.normalBias = 0.012; lampLight.shadow.radius = 5;
  raft.add(lampLight);
  flame = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.05], [0.0085, 0.056], [0.0135, 0.068], [0.0115, 0.084], [0.0055, 0.102], [0, 0.118]].map(([x, y]) => new THREE.Vector2(x, y - 0.08)), 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 2.1, 0.55) }));
  flame.position.copy(LAMP); raft.add(flame);
  lampGlow = glow(1.25, new THREE.Color(1, 0.40, 0.09), 0.85); lampGlow.position.copy(LAMP); raft.add(lampGlow);
  for (let i = 0; i < MAX; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.05, 0.24) })); mesh.scale.y = 1.15;
    const g = glow(0.62, new THREE.Color(1, 0.40, 0.09), 0.8); mesh.visible = g.visible = false; scene.add(mesh, g);
    lights.push({ mesh, glow: g, x: 0, z: 0, up: 0, want: 0, bright: 0, id: null });
  }
  // The lantern hangs on the raft, so its shadows never change. They are drawn once, with the raft level, and carried along.
  resize(); camera.position.set(0, 1, 5); camera.lookAt(0, 0.7, 0); lampLight.shadow.needsUpdate = true; renderer.render(scene, camera); lampLight.shadow.autoUpdate = false;
  addEventListener("resize", resize); small.addEventListener("change", resize);
  steer($("#sea"));
  ready = true; last = performance.now(); renderer.setAnimationLoop(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("live")));
}
// Canvas glows a little when a lantern hangs beside it, on both faces, instead of taking the light like a wall.
function sailLight(m) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
    #if NUM_POINT_LIGHTS > 0
      vec3 tl=pointLights[0].position-geometryPosition; float td=dot(tl,tl); float tn=dot(normalize(tl),normal);
      reflectedLight.directDiffuse=diffuseColor.rgb*pointLights[0].color*(.075+.115*(tn*.5+.5))/(td+.10); reflectedLight.directSpecular*=.0;
    #endif`); };
}

function resize() {
  const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, pace.r);
  renderer.setPixelRatio(r); renderer.setSize(w, h, false);
  const tall = small.matches; camera.aspect = w / h; camera.fov = tall ? 40 : 34;
  // Leave the raft room above the words on a phone, and beside them on a desk.
  if (tall) camera.setViewOffset(w, h, 0, Math.round(h * 0.17), w, h); else camera.setViewOffset(w, h, Math.round(w * 0.115), 0, w, h);
  view.base = tall ? Math.max(6.6, 4.1 / (w / h)) : 5.65; camera.updateProjectionMatrix(); stars.material.uniforms.uS.value = r;
}
function steer(el) {
  const p = new Map(); let pinch = 0;
  el.addEventListener("pointerdown", (e) => { p.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); el.classList.add("held"); });
  el.addEventListener("pointermove", (e) => {
    const q = p.get(e.pointerId); if (!q) return;
    if (p.size === 1) { view.taz -= (e.clientX - q[0]) * 0.0045; view.tel = clamp(view.tel + (e.clientY - q[1]) * 0.0032, 0.045, 0.95); view.idle = 0; }
    q[0] = e.clientX; q[1] = e.clientY;
    if (p.size === 2) { const [a, b] = [...p.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.tr = clamp(view.tr * pinch / d, 0.55, 1.6); pinch = d; }
  });
  const up = (e) => { p.delete(e.pointerId); pinch = 0; if (!p.size) el.classList.remove("held"); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", (e) => { e.preventDefault(); view.tr = clamp(view.tr * Math.exp(e.deltaY * 0.0009), 0.55, 1.6); view.idle = 0; }, { passive: false });
}
view.r = view.tr = 1; view.base = 5.2;

const lampAway = new THREE.Matrix4().makeTranslation(-LAMP.x, -LAMP.y, -LAMP.z), level = new THREE.Matrix4();
let count = 0, since = 0, slow = 0, warm = 0;
function watchPace(now) {
  if (!warm) warm = now + 4000;
  const gap = now - (watchPace.last || now); watchPace.last = now;
  if (gap > 850) { since = 0; count = 0; return; }   // the browser is holding a covered window back to about one picture a second; that isn't a slow computer
  if (document.hidden || !since || now < warm) { since = now; count = 0; return; }   // the first few seconds are only it getting ready
  if (now - since < 1500 && count < 45) { count++; return; }
  const each = (now - since) / Math.max(1, count); since = now; count = 0;
  if (each < 27) { slow = 0; return; }
  if (tier < TIERS.length - 1) { pace = TIERS[++tier]; water.getRenderTarget().setSize(pace.mirror, pace.mirror); resize(); since = 0; return; }
  if (each > 125 && ++slow > 5) { renderer.setAnimationLoop(null); document.documentElement.classList.add("flat"); }   // too much for this machine: the picture instead, and the words still come
}
addEventListener("visibilitychange", () => { since = 0; });
function frame(now) {
  watchPace(now);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += still ? dt * 0.12 : dt; view.idle += dt;
  const t = clock;
  const s = (x, z) => swell(x, z, t), y = 0.25 * (s(1.1, 0) + s(-1.1, 0) + s(0, 0.8) + s(0, -0.8));
  raft.position.y = y * 1.05 + 0.035; raft.rotation.set((-(s(0, 0.8) - s(0, -0.8)) / 1.6) * 1.25, 0, ((s(1.1, 0) - s(-1.1, 0)) / 2.2) * 1.25);
  raft.updateMatrixWorld(); lampLight.shadow.matrix.multiplyMatrices(lampAway, level.copy(raft.matrixWorld).invert());
  talk = Math.max(0, talk - dt * 0.55);
  const want = 1 + 0.75 * Math.min(1, talk); burn += (want - burn) * Math.min(1, dt * 5);
  const f = burn * (1 + (still ? 0 : 0.07 * Math.sin(t * 2.6) + 0.05 * Math.sin(t * 6.8 + 1) + 0.035 * Math.sin(t * 15.2 + 2)));
  lampLight.intensity = 7.2 * f; lampGlow.material.opacity = 0.62 * f; lampGlow.scale.setScalar(1.15 + 0.35 * (burn - 1)); flame.scale.set(1, 0.86 + 0.2 * f, 1);
  // The eye drifts a little, like somebody standing up in a boat.
  view.az += (view.taz - view.az) * Math.min(1, dt * 5); view.el += (view.tel - view.el) * Math.min(1, dt * 5); view.r += (view.tr - view.r) * Math.min(1, dt * 5);
  const az = view.az + (still ? 0 : 0.045 * Math.sin(t * 0.11)), R = view.base * view.r, el = view.el + (still ? 0 : 0.010 * Math.sin(t * 0.17));
  const tx = small.matches ? 0 : -0.05, ty = small.matches ? 0.64 : 0.72;
  camera.position.set(tx + Math.sin(az) * Math.cos(el) * R, ty + Math.sin(el) * R + (still ? 0 : y * 0.25), Math.cos(az) * Math.cos(el) * R);
  camera.lookAt(tx, ty, 0); camera.updateMatrixWorld();
  const u = water.material.uniforms; u.uT.value = t; u.uBurn.value = 3.6 * f; u.uEye.value.copy(camera.position); u.uLamp.value.copy(LAMP).applyMatrix4(raft.matrixWorld);
  stars.material.uniforms.uT.value = t;
  lights.forEach((l, i) => {
    l.up += (l.want - l.up) * Math.min(1, dt * (l.want > l.up ? 0.85 : 0.6)); if (l.want === 0 && l.up < 0.004) { l.up = 0; l.id = null; }
    const on = l.up > 0.004, h = swell(l.x, l.z, t), yy = h - 0.62 + 0.70 * ease(clamp(l.up * 1.02)) ;
    l.mesh.visible = l.glow.visible = on && yy > h - 0.06; l.mesh.position.set(l.x, yy, l.z); l.glow.position.copy(l.mesh.position);
    const b = l.up * l.bright; l.glow.material.opacity = 0.75 * b * clamp((yy - h + 0.06) / 0.1); l.glow.scale.setScalar(0.42 + 0.30 * l.bright);
    u.uL.value[i].set(l.x, yy, l.z, on ? 1.1 * b : 0);
  });
  if (litDirty) { const a = stars.geometry.attributes.lit; let more = false; for (const [k, v] of litWant) { const c = a.array[k]; const n = c + (v - c) * Math.min(1, dt * 2.5); a.array[k] = n; if (Math.abs(n - v) > 0.01) more = true; else if (!v) litWant.delete(k); } a.needsUpdate = true; litDirty = more || litWant.size > 0; }
  renderer.render(scene, camera);
}
let litDirty = false; const litWant = new Map();
const star = (page, v) => { if (page.star !== undefined && stars) { litWant.set(page.star, v); litDirty = true; } };

/* ── what comes up ───────────────────────────────────────── */
// Where a light may rise, as somebody standing here would point: right, and toward you.
const SPOTS = [[-0.62, 1.70], [-1.86, 0.62], [0.42, 1.60], [-1.35, -1.9], [0.95, -2.3]];
const SPOTS_TALL = [[-1.72, 0.55], [1.70, 0.50], [0.05, 1.66], [1.1, -2.2], [-1.25, -2.0]];
let bank, up = [], turn = 0;
const KEEP = "raft-renewed";
const kept = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; } })();
const key = (h) => h.page.url + "|" + h.text.slice(0, 28);
function renew(h) {
  const k = key(h), now = Date.now(), o = kept[k] || [0, now], week = 6048e5;
  const n = Math.max(0, o[0] - Math.floor((now - o[1]) / week)) + 1; kept[k] = [n, now];
  const all = Object.keys(kept); if (all.length > 300) all.sort((a, b) => kept[a][1] - kept[b][1]).slice(0, 60).forEach((x) => delete kept[x]);
  try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch {}
  return n;
}
const LIFE = 48;
function say(cue) {
  cue = cue.trim(); if (!cue || !bank) return;
  talk = 1.6; const got = bank.recall(cue, { take: 3 });
  const words = $("#quiet");
  history.replaceState(null, "", "?cue=" + encodeURIComponent(cue));
  if (!got.length) { words.textContent = `Nothing came up for \u201c${cue}\u201d. The lab hasn\u2019t said that yet.`; return; }
  words.textContent = "";
  const ids = new Set(got.map((g) => g.id));
  up.filter((m) => !ids.has(m.id)).forEach((m) => { m.life = Math.min(m.life, 0.01); });
  got.forEach((h, i) => { const old = up.find((m) => m.id === h.id && !m.gone); const n = renew(h); if (old) { old.life = old.full = LIFE * (1 + 0.4 * Math.min(4, n - 1)); old.n = n; note(old); if (old.light) old.light.bright = bright(n); return; } setTimeout(() => raise(h, n), still ? 0 : 260 + i * 620); });
  document.documentElement.classList.add("spoken");
}
const bright = (n) => 0.72 + 0.14 * Math.min(4, n - 1);
function note(m) { m.el.querySelector(".again").textContent = m.n > 1 ? `You\u2019ve brought this up ${m.n === 2 ? "twice" : m.n + " times"}` : ""; }
function raise(h, n) {
  const el = document.createElement("li"), a = document.createElement("a"), q = document.createElement("p"), f = document.createElement("p"), g = document.createElement("p");
  a.href = door(h); q.className = "line"; q.textContent = h.text; a.append(q);
  f.className = "from"; const by = [h.page.by, h.page.date.replace(/^(\d{4})-(\d\d)-(\d\d)$/, (_, y, m, d) => new Date(y, m - 1, d).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" }))].filter(Boolean).join(", ");
  f.textContent = h.page.title + (by ? ". " + by : ""); g.className = "again"; a.append(f); el.append(a, g);
  $("#up").append(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  const m = { id: h.id, el, page: h.page, n, life: LIFE * (1 + 0.4 * Math.min(4, n - 1)), held: false }; m.full = m.life; note(m);
  for (const [e, v] of [["pointerenter", 1], ["pointerleave", 0], ["focusin", 1], ["focusout", 0]]) el.addEventListener(e, () => { m.held = !!v; if (m.light) m.light.bright = bright(m.n) + (v ? 0.45 : 0); star(m.page, v ? 1.6 : 1); });
  const l = lights.find((x) => x.id === null && x.up < 0.01) || lights.find((x) => x.want === 0);
  if (l) { const s = (small.matches ? SPOTS_TALL : SPOTS)[turn++ % 5], c = Math.cos(view.az), k = Math.sin(view.az); l.id = h.id; l.x = s[0] * c + s[1] * k; l.z = -s[0] * k + s[1] * c; l.up = 0.02; l.want = 1; l.bright = bright(n); m.light = l; }
  star(h.page, 1); up.push(m);
}
setInterval(() => {
  if (document.hidden) return;
  for (const m of up) {
    if (m.gone) continue; if (!m.held) m.life -= 0.25;
    m.el.style.setProperty("--k", clamp(m.life / 14, 0.32, 1).toFixed(3)); if (m.light) m.light.want = m.life > 0 ? clamp(0.55 + m.life / 30) : 0;
    if (m.life <= 0) { m.gone = true; m.el.classList.remove("on"); star(m.page, 0); if (m.light) m.light.want = 0; setTimeout(() => { m.el.remove(); up = up.filter((x) => x !== m); if (!up.length) $("#quiet").textContent = "Gone back down. Say it again and it comes up a little brighter."; }, still ? 200 : 2600); }
  }
}, 250);

/* ── start ───────────────────────────────────────────────── */
const field = $("#cue");
$("#ask").addEventListener("submit", (e) => { e.preventDefault(); say(field.value); if (coarse) field.blur(); else field.select(); });
let pause; field.addEventListener("input", () => { talk = Math.min(1.5, talk + 0.35); clearTimeout(pause); if (field.value.trim().length > 2) pause = setTimeout(() => say(field.value), 1100); });
document.querySelectorAll("#starts button").forEach((b) => b.addEventListener("click", () => { field.value = b.textContent; say(b.textContent); }));

const get = (u, as) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r[as](); });
(async () => {
  const data = await get("/raft/bank.json", "json"); bank = new Bank(data, null);
  const first = new URLSearchParams(location.search).get("cue");
  const meaning = Promise.all([get("/raft/words.json", "json"), get("/raft/words.bin", "arrayBuffer")]).then(([l, b]) => { bank = new Bank(data, new Meaning(l, new Int8Array(b))); }).catch(() => {});
  try { await buildScene(data.pages); } catch (e) { console.warn("The raft is a picture today:", e); document.documentElement.classList.add("flat"); }
  await meaning; document.documentElement.classList.add("ready");
  if (first) { field.value = first; say(first); }
})().catch((e) => { console.error(e); $("#quiet").textContent = "The lab\u2019s memory didn\u2019t load. Reloading the page usually brings it back."; });
window.raftView = view; Object.defineProperty(window, "raftPace", { get: () => ({ tier, ...pace }) });

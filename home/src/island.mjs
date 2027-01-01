// The lab, as a place you can walk around. The island was built in Blood (home/src/blood/) and its light was measured ahead of time
// (home/src/tools/bake.py), so this page only has to paint it. The water, the sky, the smoke and the walking are drawn here.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { makeFireworks, makeShow, COLOURS } from "./fireworks.mjs";
import * as year from "./newyear.mjs";
import { overPicture } from "./picture.mjs";
import { makeKites } from "./kites.mjs";

const $ = (s) => document.querySelector(s), root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/* ── the rooms: where the name sits, where you stand to look at it, and what counts as touching it ── */
const ROOMS = {
  lighthouse:  { tag: [-7.15, 7.45, -1.55], eye: [-10.6, 1.9, 6.4], aim: [-7.0, 3.55, -1.55], box: [[-8.2, 0.6, -2.6], [-6.1, 7.4, -0.5]] },
  coffeehouse: { tag: [-5.35, 3.98, 2.05], eye: [-3.5, 1.7, 8.9], aim: [-4.75, 1.72, 2.1], box: [[-6.6, 0.3, 0.8], [-3.3, 3.8, 3.9]] },
  familyroom:  { tag: [-2.05, 4.02, 0.62], eye: [-0.6, 1.9, 7.9], aim: [-1.85, 2.0, 0.6], box: [[-3.9, 0.6, -0.5], [0.0, 3.9, 2.6]] },
  library:     { tag: [0.95, 8.35, -2.1], eye: [1.7, 3.3, 7.0], aim: [0.95, 4.0, -2.1], box: [[-0.8, 1.3, -3.5], [2.7, 8.2, 0.2]] },
  observatory: { tag: [4.05, 5.15, -2.35], eye: [3.3, 3.9, 4.4], aim: [4.05, 3.75, -2.35], box: [[2.8, 1.9, -3.6], [5.3, 5.0, -1.0]] },
  ember:       { tag: [2.62, 3.10, 1.85], eye: [3.9, 1.6, 5.4], aim: [2.55, 1.7, 1.85], box: [[1.5, 0.4, 0.8], [3.7, 3.2, 3.0]] },
  stories:     { tag: [6.0, 4.45, 1.15], eye: [4.5, 2.1, 8.2], aim: [6.0, 2.75, 1.2], box: [[4.9, 0.4, 0.2], [7.1, 4.3, 2.6]] },
  doorway:     { tag: [7.95, 2.72, 0.75], eye: [6.1, 1.35, 6.4], aim: [7.75, 1.5, 0.75], box: [[7.2, 0.3, 0.2], [8.7, 2.6, 1.5]] },
  raft:        { tag: [1.25, 0.95, 6.9], eye: [5.4, 2.1, 12.6], aim: [2.0, 1.05, 6.4], box: [[0.7, 0, 5.2], [4.0, 2.4, 8.0]] },
  dock:        { tag: [0.52, 2.18, 4.35], eye: [-0.45, 1.7, 9.3], aim: [0.45, 1.35, 4.2], box: [[-0.2, 0.3, 4.0], [1.3, 2.1, 4.8]] },
  shed:        { tag: [4.40, 2.12, 3.82], eye: [5.5, 1.75, 8.3], aim: [4.85, 1.12, 3.9], box: [[3.7, 0.3, 3.2], [5.95, 2.1, 4.6]] },
  glass:       { tag: [-7.70, 2.12, 2.35], eye: [-5.45, 1.45, 6.5], aim: [-7.45, 1.05, 2.5], box: [[-9.0, 0.3, 1.7], [-6.4, 1.9, 3.5]] },
  mailbox:     { tag: [-2.05, 1.92, 4.35], eye: [-0.9, 1.5, 7.7], aim: [-2.05, 1.1, 4.35], box: [[-2.5, 0.2, 3.9], [-1.6, 1.9, 4.9]] },
};
const ORDER = ["dock", "raft", "shed", "coffeehouse", "familyroom", "library", "ember", "observatory", "stories", "doorway", "lighthouse", "glass"];

/* ── how hard to work; it eases off by itself on a slower machine ── */
const TIERS = [{ r: 1.75, mirror: 1024, every: 1 }, { r: 1.35, mirror: 768, every: 1 }, { r: 1, mirror: 512, every: 2 }, { r: 0.8, mirror: 384, every: 2 }, { r: 0.62, mirror: 256, every: 3 }];
const held = new URLSearchParams(location.search).get("pace"); // ?pace=3 holds one pace, handy when testing
let tier = held ? +held : coarse ? 1 : 0, pace = TIERS[tier];

let renderer, scene, camera, water, stars, sky, beam, snow, smoke, glows, raft, kites, fire, show, lift = 0.85, clock = 0, last = 0, at = null, ready = false;
const parts = {}, warmth = {};
const cam = { eye: new THREE.Vector3(), aim: new THREE.Vector3(), fov: 36, sx: 0, sy: 0 }, from = { eye: new THREE.Vector3(), aim: new THREE.Vector3(), fov: 36, sx: 0, sy: 0 };
let walk = 1, walkFor = 1.6, slide = 0, slideTo = 0, nod = 0, nodTo = 0, touched = 0;
const tall = () => innerWidth / innerHeight < 0.86;

/* ── one print for everything on the page: the same film the still pictures were developed on (AgX) ── */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `vec3 CustomToneMapping(vec3 x){
  x*=toneMappingExposure; const mat3 m=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143); const mat3 mi=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737);
  vec3 v=max(m*x,1e-10); v=clamp((log2(v)+12.47393)/16.5,0.,1.); vec3 v2=v*v,v4=v2*v2;
  v=15.5*v4*v2-40.14*v4*v+31.96*v4-6.868*v2*v+.4298*v2+.1191*v-.00232; float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.12)); l=pow(max(l,0.),1.12);
  v=clamp(mi*(l+1.28*(v-l)),0.,1.); return pow(v,vec3(2.2)); }`);

const NIGHT = `
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(vec2(i,3.)),h1(vec2(i+1.,3.)),f);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  vec3 night(vec3 d,float t){ float h=clamp(d.y,0.,1.); vec3 c=mix(vec3(.0165,.0315,.0790),vec3(.0030,.0070,.0250),pow(h,.55))+vec3(.012,.011,.017)*exp(-h*11.);
    // Northern lights. Curtains hung a long way off, folding slowly.
    if(d.y>.02&&d.z<.25){ vec2 q=d.xz/(d.y+.30); float a=0.; for(int i=0;i<2;i++){ float k=float(i); float x=q.x*(1.15+k*.35)+k*5.3; float fold=.55*sin(x*1.3+t*.050+k)+.28*sin(x*2.9-t*.071+k*2.)+.35*(n1(x*1.7+t*.03)-.5);
        float y=q.y+1.95+k*.42+fold*.42; float edge=exp(-y*y*(y>0.?46.:5.5)); float rays=.45+.55*n2(vec2(x*9.+t*.16,k*7.+t*.05)); a+=edge*rays*(.62-.24*k)*(.35+.65*n1(x*.55-t*.018+k*9.)); }
      float up=smoothstep(.05,.24,d.y)*smoothstep(1.,.45,d.y); c+=a*up*mix(vec3(.010,.100,.056),vec3(.050,.022,.088),smoothstep(.22,.62,d.y))*.95; }
    return c; }`;

function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform float uT; varying vec3 d; ${NIGHT} void main(){ gl_FragColor=vec4(night(normalize(d),uT),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.renderOrder = -3; return m;
}
function makeStars() {
  let s = 911; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), n = coarse ? 900 : 1500, pos = new Float32Array(n * 3), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const az = r() * 6.283, y = 0.02 + 0.97 * r() ** 1.2, c = Math.sqrt(1 - y * y); pos.set([Math.sin(az) * c * 120, y * 120, -Math.cos(az) * c * 120], i * 3); a.set([0.5 + 1.9 * r() ** 9, r() * 6.28, r()], i * 3); }
  // One to steer by, over the lighthouse.
  const g = new THREE.Vector3(-0.235, 0.335, -1).normalize().multiplyScalar(120); pos.set(g.toArray(), 0); a.set([5.4, 0, 2], 0);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("a", new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
    vertexShader: "attribute vec3 a; uniform float uT,uS; varying float v,k; void main(){ v=.70+.30*sin(uT*(.6+a.x*.35)+a.y); k=a.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=a.x*2.0*uS+1.3; }",
    fragmentShader: `varying float v,k; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p),c=exp(-r*r*7.),x=k>1.5?exp(-abs(p.x)*26.-abs(p.y)*2.6)+exp(-abs(p.y)*26.-abs(p.x)*2.6):0.; gl_FragColor=vec4(mix(vec3(.72,.82,1.),vec3(1.,.90,.74),step(.8,k)*step(k,1.5))*v*(c*.95+x*.6)*smoothstep(1.,.8,r),1.); }` }));
  m.renderOrder = -2; m.frustumCulled = false; return m;
}

/* ── the water ── */
const W = (Math.PI * 2) / 12, WAVES = [[0.62, 0.35, 3 * W, 0, 0.024], [-0.48, 1.05, 4 * W, 1.3, 0.017], [1.9, 1.15, 6 * W, 0.4, 0.009], [-2.6, 2.2, 8 * W, 2.1, 0.006]];
const swell = (x, z, t) => WAVES.reduce((h, w) => h + w[4] * Math.sin(w[0] * x + w[1] * z - w[2] * t + w[3]), 0);
function ripples(size = 256) {
  const d = new Uint8Array(size * size * 4), k = []; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(Math.pow(r(), 1.7) * 22), a = r() * 6.283; k.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.283, 1 / Math.pow(f, 0.72)]); }
  const T = 6.28318 / size; let i = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let gx = 0, gy = 0; for (const [a, b, p, m] of k) { const c = Math.cos((a * x + b * y) * T + p) * m; gx += a * c; gy += b * c; } d[i++] = clamp(128 + gx * 3.1, 0, 255); d[i++] = clamp(128 + gy * 3.1, 0, 255); d[i++] = 128; d[i++] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function makeWater() {
  const n = coarse ? 90 : 130, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setXY(i, u * 14 + 90 * u ** 5, v * 12 - 4 + 90 * v ** 5); }
  g.computeBoundingSphere();
  const w = new Reflector(g, { textureWidth: pace.mirror, textureHeight: pace.mirror, clipBias: 0.01, multisample: 0, shader: { name: "sea",
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT: { value: 0 }, uN: { value: ripples() }, uEye: { value: new THREE.Vector3() }, uGuide: { value: new THREE.Vector3(-0.235, 0.335, -1).normalize() } },
    vertexShader: `uniform mat4 textureMatrix; uniform float uT; varying vec4 vUv; varying vec3 vP; varying vec2 vG; void main(){ vec3 q=position; float x=q.x,z=-q.y,h=0.; vec2 g=vec2(0.);
      ${WAVES.map((w) => `{float a=${w[0].toFixed(3)}*x+${w[1].toFixed(3)}*z-${w[2].toFixed(5)}*uT+${w[3].toFixed(2)}; h+=${w[4].toFixed(4)}*sin(a); g+=${w[4].toFixed(4)}*cos(a)*vec2(${w[0].toFixed(3)},${w[1].toFixed(3)});}`).join("")}
      q.z+=h; vUv=textureMatrix*vec4(position,1.); vP=(modelMatrix*vec4(q,1.)).xyz; vG=g; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse,uN; uniform float uT; uniform vec3 uEye,uGuide; varying vec4 vUv; varying vec3 vP; varying vec2 vG; ${NIGHT}
      void main(){ vec3 V=uEye-vP; float dist=length(V); V/=dist; vec2 q=vP.xz;
        vec2 s=(texture2D(uN,q*.13+uT*vec2(.0055,.0032)).xy+texture2D(uN,q.yx*.29+uT*vec2(-.0094,.0066)).xy+texture2D(uN,q*.71+uT*vec2(.017,-.0125)).xy)-1.5;
        float fade=1./(1.+dist*dist*.0016); vec2 slope=vG+s*.40*fade; vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
        vec4 uv=vUv; uv.xy+=vec2(slope.x,-slope.y)*.42*uv.w*(.35+.65/(1.+dist*.06)); vec3 refl=texture2DProj(tDiffuse,uv).rgb;
        // Light runs down the water toward you.
        vec4 u2=uv; u2.y+=.035*uv.w; vec4 u3=uv; u3.y+=.075*uv.w; refl=refl*.62+texture2DProj(tDiffuse,u2).rgb*.24+texture2DProj(tDiffuse,u3).rgb*.14;
        float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); vec3 c=vec3(.0010,.0036,.0058)+refl*(F*1.05+.13*smoothstep(.06,.5,refl.r));
        vec3 Hg=normalize(uGuide+V); c+=vec3(.75,.85,1.)*pow(max(dot(N,Hg),0.),3200.)*.30;
        vec3 far=night(normalize(vec3(-V.x,.010,-V.z)),uT); c=mix(c,far,smoothstep(26.,95.,dist)*.96); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` } });
  w.rotation.x = -Math.PI / 2; w.frustumCulled = false;
  const mirror = w.onBeforeRender; w.turn = 0; w.onBeforeRender = (...a) => { if (w.turn++ % pace.every === 0) mirror.apply(w, a); };
  return w;
}

/* ── the island, already lit ── */
const LIT_V = `attribute vec4 color_1; varying vec3 vW,vC; varying float vZ; void main(){ vW=color.rgb*color.rgb*2.2; vC=color_1.rgb*color_1.rgb*.62; vec4 p=modelViewMatrix*vec4(position,1.); vZ=-p.z; gl_Position=projectionMatrix*p; }`;
const LIT_F = `uniform float uWarm,uBeat; uniform vec3 uSky; varying vec3 vW,vC; varying float vZ; void main(){ vec3 c=vW*uWarm*uBeat+vC*(1.10+uSky); c+=vec3(.0040,.0070,.0165)*(1.-smoothstep(0.,.030,c.b+c.r)); c=mix(c,vec3(.0165,.0315,.0790)*.8,smoothstep(26.,70.,vZ)*.5); gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLOW_F = `uniform vec3 uHeat; uniform float uWarm,uBeat; void main(){ gl_FragColor=vec4(uHeat*uWarm*uBeat,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const beat = { value: 1 }, skylight = { value: new THREE.Vector3() };
async function makeIsland() {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync($("#glb")?.href || "/home/island.glb"), group = new THREE.Group(), lamps = [];
  raft = new THREE.Group(); group.add(raft);
  for (const node of [...gltf.scene.children]) {
    const name = node.name, room = name.replace("glow_", ""), w = (warmth[room] ||= { value: 1, want: 1 }), mesh = node.isMesh ? node : node.children[0];
    if (name.startsWith("glow_")) {
      const heat = new THREE.Vector3(...node.userData.heat).multiplyScalar(room === "raft" ? 5 : 1.25);
      mesh.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uHeat: { value: heat }, uWarm: w, uBeat: beat }, vertexShader: "void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: GLOW_F });
      for (const [x, y, z, s] of node.userData.lamps) lamps.push([x, y, z, room === "raft" ? 0.6 : Math.max(0.16, s) * (room === "lighthouse" && y > 5 ? 1.7 : 1), ...node.userData.heat, room]);
    } else mesh.material = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uWarm: w, uBeat: beat, uSky: skylight }, vertexShader: LIT_V.replace("attribute vec4 color_1", "attribute vec4 color_1"), fragmentShader: LIT_F });
    mesh.frustumCulled = false; parts[name] = node; (room === "raft" ? raft : group).add(node);
  }
  group.add((glows = makeGlows(lamps)), makeSigns()); return group;
}
// The words on the signpost where the dock meets the snow: what it says, how high, which way it's turned, and which side it points to.
const SIGNS = [["Library", 1.12, 0.34, 1], ["Coffeehouse", 0.88, -0.42, -1], ["The raft", 0.64, 0.1, 1]];
function makeSigns() {
  const g = new THREE.Group(), light = (warmth.dock ||= { value: 1, want: 1 });
  SIGNS.forEach(([word, y, turn, way]) => {
    const c = document.createElement("canvas"); c.width = 528; c.height = 131; const x = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    const write = () => { x.clearRect(0, 0, 528, 131); x.fillStyle = "#fff"; x.font = `500 ${word.length > 8 ? 75 : 86}px "Crimson Pro", Georgia, serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(word, 264, 75); t.needsUpdate = true; }; write(); document.fonts?.load('500 40px "Crimson Pro"').then(write).catch(() => {});
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.164), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: t }, w: light }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform sampler2D m; uniform float w; varying vec2 u; void main(){ gl_FragColor=vec4(vec3(.085,.115,.205)+w*vec3(.26,.165,.085),texture2D(m,u).a*.94);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })), h = new THREE.Group(); h.position.set(0.52, 0.3191 + y, 4.35); h.rotation.y = turn; m.position.set(way * 0.19, -0.004, 0.0668); h.add(m); g.add(h);
  }); // The bulb shed: the sign on its door, and what's up on the board tonight.
  const shed = new THREE.Group(), board = new THREE.Group(); shed.position.set(4.40, 0.43, 3.82); shed.rotation.y = -0.12; board.position.set(1.06, -0.02, 0.24); board.rotation.y = -0.14; shed.add(board); g.add(shed);
  const inks = [], ink = (into, x, y, z, w, h, draw) => { const c = document.createElement("canvas"); c.width = 640; c.height = Math.round(640 * h / w); const t = new THREE.CanvasTexture(c), pen = c.getContext("2d"); t.anisotropy = 8; const write = () => { pen.clearRect(0, 0, c.width, c.height); draw(pen, c.width, c.height); t.needsUpdate = true; }; inks.push(write); write(); document.fonts?.load('600 40px "Crimson Pro"').then(write).catch(() => {}); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: t } }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform sampler2D m; varying vec2 u; void main(){ vec4 c=texture2D(m,u); gl_FragColor=vec4(c.rgb/max(c.a,.001),c.a); }" })); m.position.set(x, y, z); m.renderOrder = 1; into.add(m); };
  const say = (x, words, px, size, y, colour = "#1c120c", weight = 500) => { x.font = `${weight} ${size}px "Crimson Pro", Georgia, serif`; x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(words, px, y); };
  ink(shed, -0.25, 0.5675, 0.5105, 0.262, 0.175, (x, w, h) => { x.fillStyle = "rgba(190,142,88,.80)"; x.fillRect(0, 0, w, h); say(x, "Closed tonight,", w / 2, 92, h * 0.33); say(x, "back tomorrow", w / 2, 92, h * 0.66); });
  ink(board, 0.005, 0.725, 0.0205, 0.276, 0.436, (x, w, h) => { x.fillStyle = "rgba(214,178,128,.78)"; x.fillRect(0, 0, w, h);
    if (year.since() === null) { say(x, "Kites", w / 2, 176, h * 0.24, "#28506e", 600); say(x, "one each, and a", w / 2, 84, h * 0.43); say(x, "few to borrow", w / 2, 84, h * 0.52); say(x, "Hold on to", w / 2, 84, h * 0.72, "#7a2418"); say(x, "your string", w / 2, 84, h * 0.81, "#7a2418"); return; }
    [[0.28, 0.20, 92, "#9b2a1c"], [0.70, 0.15, 74, "#28506e"], [0.56, 0.30, 58, "#a86a14"]].forEach(([px, py, r, c]) => { x.strokeStyle = c; x.lineWidth = 7; x.lineCap = "round"; for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; x.beginPath(); x.moveTo(px * w + Math.cos(a) * r * 0.34, py * h + Math.sin(a) * r * 0.34); x.lineTo(px * w + Math.cos(a) * r, py * h + Math.sin(a) * r); x.stroke(); } });
    say(x, "Tonight", w / 2, 168, h * 0.50, "#1c120c", 600); say(x, "midnight, over", w / 2, 82, h * 0.65); say(x, "the library", w / 2, 82, h * 0.735); say(x, "Everybody’s invited", w / 2, 70, h * 0.88, "#7a2418"); });
  // Gus's bus. Next is the little sign that rolls around to say where it's going, and when you walk up it thinks it over the way it did in the story.
  const bus = new THREE.Group(), front = new THREE.Group(), stop = new THREE.Group(); bus.position.set(-7.70, 0.40, 2.35); bus.rotation.y = -0.20; front.position.set(0.626, 1.085, 0); front.rotation.y = Math.PI / 2; stop.position.set(1.00, 0, 0.64); bus.add(front, stop); g.add(bus);
  ink(bus, -0.27, 1.1225, 0.4125, 1.1, 0.068, (x, w, h) => { x.font = '600 38px "Crimson Pro", Georgia, serif'; x.letterSpacing = "8px"; x.fillStyle = "#0c0602"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("HARROW CREEK", w / 2, h * 0.56); });
  ink(stop, 0, 0.6475, 0.0355, 0.28, 0.155, (x, w, h) => { x.fillStyle = "rgba(206,178,136,.55)"; x.fillRect(0, 0, w, h); say(x, "7:40", w / 2, 230, h * 0.55, "#241408", 600); });
  const ROLL = ["EVERYBODY", "SCHOOL", "CARDEN", "SWITCH HOUSE", "EVERYBODY"]; let spot = ROLL.length - 1, again = null;
  ink(front, 0, 0, 0, 0.61, 0.128, (x, w, h) => { const k = Math.floor(spot), f = spot - k, e = f * f * (3 - 2 * f); x.fillStyle = "#0b0907"; x.fillRect(0, 0, w, h); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#ffd28a"; x.font = '600 92px "Crimson Pro", Georgia, serif'; [0, 1].forEach((n) => ROLL[k + n] && x.fillText(ROLL[k + n], w / 2, h * (0.55 + (n - e) * 1.05), w * 0.93)); });
  again = inks.at(-1); addEventListener("lab:at", ({ detail }) => { if (detail !== "glass" || still) return; let t0 = 0; const go = (t) => { if (at !== "glass") { spot = ROLL.length - 1; again(); return; } if (walk < 1 || !t0) { t0 = t + 500; requestAnimationFrame(go); return; } const u = Math.max(0, (t - t0) / 900), k = Math.floor(u); spot = Math.min(ROLL.length - 1, k + Math.min(1, (u - k) * 2.2)); again(); if (spot < ROLL.length - 1) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  return g;
}
let soft; function softDot() { if (soft) return soft; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.08, 0.60], [0.2, 0.25], [0.45, 0.07], [0.75, 0.013], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (soft = new THREE.CanvasTexture(c)); }
function makeGlows(lamps) {
  const n = lamps.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 4); lamps.forEach((l, i) => { pos.set(l.slice(0, 3), i * 3); const m = Math.max(l[4], l[5], l[6]); col.set([l[4] / m, l[5] / m, l[6] / m, l[3]], i * 4); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("c", new THREE.BufferAttribute(col, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: 1 }, uBeat: beat, uM: { value: softDot() } },
    vertexShader: "attribute vec4 c; uniform float uS; varying vec3 v; void main(){ v=c.rgb*(.20+.10*min(c.a,1.)); vec4 p=modelViewMatrix*vec4(position,1.); p.xyz*=1.-.35/length(p.xyz); gl_Position=projectionMatrix*p; gl_PointSize=min(700.,(1.15+c.a*2.0)*uS/-p.z); }",
    fragmentShader: "uniform sampler2D uM; uniform float uBeat; varying vec3 v; void main(){ gl_FragColor=vec4(v*texture2D(uM,gl_PointCoord).a*uBeat,1.); }" }));
  m.frustumCulled = false; m.renderOrder = 3; m.layers.set(1); m.rooms = lamps.map((l) => l[7]); return m;
}
function makeBeam() {
  // The lighthouse, going round. Two long soft blades of light.
  const g = new THREE.BufferGeometry(), L = 26, pos = [], uv = [], idx = []; const seg = 24;
  for (const s of [1, -1]) for (const roll of [0, Math.PI / 2]) { const b = pos.length / 3; for (let i = 0; i <= seg; i++) { const u = i / seg, w = 0.16 + u * 2.2; for (const k of [-1, 1]) { pos.push(s * u * L, Math.cos(roll) * k * w, Math.sin(roll) * k * w); uv.push(u, k); } } for (let i = 0; i < seg; i++) { const q = b + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 q; void main(){ float e=1.-abs(q.y); gl_FragColor=vec4(vec3(1.,.80,.50)*.105*e*e*pow(1.-q.x,1.8)*smoothstep(.0,.02,q.x),1.); }" }));
  m.position.set(-7.15, 5.98, -1.55); m.rotation.z = -0.02; m.frustumCulled = false; m.renderOrder = 2; return m;
}
function makeSmoke() {
  const from = [[-4.33, 3.55, 1.40, 1], [-3.60, 4.05, 0.63, 1], [2.60, 3.20, 1.85, 0.7]], per = 22, n = from.length * per, pos = new Float32Array(n * 3), a = new Float32Array(n * 3);
  from.forEach((f, i) => { for (let k = 0; k < per; k++) { pos.set(f.slice(0, 3), (i * per + k) * 3); a.set([k / per, i * 1.7 + k * 0.13, f[3]], (i * per + k) * 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("a", new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uS: { value: 1 }, uM: { value: softDot() } },
    vertexShader: "attribute vec3 a; uniform float uT,uS; varying float v; void main(){ float u=fract(a.x+uT*.055); vec3 p=position; p.y+=u*2.3; p.x+=u*u*.95+.13*sin(uT*.45+a.y+u*5.)*u; p.z+=.12*cos(uT*.35+a.y*2.+u*4.)*u; v=smoothstep(0.,.10,u)*pow(1.-u,1.6)*a.z; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=(.50+u*2.2)*uS/-q.z; }",
    fragmentShader: "uniform sampler2D uM; varying float v; void main(){ gl_FragColor=vec4(.215,.235,.330,texture2D(uM,gl_PointCoord).a*.42*v); }" }));
  m.frustumCulled = false; m.renderOrder = 4; m.layers.set(1); return m;
}
function makeSnow() {
  const n = coarse ? 260 : 460, pos = new Float32Array(n * 3), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { pos.set([Math.random() * 26 - 13, Math.random() * 10, Math.random() * 20 - 6], i * 3); a.set([Math.random(), Math.random() * 6.28], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("a", new THREE.BufferAttribute(a, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
    vertexShader: "attribute vec2 a; uniform float uT,uS; varying float v; void main(){ vec3 p=position; p.y=mod(p.y-uT*(.26+.22*a.x),10.); p.x+=.30*sin(uT*.4+a.y+p.y*.8); p.z+=.22*cos(uT*.33+a.y*1.7); vec4 q=modelViewMatrix*vec4(p,1.); v=smoothstep(0.,.4,p.y)*smoothstep(10.,8.5,p.y)*smoothstep(.8,3.,-q.z); gl_Position=projectionMatrix*q; gl_PointSize=min(16.*uS/600.,(.030+.034*a.x)*uS/-q.z); }",
    fragmentShader: "varying float v; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(.80,.86,1.,.50*v*smoothstep(1.,.25,r)); }" }));
  m.frustumCulled = false; m.renderOrder = 5; m.layers.set(1); return m;
}

/* ── where you're standing ── */
function home(into) {
  if (tall()) { into.eye.set(slide * 6.2 + 0.4, 3.5 + nod, 19.5); into.aim.set(slide * 6.2, 2.15 + nod * 0.4, 0); into.fov = 46; into.sx = 0; into.sy = 0.135 - 0.045 * lift; }
  else { const wide = innerWidth / innerHeight, k = wide < 1.58 ? 1.58 / wide : 1; into.eye.set(slide * 5.2 + 0.5, 3.45 + nod, 20.6 * k); into.aim.set(slide * 1.0 + 0.1, 2.65 + nod * 0.25, 0); into.fov = 36; into.sx = 0; into.sy = 0.055 - 0.065 * lift; }
  return into;
}
function door(name, into) {
  const r = ROOMS[name], t = tall(); into.eye.set(...r.eye); into.aim.set(...r.aim);
  // Step back a little on a phone, so the building fits across.
  if (t) into.eye.lerpVectors(into.aim.clone(), into.eye.clone(), 1.42);
  into.eye.x += slide * 1.1; into.eye.y += nod * 0.5; into.fov = t ? 46 : 38; into.sx = t ? 0 : 0.17; into.sy = t ? 0.20 : 0; return into;
}
const goal = { eye: new THREE.Vector3(), aim: new THREE.Vector3(), fov: 36, sx: 0, sy: 0 };
function go(name) {
  if (name === at) return; from.eye.copy(cam.eye); from.aim.copy(cam.aim); from.fov = cam.fov; from.sx = cam.sx; from.sy = cam.sy;
  at = name; slide = slideTo = nod = nodTo = 0; walk = still ? 1 : 0; walkFor = name ? 1.9 : 1.6; for (const k in warmth) warmth[k].want = 1; if (name && warmth[name]) warmth[name].want = 1.22; touched = clock;
  root.classList.toggle("inside", !!name); dispatchEvent(new CustomEvent("lab:at", { detail: name }));
}
function hover(name) { if (at) return; for (const k in warmth) warmth[k].want = k === name ? 1.38 : 1; document.querySelectorAll("#tags a").forEach((a) => a.classList.toggle("near", a.dataset.room === name)); }

function resize() {
  const w = innerWidth, h = $("#island").clientHeight || innerHeight, r = Math.min(devicePixelRatio || 1, pace.r); renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / h; size.w = w; size.h = h; size.r = r;
  stars.material.uniforms.uS.value = r;
}
const size = { w: 1, h: 1, r: 1 };

/* ── the names over the roofs ── */
const tags = {}, v3 = new THREE.Vector3();
function placeTags() {
  if (at) return; const list = [];
  for (const k in tags) { const r = ROOMS[k].tag; v3.set(...r); if (k === "raft") v3.y += raft.position.y; v3.project(camera); const x = (v3.x * 0.5 + 0.5) * size.w, y = Math.max(104, (-v3.y * 0.5 + 0.5) * size.h); list.push([k, x, y]); }
  for (const [k, x, y] of list) { const e = tags[k], off = x < -40 || x > size.w + 40; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; e.style.visibility = off ? "hidden" : "visible"; }
}

/* ── touch ── */
function hands(el) {
  const ray = new THREE.Raycaster(), p = new THREE.Vector2(), box = new THREE.Box3(), hitAt = new THREE.Vector3();
  const under = (e) => { const b = el.getBoundingClientRect(); p.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(p, camera); let best = null, near = 1e9;
    for (const k in ROOMS) { box.min.set(...ROOMS[k].box[0]); box.max.set(...ROOMS[k].box[1]); if (ray.ray.intersectBox(box, hitAt)) { const d = hitAt.distanceTo(ray.ray.origin); if (d < near) { near = d; best = k; } } } return best; };
  let down = null, moved = 0;
  // A kite under your finger is yours till you let go. On a phone the page holds still while you fly it.
  const spot = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, kite = (e, c = coarse) => kites?.under(...spot(e), camera, size, c);
  el.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && kite(e.touches[0], true)) e.preventDefault(); }, { passive: false });
  el.addEventListener("touchmove", (e) => { if (kites?.held) e.preventDefault(); }, { passive: false });
  el.addEventListener("pointerdown", (e) => { const k = kite(e, e.pointerType !== "mouse"); if (!k) return; e.stopImmediatePropagation(); touched = clock; if ("acorn" in k) { kites.click(); return; } el.setPointerCapture?.(e.pointerId); kites.take(k, ...spot(e), camera, size); el.style.cursor = "grabbing"; });
  el.addEventListener("pointermove", (e) => { if (!kites?.held) return; e.stopImmediatePropagation(); touched = clock; kites.drag(...spot(e), camera, size); });
  for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, (e) => { if (!kites?.held) return; e.stopImmediatePropagation(); kites.let(); kites.point(null); el.style.cursor = "grab"; });
  el.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; moved = 0; touched = clock; });
  el.addEventListener("pointermove", (e) => {
    if (down) { const dx = e.clientX - down[0], dy = e.clientY - down[1]; moved += Math.abs(dx) + Math.abs(dy); slideTo = clamp(slideTo - dx / size.w * (tall() ? 1.5 : 1.7), -1, 1); if (e.pointerType === "mouse") nodTo = clamp(nodTo + dy / size.h * 3, -1.4, 3.2); down = [e.clientX, e.clientY]; touched = clock; }
    else if (e.pointerType === "mouse") { const f = kite(e, false); if (f) { kites.point("acorn" in f ? null : f); el.style.cursor = "pointer"; hover(null); return; } kites?.point(null); const k = under(e); el.style.cursor = k && !at ? "pointer" : "grab"; hover(k); }
  });
  const up = (e) => { if (down && moved < 9) { const k = under(e); if (at) { if (k && k !== at) go(k); } else if (k) go(k); } down = null; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", () => (down = null)); el.addEventListener("pointerleave", () => { hover(null); if (!kites?.held) kites?.point(null); });
}

/* ── time ── */
let count = 0, since = 0, slow = 0, warm = 0, easy = 0, best = 0;
function shift(to) { pace = TIERS[(tier = to)]; water.getRenderTarget().setSize(pace.mirror, pace.mirror); water.turn = 0; resize(); since = 0; easy = 0; warm = performance.now() + 900; }
function watchPace(now) {
  if (held) return;
  const gap = now - (watchPace.last || now); watchPace.last = now;
  if (gap > 850) { since = 0; count = 0; return; } // the browser is holding a covered window back to about one picture a second; that isn't a slow computer
  if (!warm) warm = now + 2500; if (document.hidden || !since || now < warm) { since = now; count = 0; return; }
  if (now - since < 1500 && count < 45) { count++; return; } const each = (now - since) / Math.max(1, count); since = now; count = 0;
  // Smooth for a while: try the next one up. If that turns out to be too much, it comes back down and stays.
  if (each < 13) { slow = 0; if (++easy > 5 && tier > best) shift(tier - 1); return; }
  easy = 0; if (each < 27) { slow = 0; return; }
  if (tier < TIERS.length - 1) { if (now > 25000) best = tier + 1; shift(tier + 1); return; }
  if (each > 140 && ++slow > 5) { renderer.setAnimationLoop(null); root.classList.add("flat"); root.classList.remove("live"); }
}
addEventListener("visibilitychange", () => { since = 0; });
let seen = true;
function frame(now) {
  if (!seen) { last = now; since = 0; return; } watchPace(now);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += still ? dt * 0.1 : dt; const t = clock;
  slide += (slideTo - slide) * Math.min(1, dt * 5); nod += (nodTo - nod) * Math.min(1, dt * 5);
  // Left alone on a phone, it strolls along the shore so you see all of it.
  if (!at && tall() && !still && t - touched > 3.5) slideTo = clamp(slideTo + ((0.82 * Math.sin((t - 3.5) * 0.105)) - slideTo) * Math.min(1, dt * 0.55), -1, 1);
  (at ? door(at, goal) : home(goal)); const sway = still ? 0 : 1; goal.eye.x += sway * 0.22 * Math.sin(t * 0.13); goal.eye.y += sway * 0.07 * Math.sin(t * 0.19 + 1);
  if (walk < 1) { walk = Math.min(1, walk + dt / walkFor); const k = ease(walk), lift = Math.sin(Math.PI * k) * (at ? 0.35 : 0.5); cam.eye.lerpVectors(from.eye, goal.eye, k); cam.eye.y += lift; cam.aim.lerpVectors(from.aim, goal.aim, k); cam.fov = mix(from.fov, goal.fov, k); cam.sx = mix(from.sx, goal.sx, k); cam.sy = mix(from.sy, goal.sy, k); }
  else { cam.eye.copy(goal.eye); cam.aim.copy(goal.aim); cam.fov = goal.fov; cam.sx = goal.sx; cam.sy = goal.sy; }
  camera.position.copy(cam.eye); camera.lookAt(cam.aim); camera.fov = cam.fov; camera.setViewOffset(size.w, size.h, cam.sx * size.w, cam.sy * size.h, size.w, size.h); camera.updateMatrixWorld();
  beat.value = still ? 1 : 1 + 0.018 * Math.sin(t * 2.1) + 0.012 * Math.sin(t * 5.3 + 1);
  for (const k in warmth) { const w = warmth[k]; w.value += ((w.dark ? 0.02 : w.want) * (k === "ember" ? 0.86 + 0.14 * Math.sin(t * 0.8) + 0.06 * Math.sin(t * 3.1) : 1) - w.value) * Math.min(1, dt * 6); }
  const y = swell(2.35, 6.55, t), tx = (swell(2.9, 6.55, t) - swell(1.8, 6.55, t)) / 1.1, tz = (swell(2.35, 7.1, t) - swell(2.35, 6.0, t)) / 1.1;
  M.makeTranslation(2.35, 0.1 + y * 1.4, 6.55).multiply(R.makeRotationFromEuler(E.set(-tz * 1.6, 0, tx * 1.6))).multiply(B.makeTranslation(-2.35, -0.1, -6.55)); M.decompose(raft.position, raft.quaternion, raft.scale);
  const u = water.material.uniforms; u.uT.value = t; u.uEye.value.copy(camera.position); sky.material.uniforms.uT.value = t; stars.material.uniforms.uT.value = t; snow.material.uniforms.uT.value = t; smoke.material.uniforms.uT.value = t;
  beam.rotation.y = -t * 0.30 + 0.6; const s = size.h * size.r / (2 * Math.tan(camera.fov * Math.PI / 360)); for (const m of [glows, snow, smoke]) m.material.uniforms.uS.value = s;
  if (fire) { fire.see(size.w * size.r, size.h * size.r, s); const k = year.busy(); lift += ((k ? 1 : 0.85) - lift) * Math.min(1, still ? 1 : dt * 0.5); if (still) fire.show(k ? HELD : [], 1.1); else if (k || fire.visible) fire.show(show(t, k), t); skylight.value.copy(fire.glow).multiplyScalar(still ? 0.8 : 1.5); }
  kites.near(dt, camera, size); kites.step(t, still ? dt * 0.1 : dt, camera.position, s, size.w * size.r, size.h * size.r); kites.label(camera, size); shedLamp();
  renderer.render(scene, camera); placeTags();
}
// The two lamps at the shed go out with it when somebody pulls the cord on the moth.
let lampAt = null; function shedLamp() { const c = glows.geometry.attributes.c, w = warmth.shed; lampAt ||= [...Array(glows.rooms.length).keys()].filter((i) => glows.rooms[i] === "shed").slice(0, 2).map((i) => [i, c.array.slice(i * 4, i * 4 + 3)]); for (const [i, v] of lampAt) c.setXYZ(i, v[0] * w.value, v[1] * w.value, v[2] * w.value); c.needsUpdate = true; }
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), B = new THREE.Matrix4(), E = new THREE.Euler();

// For anyone who's asked for less motion, three of them, held open.
const HELD = [{ t0: 0, at: [-9, 11.5, -19], size: 5, a: COLOURS.lamp, b: COLOURS.gold }, { t0: 0, at: [8.5, 10.5, -17], size: 4.4, kind: "ring", a: COLOURS.ice, b: COLOURS.snow }, { t0: 0, at: [2, 14, -24], size: 5, kind: "willow", a: COLOURS.gold }];

async function start() {
  const canvas = $("#sea"); renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.42;
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info"), card = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ""; if (!held && /Intel(?!.*Arc)|SwiftShader|llvmpipe|Basic Render/i.test(card)) pace = TIERS[(tier = 1)];
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(36, 1, 0.1, 320); camera.layers.enable(1);
  const isle = await makeIsland(); scene.add((sky = makeSky()), (stars = makeStars()), isle, (water = makeWater()), (beam = makeBeam()), (smoke = makeSmoke()), (snow = makeSnow()));
  const MAST = new THREE.Vector3(2.29, 1.98, 6.55); kites = makeKites({ dot: softDot(), warmth, swell, still, small: tall(), box: $("#island"), mast: (o) => o.copy(MAST).applyMatrix4(raft.matrixWorld) }); scene.add(kites.node);
  if (year.since() !== null) { scene.add((fire = makeFireworks({ sparks: coarse ? 90 : 140, bends: coarse ? 3 : 5, dot: softDot() }))); show = makeShow(1 + Math.floor(Math.random() * 1e6), tall()); }
  document.querySelectorAll("#tags a").forEach((a) => { tags[a.dataset.room] = a; a.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(a.dataset.room); }); a.addEventListener("pointerenter", () => hover(a.dataset.room)); a.addEventListener("focus", () => hover(a.dataset.room)); });
  resize(); addEventListener("resize", resize); hands(canvas); home(cam); home(goal);
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }, { threshold: 0.02 }).observe($("#island"));
  // Get everything ready behind the picture, then start moving.
  resize(); await renderer.compileAsync(scene, camera); for (let i = 0; i < 2; i++) { frame(performance.now()); await new Promise((r) => setTimeout(r, 60)); } renderer.getContext().finish();
  ready = true; last = performance.now(); warm = 0; since = 0; renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("live")));
}
window.lab = { go, get camera() { return camera; }, get kites() { return kites; }, get now() { return clock; }, ahead(s) { for (const end = clock + s; clock < end; ) kites.step((clock += 0.033), 0.033, camera.position); return +clock.toFixed(1); }, // lab.ahead(20) lets twenty seconds of wind go by
   rooms: ROOMS, order: ORDER, get at() { return at; }, get pace() { return { tier, ...pace }; }, cam };
start().catch((e) => { console.warn("The island is a picture today:", e); root.classList.add("flat"); overPicture(); });

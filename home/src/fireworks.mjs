// Fireworks over the island. Each one is a shell: {t0: when it opens, at: [x, y, z], size, kind, a: colour, b: second colour}.
// Everything is worked out from the time, so the same list always gives the same sky (the film of it is made that way).
import * as THREE from "three";

const RISE = 1.45, LIFE = 4.2;
export const KINDS = { round: 0, willow: 1, ring: 2, heart: 3 };
// Lantern light, the northern lights, snow, and the lighthouse's red.
export const COLOURS = { lamp: [1.0, 0.50, 0.16], gold: [1.0, 0.72, 0.34], aurora: [0.16, 1.0, 0.55], ice: [0.38, 0.68, 1.0], rose: [1.0, 0.20, 0.28], violet: [0.66, 0.34, 1.0], snow: [0.90, 0.94, 1.0] };

// Where a spark is, this long after the shell opened.
const FLY = (SLOTS) => `uniform float uS,uT; uniform vec4 uP[${SLOTS}],uA[${SLOTS}],uB[${SLOTS}];
  vec3 aim(vec3 d,float q,float kind){ if(kind>1.5&&kind<2.5){ float h=atan(d.z,d.x); d=vec3(cos(h),sin(h),0.)*(.94+.1*q); return vec3(d.x,d.y*.42+d.x*.18,d.y*.9); }
    if(kind>2.5){ float h=q*6.2832; return vec3(pow(sin(h),3.)*1.02,(13.*cos(h)-5.*cos(2.*h)-2.*cos(3.*h)-cos(4.*h))/15.5,d.z*.12); }
    return q>.80&&kind<.5?d*.42:d; }
  vec3 fly(vec3 from,vec3 d,float size,float a,bool will){ float drag=will?1.45:2.15,go=(1.-exp(-a*drag)),fall=(will?1.55:.95)*(a/drag-go/(drag*drag)); vec3 p=from+d*size*go; p.y-=fall*size*.26; return p; }
  float shine(float a,float q,bool will){ float life=${LIFE.toFixed(2)}*(will?1.42:1.)*(.72+.34*q),left=clamp(1.-a/life,0.,1.),wink=.35+1.*fract(sin(floor(uT*17.+q*90.)*12.9898+q*78.233)*43758.5); return a>0.?(.50+.85*exp(-a*1.1))*smoothstep(0.,.5,left)*mix(1.,wink,smoothstep(1.3,2.4,a)*(will?.35:.8)):0.; }
  vec3 hue(vec4 A,vec4 B,float a,float q){ return mix(A.rgb,B.rgb,q>.80&&B.w<.5?1.:smoothstep(.9,2.3,a)*(.35+.65*q)); }`;
const OFF = "gl_Position=vec4(2.,2.,2.,1.);";

export function makeFireworks({ sparks = 130, bends = 5, slots: SLOTS = 12, dot }) {
  const four = () => Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -99)), P = four(), A = four(), C = four(), uniforms = { uS: { value: 1 }, uT: { value: 0 }, uV: { value: new THREE.Vector2(1, 1) }, uP: { value: P }, uA: { value: A }, uB: { value: C }, uM: { value: dot } };
  const glue = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms }, m = new THREE.Group(); m.uniforms = uniforms;
  let s = 4242; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), all = [];
  for (let slot = 0; slot < SLOTS; slot++) for (let j = 0; j < sparks; j++) { const y = 1 - 2 * (j + 0.5) / sparks, a = j * 2.39996 + slot, c = Math.sqrt(1 - y * y), v = 0.86 + 0.22 * r(); all.push([slot, Math.cos(a) * c * v, y * v, Math.sin(a) * c * v, r()]); } // spread evenly over a ball, each a little faster or slower than the next

  // The streaks: a thin ribbon per spark, bright at the head.
  { const d = [], k = [], idx = []; for (const [slot, x, y, z, q] of all) { const b = k.length / 4; for (let e = 0; e <= bends; e++) for (const side of [-1, 1]) { d.push(x, y, z); k.push(slot, e / bends, q, side); } for (let e = 0; e < bends; e++) { const o = b + e * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(d, 3)); g.setAttribute("k", new THREE.Float32BufferAttribute(k, 4)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...glue, side: THREE.DoubleSide, vertexShader: `attribute vec4 k; uniform vec2 uV; varying vec3 v,hot; varying vec2 q; ${FLY(SLOTS)}
      void main(){ int i=int(k.x+.5); vec4 P=uP[i],A=uA[i],B=uB[i]; float age=P.w; bool will=B.w>.5&&B.w<1.5; q=vec2(k.w,k.y); v=hot=vec3(0.); ${OFF} if(age>0.&&age<${(LIFE * 1.5).toFixed(2)}){
        float lag=(will?1.05:.50)*(1.-exp(-age*2.4))*(.75+.5*k.z),a=max(age-k.y*lag,0.); vec3 d=aim(position,k.z,B.w),p=fly(P.xyz,d,A.w,a,will),p2=fly(P.xyz,d,A.w,a+.03,will);
        vec4 c=projectionMatrix*(modelViewMatrix*vec4(p,1.)),c2=projectionMatrix*(modelViewMatrix*vec4(p2,1.)); vec2 t=(c2.xy/c2.w-c.xy/c.w)*uV; t=length(t)>1e-5?normalize(t):vec2(0.,1.);
        float wide=max((.030+.004*A.w)*uS/c.w,.85)*(1.-.55*k.y); if(k.y<.01) c.xy+=t*wide*.8/uV*2.*c.w; c.xy+=vec2(-t.y,t.x)*k.w*wide/uV*2.*c.w; gl_Position=c;
        float l=shine(age,k.z,will)*pow(1.-k.y,will?1.2:1.5); if(B.w>1.5) l*=.22+.78*smoothstep(.05,.9,age); v=hue(A,B,age,k.z)*l*1.15; hot=vec3(1.,.93,.82)*l*(.55*exp(-age*1.8)+.08); } }`,
      fragmentShader: "varying vec3 v,hot; varying vec2 q; void main(){ float r=q.x*q.x; gl_FragColor=vec4(v*exp(-r*2.2)+hot*exp(-r*9.),1.); }" })); mesh.frustumCulled = false; mesh.renderOrder = 1; m.add(mesh); }

  // And the soft things: a little haze round every spark, the climb, the flash, the smoke it leaves.
  { const d = [], k = []; for (const [slot, x, y, z, q] of all) { d.push(x, y, z); k.push(slot, 0, q, 0); } for (let slot = 0; slot < SLOTS; slot++) { for (let e = 0; e < 16; e++) { d.push(r() - 0.5, r() - 0.5, r() - 0.5); k.push(slot, e / 16, r(), 1); } for (const w of [2, 3]) { d.push(0, 0, 0); k.push(slot, 0, r(), w); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(d, 3)); g.setAttribute("k", new THREE.Float32BufferAttribute(k, 4));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...glue, vertexShader: `attribute vec4 k; varying vec3 v; ${FLY(SLOTS)}
      void main(){ int i=int(k.x+.5); vec4 P=uP[i],A=uA[i],B=uB[i]; float age=P.w,size=A.w,px=0.; vec3 p=P.xyz; v=vec3(0.); bool will=B.w>.5&&B.w<1.5;
        if(age>-${RISE.toFixed(2)}&&age<${(LIFE * 1.5).toFixed(2)}){
          if(k.w<.5){ if(age>0.){ p=fly(P.xyz,aim(position,k.z,B.w),size,age,will); v=hue(A,B,age,k.z)*shine(age,k.z,will)*(B.w>1.5?.04+.20*smoothstep(.1,1.,age):.30); px=.62+.05*size; } }
          else if(k.w<1.5){ if(age<.10){ float u=clamp((age+${RISE.toFixed(2)})/${RISE.toFixed(2)}-k.y*.15,0.,1.),e=1.-(1.-u)*(1.-u),h=1.-k.y; p=mix(vec3(P.x*.93,.2,P.z),P.xyz,e); p.x+=.10*sin(u*9.)*u; p+=position*.16*k.y; v=vec3(1.,.70,.36)*h*h*.75*smoothstep(0.,.10,u)*smoothstep(1.,.86,u); px=.20+.16*h; } }
          else if(age>0.){ if(k.w>2.5){ p.x+=age*.35; p.y-=age*.12; v=A.rgb*.11*exp(-age*.95)*smoothstep(0.,.25,age)+vec3(.16)*exp(-age*3.4); px=size*(1.6+age*.35); } else { v=mix(vec3(1.,.9,.78),A.rgb,smoothstep(0.,.35,age))*(.95*exp(-age*7.)+.24*exp(-age*1.7)); px=size*1.5; } } }
        vec4 q=modelViewMatrix*vec4(p,1.); ${OFF} gl_PointSize=1.; if(px>0.){ gl_Position=projectionMatrix*q; gl_PointSize=min(px*uS/-q.z,1000.); } }`,
      fragmentShader: "uniform sampler2D uM; varying vec3 v; void main(){ gl_FragColor=vec4(v*texture2D(uM,gl_PointCoord).a,1.); }" })); pts.frustumCulled = false; pts.renderOrder = 1; m.add(pts); }

  // What the sky throws down on the snow and the roofs, as one soft colour.
  const glow = (m.glow = new THREE.Vector3());
  m.see = (w, h, s) => { uniforms.uV.value.set(w, h); uniforms.uS.value = s; };
  m.show = (list, t) => {
    glow.set(0, 0, 0); for (const p of P) p.w = -99;
    const up = list.filter((f) => t > f.t0 - RISE && t < f.t0 + LIFE * 1.5).slice(-SLOTS);
    for (const f of up) { const i = (f.i ?? list.indexOf(f)) % SLOTS, age = t - f.t0, a = f.a || COLOURS.gold, b = f.b || a; P[i].set(...f.at, age); A[i].set(...a, f.size || 5.5); C[i].set(...b, KINDS[f.kind] ?? 0);
      if (age > 0) { const w = (1.0 * Math.exp(-age * 3.2) + 0.42 * Math.exp(-age * 0.95)) * Math.min(1, age * 14) * (f.size || 5.5) / 5.5; glow.x += a[0] * w; glow.y += a[1] * w; glow.z += a[2] * w; } }
    m.visible = up.length > 0; uniforms.uT.value = t; return up.length;
  };
  return m;
}

// A sky that makes itself up as it goes: one shell every so often, `busy` from 0 (one now and then) to 1 (the whole works).
export function makeShow(seed = 7, tall = false) {
  let s = seed, next = 0, n = 0; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), list = [], names = Object.keys(COLOURS);
  return (t, busy) => {
    if (!(busy > 0)) { next = 0; while (list.length && list[0].t0 < t - 7) list.shift(); return list; } // nothing new goes up; what's in the sky finishes
    while (next < t + 2) {
      if (!next) next = t + RISE + 0.1;
      const side = n % 2 ? 1 : -1, far = -15 - 11 * r(), wide = tall ? 2 + 7 * r() : 4 + 13 * r(), c = names[Math.floor(r() * names.length)], c2 = names[Math.floor(r() * names.length)], q = r();
      list.push({ i: n++, t0: next, at: [side * wide, (tall ? 10 : 8.6) + (tall ? 5 : 3.8) * r(), far], size: 5 + 2.6 * r(), kind: q < 0.20 ? "willow" : q < 0.34 ? "ring" : q < 0.38 ? "heart" : "round", a: q < 0.20 ? COLOURS.gold : q >= 0.34 && q < 0.38 ? COLOURS.rose : COLOURS[c], b: COLOURS[c2] });
      next += (0.55 + 0.9 * r()) / Math.max(0.07, busy);
    }
    while (list.length && list[0].t0 < t - 7) list.shift(); return list;
  };
}

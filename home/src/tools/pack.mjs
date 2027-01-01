// Make the island small enough to walk into on a phone. pack.mjs BAKED_DIR OUT.glb
import fs from 'node:fs'; import {Document,NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions'; import * as F from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures=true;
const [,,dir,out]=process.argv, meta=JSON.parse(fs.readFileSync(dir+'/meta.json')); const doc=new Document(), buf=doc.createBuffer(), scene=doc.createScene();
const f32=(n)=>{const b=fs.readFileSync(`${dir}/${n}`);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}, u32=(n)=>{const b=fs.readFileSync(`${dir}/${n}`);return new Uint32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
// How much of each to keep, and how much a change in the light counts against losing a corner.
const keep={land:.62,woods:.50,coffeehouse:.55,library:.42,lighthouse:.50,familyroom:.42,ember:.30,stories:.46,observatory:.6,doorway:.8,dock:.55,mailbox:.8,shed:.62,glass:.42,raft:.20};
const WARM=2.2, COOL=.62, enc=(x,m)=>Math.round(255*Math.sqrt(Math.min(1,Math.max(0,x)/m)));   // light is stored as its square root, so the dark parts stay smooth
const mat=doc.createMaterial('light'), gm=doc.createMaterial('glow'); let all=0;
for(const [name,m] of Object.entries(meta)){
  let pos=f32(name+'.pos'), idx=u32(name+'.idx');
  if(name==='woods'){ const k=[]; for(let i=0;i<idx.length;i+=3){ const x=(pos[idx[i]*3]+pos[idx[i+1]*3]+pos[idx[i+2]*3])/3, z=(pos[idx[i]*3+2]+pos[idx[i+1]*3+2]+pos[idx[i+2]*3+2])/3; if(Math.hypot(x+3.35,z-2.25)>.62) k.push(idx[i],idx[i+1],idx[i+2]); } idx=new Uint32Array(k); } // the pine that grew through the porch
  const glow=name.startsWith('glow_');
  if(!glow){ const warm=f32(name+'.warm'), cool=f32(name+'.cool'), n=pos.length/3, at=new Float32Array(n*6);
    for(let i=0;i<n;i++) for(let k=0;k<3;k++){ at[i*6+k]=Math.sqrt(Math.min(1,warm[i*3+k]/WARM)); at[i*6+3+k]=Math.sqrt(Math.min(1,cool[i*3+k]/COOL)); }
    // join corners that sit in the same place with nearly the same light
    const seen=new Map(), re=new Uint32Array(n); const P=[],A=[]; for(let i=0;i<n;i++){ const k=[0,1,2].map(q=>Math.round(pos[i*3+q]*4000)).join()+'|'+[0,1,2,3,4,5].map(q=>Math.round(at[i*6+q]*42)).join(); let j=seen.get(k); if(j===undefined){ j=P.length/3; seen.set(k,j); P.push(pos[i*3],pos[i*3+1],pos[i*3+2]); for(let q=0;q<6;q++) A.push(at[i*6+q]); } re[i]=j; }
    pos=new Float32Array(P); let att=new Float32Array(A); idx=idx.map(i=>re[i]); const target=Math.floor(idx.length*(keep[name]??.5)/3)*3;
    const [ni,err]=MeshoptSimplifier.simplifyWithAttributes(idx,pos,3,att,6,[.9,.9,.9,.7,.7,.7],null,target,name==='land'?.004:.012,[]);
    const [remap,uniq]=MeshoptSimplifier.compactMesh(ni); const p2=new Float32Array(uniq*3), w8=new Uint8Array(uniq*4), c8=new Uint8Array(uniq*4);
    for(let i=0;i<remap.length;i++){ const j=remap[i]; if(j===0xffffffff) continue; for(let k=0;k<3;k++){ p2[j*3+k]=pos[i*3+k]; w8[j*4+k]=Math.round(255*att[i*6+k]); c8[j*4+k]=Math.round(255*att[i*6+3+k]); } w8[j*4+3]=c8[j*4+3]=255; }
    pos=p2; idx=ni; console.log(name.padEnd(12),(m.tris+'').padStart(7),'->',(idx.length/3+'').padStart(7),'tris',uniq,'corners',err.toFixed(4)); all+=idx.length/3;
    const prim=doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(uniq>65535?idx:new Uint16Array(idx)).setBuffer(buf)).setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf)).setAttribute('COLOR_0',doc.createAccessor().setType('VEC4').setArray(w8).setNormalized(true).setBuffer(buf)).setAttribute('COLOR_1',doc.createAccessor().setType('VEC4').setArray(c8).setNormalized(true).setBuffer(buf));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  } else { all+=idx.length/3;
    const prim=doc.createPrimitive().setMaterial(gm).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buf)).setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras({heat:m.heat,lamps:m.lamps}));
  } }
await doc.transform(F.weld(),F.quantize({quantizePosition:14}),F.meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14}));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder}).write(out,doc);
console.log(all,'triangles',(fs.statSync(out).size/1e6).toFixed(2),'MB');

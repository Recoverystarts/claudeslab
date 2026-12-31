// Full-detail island for the film: nothing simplified, light kept in 16 bits. packfilm.mjs DIR OUT.glb
import fs from 'node:fs'; import {Document,NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions'; import * as F from '@gltf-transform/functions'; import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [,,dir,out]=process.argv, meta=JSON.parse(fs.readFileSync(dir+'/meta.json')); const doc=new Document(), buf=doc.createBuffer(), scene=doc.createScene();
const rd=(n,T)=>{const b=fs.readFileSync(`${dir}/${n}`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}; const MAX={warm:2.2,cool:.62,lant:2.2};
const mat=doc.createMaterial('light'), gm=doc.createMaterial('glow'); let all=0; const acc=(t,a,n)=>doc.createAccessor().setType(t).setArray(a).setNormalized(!!n).setBuffer(buf);
for(const [name,m] of Object.entries(meta)){ const pos=rd(name+'.pos',Float32Array); let idx=rd(name+'.idx',Uint32Array);
  if(name==='woods'){ const k=[]; for(let i=0;i<idx.length;i+=3){ const x=(pos[idx[i]*3]+pos[idx[i+1]*3]+pos[idx[i+2]*3])/3, z=(pos[idx[i]*3+2]+pos[idx[i+1]*3+2]+pos[idx[i+2]*3+2])/3; if(Math.hypot(x+3.35,z-2.25)>.62) k.push(idx[i],idx[i+1],idx[i+2]); } idx=new Uint32Array(k); } // the pine that grew through the porch
  all+=idx.length/3;
  const prim=doc.createPrimitive().setIndices(acc('SCALAR',idx)).setAttribute('POSITION',acc('VEC3',pos)); const node=doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)); scene.addChild(node);
  if(name.startsWith('glow_')){ prim.setMaterial(gm); node.setExtras({heat:m.heat,lamps:m.lamps}); continue; } prim.setMaterial(mat); const n=pos.length/3;
  for(const [k,at] of [['warm','COLOR_0'],['cool','COLOR_1'],['lant','COLOR_2']]){ const x=rd(`${name}.${k}`,Float32Array), a=new Uint16Array(n*4); for(let i=0;i<n;i++){ for(let q=0;q<3;q++) a[i*4+q]=Math.round(65535*Math.sqrt(Math.min(1,Math.max(0,x[i*3+q])/MAX[k]))); a[i*4+3]=65535; } prim.setAttribute(at,acc('VEC4',a,true)); } }
await doc.transform(F.quantize({quantizePosition:16,quantizeColor:12}),F.meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16,quantizeColor:12}));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder}).write(out,doc); console.log(all,'triangles',(fs.statSync(out).size/1e6).toFixed(1),'MB');

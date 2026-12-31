import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as F from '@gltf-transform/functions'; import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]); const root=doc.getRoot();
const list=()=>{for(const n of root.listNodes()){const m=n.getMesh(); if(!m)continue; const p=m.listPrimitives()[0]; console.log((n.getName()||'-').padEnd(10),String(p.getIndices()?.getCount()/3|0).padStart(7),'tris',String(p.getAttribute('POSITION').getCount()).padStart(7),'verts',p.listSemantics().join(' '))}};
if(process.argv[4]!=='go'){list();process.exit()}
for(const n of root.listNodes()) if(/^part_/.test(n.getName())||n.getName()==='-') n.dispose();
// Undo the way the sea was holding it at frame 0, so the page can float it itself. The rope sits at the raft's own origin.
import {mat4} from 'gl-matrix';
{ const rope=root.listNodes().find(n=>n.getName()==='rope'); const inv=mat4.invert(mat4.create(),rope.getWorldMatrix());
  for(const n of root.listNodes()) if(n.getMesh()) n.setMatrix(Array.from(mat4.multiply(mat4.create(),inv,n.getWorldMatrix()))); }
await doc.transform(F.prune(),F.dedup());
for(const m of root.listMeshes()) for(const p of m.listPrimitives()){ const t=p.getAttribute('TEXCOORD_0'); if(t)p.setAttribute('TEXCOORD_0',null); }
await doc.transform(F.weld({tolerance:0.00005}));
const keep={log:.24,beam:.24,mast:.25,yard:.45,sail:.42,rope:.62,blanket:.7,crate:.9,paddle:.8,fur:1,hide:.5,face:.6,lantern:.7,cord:1};
for(const n of root.listNodes()){ const m=n.getMesh(); if(!m) continue; const r=keep[n.getName()]??1; if(r<1) for(const p of m.listPrimitives()) F.simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:.004,lockBorder:false}); }
await doc.transform(F.prune(),F.quantize({quantizePosition:14,quantizeNormal:8,quantizeColor:8}),F.meshopt({encoder:MeshoptEncoder,level:'high'}));
list(); await io.write(process.argv[3],doc);

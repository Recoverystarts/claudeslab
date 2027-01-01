"""Measure the light on the island once, so the page only has to show it. bake.py lab.glb OUTDIR"""
import sys,os,json,numpy as np,time,pygltflib
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
g=pygltflib.GLTF2().load(sys.argv[1]); blob=g.binary_blob(); out=sys.argv[2]; os.makedirs(out,exist_ok=True); rng=np.random.default_rng(3)
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
    a=g.accessors[i]; v=g.bufferViews[a.bufferView]; t=CT[a.componentType]; n=NC[a.type]; off=(v.byteOffset or 0)+(a.byteOffset or 0); st=v.byteStride or t().nbytes*n
    if st==t().nbytes*n: x=np.frombuffer(blob,t,a.count*n,off).reshape(-1,n)
    else: x=np.stack([np.frombuffer(blob,t,n,off+k*st) for k in range(a.count)])
    x=x.astype(np.float32) if a.type!='SCALAR' else x.astype(np.int64)
    if a.normalized: x/=np.iinfo(t).max
    return x
def world(n):
    if n.matrix: return np.array(n.matrix,float).reshape(4,4).T
    M=np.eye(4); s=np.array(n.scale or [1,1,1],float); q=np.array(n.rotation or [0,0,0,1],float); x,y,z,w=q
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); M[:3,:3]=R*s; M[:3,3]=n.translation or [0,0,0]; return M
rooms=['coffeehouse','library','lighthouse','familyroom','ember','stories','observatory','doorway','dock','shed','glass']; groups={}; glows={}; k=0
for n in g.nodes:
    if n.mesh is None: continue
    nm=n.name or '-'
    if nm in('sea','stars'): continue
    p=g.meshes[n.mesh].primitives[0]; M=world(n); P=acc(p.attributes.POSITION)@M[:3,:3].T+M[:3,3]; N=acc(p.attributes.NORMAL)@np.linalg.inv(M[:3,:3]); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; I=acc(p.indices).reshape(-1,3)
    if nm=='glow': glows[rooms[k]]=dict(P=P,N=N,I=I,e=np.array(g.materials[p.material].emissiveFactor)); k+=1; continue
    if nm.startswith('part_'): glows['raft']=dict(P=P,N=N,I=I,e=np.array([1,.46,.11])); continue
    C=acc(p.attributes.COLOR_0)[:,:3]; d=dict(P=P,N=N,I=I,C=C)
    if nm in groups: o=groups[nm]; d=dict(P=np.vstack([o['P'],P]),N=np.vstack([o['N'],N]),I=np.vstack([o['I'],I+len(o['P'])]),C=np.vstack([o['C'],C]))
    groups[nm]=d
HEAT=dict(coffeehouse=(2.3,.94,.22),library=(2.3,.94,.22),lighthouse=(2.6,1.55,.62),familyroom=(2.4,.86,.17),ember=(1.25,.20,.022),stories=(2.3,.94,.22),observatory=(2.1,.80,.22),doorway=(1.9,1.12,.46),dock=(2.3,.94,.22),shed=(2.3,.94,.22),glass=(2.35,1.12,.34),raft=(2.3,1.0,.25))
P=np.vstack([d['P'] for d in groups.values()]); N=np.vstack([d['N'] for d in groups.values()]); C=np.vstack([d['C'] for d in groups.values()]); o=0; T=[]; span={}
for nm,d in groups.items(): T.append(d['I']+o); span[nm]=(o,o+len(d['P'])); o+=len(d['P'])
T=np.vstack(T); print({k:len(v['P']) for k,v in groups.items()},len(T),'triangles')
scene=rs.EmbreeScene(); TriangleMesh(scene,P[T].astype(np.float32))
def blocked(o,d,far): return scene.run(o.astype(np.float32),d.astype(np.float32),dists=far.astype(np.float32),query='OCCLUDED')!=-1
def hit(o,d):
    r=scene.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT',output=1); return r['primID'],r['u'],r['v']
O=P+N*.012; V=len(P); warm=np.zeros((V,3)); cool=np.zeros((V,3)); t0=time.time()
# The lamps: every lit pane and bulb, as a few dozen points that shine.
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
for nm,q in glows.items():
    key=np.unique(np.round(q['P']*2000).astype(int),axis=0,return_inverse=True)[1].ravel(); I=q['I']; W=key[I]; n=key.max()+1
    lab=connected_components(coo_matrix((np.ones(len(W)*2),(np.r_[W[:,0],W[:,1]],np.r_[W[:,1],W[:,2]])),shape=(n,n)),directed=False)[1]; part=lab[W[:,0]]
    a,b,c=(q['P'][I[:,j]] for j in range(3)); nn=np.cross(b-a,c-a); A=np.linalg.norm(nn,axis=1)/2; nn/=2*A[:,None]+1e-12; mid=(a+b+c)/3; face=q['N'][I].mean(1); nn*=np.sign((nn*face).sum(1))[:,None]
    pts=[]
    for c_ in np.unique(part):
        m=part==c_; area=A[m].sum(); flat=np.linalg.norm((nn[m]*A[m][:,None]).sum(0))/area>.97
        gain=2.6 if flat else 6.2 if area<.02 else 16 if area<.1 else 3.4
        if nm=='raft': gain=420
        cnt=max(1,min(14,int(np.ceil(area/.055)))) if flat else 1
        if flat:
            pick=rng.choice(np.flatnonzero(m),cnt,p=A[m]/area); uv=rng.random((cnt,2)); uv[uv.sum(1)>1]=1-uv[uv.sum(1)>1]
            x=a[pick]+(b-a)[pick]*uv[:,:1]+(c-a)[pick]*uv[:,1:]
            for j in range(cnt): pts.append((x[j]+nn[pick[j]]*.02,nn[pick[j]],area/cnt*gain,True))
        else: pts.append((mid[m].mean(0),None,area/4*gain,False))
    cen=[]
    for c_ in np.unique(part):
        m=part==c_; w=A[m]; cen.append([*(mid[m]*w[:,None]).sum(0)/w.sum(),float(np.sqrt(w.sum())),*( (nn[m]*w[:,None]).sum(0)/w.sum() )])
    q['cen']=np.array(cen)
    H=np.array(HEAT[nm]); rad=.075 if nm in('dock',) else .05
    if len(pts)>60 : pts=[pts[i] for i in range(len(pts))]
    for x,nr,s,flat in pts:
        d=x-O; r2=(d*d).sum(1); r=np.sqrt(r2); d/=r[:,None]; cv=(d*N).sum(1); w=np.maximum(cv,0)*s/(r2+.004)
        if flat: w*=np.maximum(-(d@nr),0)
        m=np.flatnonzero(w>2e-4)
        if len(m)==0: continue
        far=r[m]-(.012 if flat else .11 if s<.3 or nm=='raft' else .30); ok=far>0; m=m[ok]; far=far[ok]
        vis=~blocked(O[m],d[m],far); warm[m[vis]]+=(w[m[vis],None]*H)
print('lamps',round(time.time()-t0,1),'s')
E_w=warm.copy()
# The moon.
L=np.array([-.50,.74,.46]); L/=np.linalg.norm(L); m=np.flatnonzero(N@L>0)
for j in range(5):
    l=L+rng.normal(size=3)*.02; l/=np.linalg.norm(l); vis=~blocked(O[m],np.tile(l,(len(m),1)),np.full(len(m),60.)); cool[m[vis]]+=np.maximum(N[m[vis]]@l,0)[:,None]*np.array([.17,.25,.46])/5*np.pi*.62
# The sky, and the light that comes off everything else.
K=112; i=np.arange(K)+.5; ph=np.pi*(1+5**.5)*i; y=1-2*i/K; r=np.sqrt(1-y*y); D=np.stack([r*np.cos(ph),y,r*np.sin(ph)],1)
sky=lambda y:np.array([.018,.034,.082])*(1-np.clip(y,0,1)[:,None]**.55)+np.array([.0036,.0088,.029])*np.clip(y,0,1)[:,None]**.55
B_w=C/np.pi*warm; B_c=C/np.pi*cool; dw=4*np.pi/K; add_w=np.zeros((V,3)); add_c=np.zeros((V,3))
for d in D:
    cv=N@d; m=np.flatnonzero(cv>0.02); pid,u,v=hit(O[m],np.tile(d,(len(m),1))); miss=pid<0; w=(cv[m]*dw)[:,None]
    if d[1]>-.05: add_c[m[miss]]+=w[miss]*sky(np.array([d[1]]))*2.2
    else: add_c[m[miss]]+=w[miss]*np.array([.004,.008,.016])
    h=~miss; t=T[pid[h]]; bary=np.stack([1-u[h]-v[h],u[h],v[h]],1)[...,None]
    add_w[m[h]]+=w[h]*(B_w[t]*bary).sum(1); add_c[m[h]]+=w[h]*(B_c[t]*bary).sum(1)
warm+=add_w*1.25; cool+=add_c
print('sky and bounce',round(time.time()-t0,1),'s')
warm=C/np.pi*warm; cool=C/np.pi*cool
meta={}
for nm,(a,b) in span.items():
    d=groups[nm]; f={'pos':P[a:b].astype('<f4'),'idx':d['I'].astype('<u4'),'warm':warm[a:b].astype('<f4'),'cool':cool[a:b].astype('<f4')}
    for k2,v2 in f.items(): v2.tofile(f'{out}/{nm}.{k2}')
    meta[nm]={'verts':b-a,'tris':len(d['I'])}
for nm,q in glows.items(): q['P'].astype('<f4').tofile(f'{out}/glow_{nm}.pos'); q['I'].astype('<u4').tofile(f'{out}/glow_{nm}.idx'); meta['glow_'+nm]={'verts':len(q['P']),'tris':len(q['I']),'heat':HEAT[nm],'lamps':q['cen'].round(3).tolist()}
json.dump(meta,open(out+'/meta.json','w')); print('warm max',np.percentile(warm,[50,90,99,99.9]).round(3),'cool',np.percentile(cool,[50,90,99]).round(3))

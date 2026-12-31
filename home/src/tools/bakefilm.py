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
rooms=['coffeehouse','library','lighthouse','familyroom','ember','stories','observatory','doorway','dock']; groups={}; glows={}; k=0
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
HEAT=dict(coffeehouse=(2.3,.94,.22),library=(2.3,.94,.22),lighthouse=(2.6,1.55,.62),familyroom=(2.4,.86,.17),ember=(1.25,.20,.022),stories=(2.3,.94,.22),observatory=(2.1,.80,.22),doorway=(1.9,1.12,.46),dock=(2.3,.94,.22),raft=(2.3,1.0,.25))
P=np.vstack([d['P'] for d in groups.values()]); N=np.vstack([d['N'] for d in groups.values()]); C=np.vstack([d['C'] for d in groups.values()]); o=0; T=[]; span={}
for nm,d in groups.items(): T.append(d['I']+o); span[nm]=(o,o+len(d['P'])); o+=len(d['P'])
T=np.vstack(T); print({k:len(v['P']) for k,v in groups.items()},len(T),'triangles')
scene=rs.EmbreeScene(); TriangleMesh(scene,P[T].astype(np.float32))
def blocked(o,d,far): return scene.run(o.astype(np.float32),d.astype(np.float32),dists=far.astype(np.float32),query='OCCLUDED')!=-1
def hit(o,d):
    r=scene.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT',output=1); return r['primID'],r['u'],r['v']
t0=time.time()
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
LAMPS=[]
# The lamps: every lit pane and bulb, as a few dozen points that shine.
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
    for q_ in pts: LAMPS.append((nm,H,*q_))

L=np.array([-.50,.74,.46]); L/=np.linalg.norm(L); JIT=[(lambda l:l/np.linalg.norm(l))(L+rng.normal(size=3)*.02) for _ in range(5)]
def direct(P,N):
    O=P+N*.012; w=np.zeros((len(P),3)); g=np.zeros((len(P),3)); c=np.zeros((len(P),3))
    for nm,H,x,nr,s,flat in LAMPS:
        d=x-O; r2=(d*d).sum(1); r=np.sqrt(r2); d/=r[:,None]; e=np.maximum((d*N).sum(1),0)*s/(r2+.004)
        if flat: e*=np.maximum(-(d@nr),0)
        m=np.flatnonzero(e>2e-4)
        if len(m)==0: continue
        far=r[m]-(.012 if flat else .11 if s<.3 or nm=='raft' else .30); ok=far>0; m=m[ok]; far=far[ok]
        vis=~blocked(O[m],d[m],far); (g if nm=='raft' else w)[m[vis]]+=e[m[vis],None]*H
    for l in JIT:
        m=np.flatnonzero(N@l>0); vis=~blocked(O[m],np.tile(l,(len(m),1)),np.full(len(m),60.)); c[m[vis]]+=np.maximum(N[m[vis]]@l,0)[:,None]*np.array([.17,.25,.46])/5*np.pi*.62
    return w,g,c
P0,N0,C0,T0=P,N,C,T
W0,G0,M0=direct(P0,N0); print('first look',round(time.time()-t0,1),'s')
# Where the light changes quickly inside a triangle, cut it in four and measure again.
new={}
for nm,(a_,b_) in span.items():
    P1,N1,C1,I1=P0[a_:b_],N0[a_:b_],C0[a_:b_],groups[nm]['I'].copy(); w1,g1,c1=W0[a_:b_],G0[a_:b_],M0[a_:b_]
    for turn in range(4):
        val=np.sqrt(C1/np.pi*np.maximum(np.maximum(w1,g1),c1*2.2)).max(1); tv=val[I1]; e=np.stack([np.linalg.norm(P1[I1[:,k]]-P1[I1[:,(k+1)%3]],axis=1) for k in range(3)],1).max(1)
        cut=(tv.max(1)-tv.min(1)>.055)&(e>(.016 if nm!='raft' else .008))
        if nm=='raft' and len(I1)>2.2e6 or cut.sum()<50: break
        I2=I1[cut]; E=np.sort(np.concatenate([I2[:,[0,1]],I2[:,[1,2]],I2[:,[2,0]]]),1); key,inv=np.unique(E[:,0]*len(P1)+E[:,1],return_inverse=True); ia,ib=key//len(P1),key%len(P1); base=len(P1); n_=len(I2); mab,mbc,mca=(base+inv[k*n_:(k+1)*n_] for k in range(3))
        Pm=(P1[ia]+P1[ib])/2; Nm=N1[ia]+N1[ib]; Nm/=np.linalg.norm(Nm,axis=1,keepdims=True)+1e-9; Cm=(C1[ia]+C1[ib])/2; wm,gm,cm=direct(Pm,Nm)
        P1=np.vstack([P1,Pm]); N1=np.vstack([N1,Nm]); C1=np.vstack([C1,Cm]); w1=np.vstack([w1,wm]); g1=np.vstack([g1,gm]); c1=np.vstack([c1,cm])
        A,B,D_=I2.T; I1=np.vstack([I1[~cut],np.stack([A,mab,mca],1),np.stack([mab,B,mbc],1),np.stack([mca,mbc,D_],1),np.stack([mab,mbc,mca],1)])
    new[nm]=dict(P=P1,N=N1,C=C1,I=I1,w=w1,g=g1,c=c1); print(nm,len(groups[nm]['I']),'->',len(I1),flush=True)
print('cut finer',round(time.time()-t0,1),'s')
K=112; i=np.arange(K)+.5; ph=np.pi*(1+5**.5)*i; y=1-2*i/K; r=np.sqrt(1-y*y); D=np.stack([r*np.cos(ph),y,r*np.sin(ph)],1); dw=4*np.pi/K
sky=lambda y:np.array([.018,.034,.082])*(1-np.clip(y,0,1)[:,None]**.55)+np.array([.0036,.0088,.029])*np.clip(y,0,1)[:,None]**.55
Bw,Bg,Bc=(C0/np.pi*x for x in(W0,G0,M0)); meta={}
for nm,q in new.items():
    P1,N1,C1=q['P'],q['N'],q['C']; O=P1+N1*.012; aw,ag,ac=(np.zeros((len(P1),3)) for _ in range(3))
    for d in D:
        cv=N1@d; m=np.flatnonzero(cv>.02); pid,u,v=hit(O[m],np.tile(d,(len(m),1))); miss=pid<0; w=(cv[m]*dw)[:,None]
        ac[m[miss]]+=w[miss]*(sky(np.array([d[1]]))*2.2 if d[1]>-.05 else np.array([.004,.008,.016]))
        h=~miss; t_=T0[pid[h]]; bary=np.stack([1-u[h]-v[h],u[h],v[h]],1)[...,None]
        aw[m[h]]+=w[h]*(Bw[t_]*bary).sum(1); ag[m[h]]+=w[h]*(Bg[t_]*bary).sum(1); ac[m[h]]+=w[h]*(Bc[t_]*bary).sum(1)
    warm,lant,cool=(C1/np.pi*x for x in(q['w']+aw*1.25,q['g']+ag*1.25,q['c']+ac))
    f={'pos':P1.astype('<f4'),'idx':q['I'].astype('<u4'),'warm':warm.astype('<f4'),'lant':lant.astype('<f4'),'cool':cool.astype('<f4')}
    for k2,v2 in f.items(): v2.tofile(f'{out}/{nm}.{k2}')
    meta[nm]={'verts':len(P1),'tris':len(q['I'])}; print(nm,'done',round(time.time()-t0,1),'s  lantern max',lant.max().round(2),flush=True)
for nm,q in glows.items(): q['P'].astype('<f4').tofile(f'{out}/glow_{nm}.pos'); q['I'].astype('<u4').tofile(f'{out}/glow_{nm}.idx'); meta['glow_'+nm]={'verts':len(q['P']),'tris':len(q['I']),'heat':HEAT[nm],'lamps':q['cen'].round(3).tolist()}
json.dump(meta,open(out+'/meta.json','w'))
dk=groups['dock']['P']; m=np.hypot(dk[:,0]-.52,dk[:,2]-4.35)<.07; print('sign ground y',round(float(dk[m,1].max()-1.375),4))

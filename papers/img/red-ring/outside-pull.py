import numpy as np
r=np.random.default_rng(1);N=2000000
def sph(n):
    v=r.normal(size=(n,3));return v/np.linalg.norm(v,axis=1)[:,None]
# even shell: low-noise lattice (fibonacci); lumpy: one side 20% heavier. shell radius 1, total mass 1, G=1
i=np.arange(N)+.5;z=1-2*i/N;ph=np.pi*(1+5**.5)*i;q=np.sqrt(1-z*z);S=np.c_[q*np.cos(ph),q*np.sin(ph),z]
def acc(p,w):d=S-p;return (w[:,None]*d/np.linalg.norm(d,axis=1)[:,None]**3).sum(0)
even=np.full(N,1/N);lump=even*(1+.2*S[:,2]);lump2=even*(1+.3*(3*S[:,2]**2-1))
for nm,w in(('even',even),('heavier one side',lump),('heavy at two ends',lump2)):
    for x in((.5,0,0),(0,0,.5),(0,0,-.5)):
        a=acc(np.array(x),w);print(nm,x,'outward pull %.4f'%(a@np.array(x)/.5),a.round(4))
print('one-sided planet same mass, for scale',1/.5**2)

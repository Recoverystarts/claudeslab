import json,math,random
import numpy as np
random.seed(21)
def curve(a,b,bend,n=24):
    a,b=np.array(a,float),np.array(b,float); d=b-a; p=np.array([-d[1],d[0]])*bend; return [(a+d*t+p*math.sin(math.pi*t)*1.0).round(2).tolist() for t in np.linspace(0,1,n)]
main=curve((-46,22),(52,-46),.10); roads=[dict(k='secondary',p=main)]
for (a,b,c) in [((-30,40),(-22,-34),.05),((-12,38),(4,-48),-.05),((8,30),(24,-52),.06),((30,20),(44,-60),-.04),((-48,0),(20,-30),-.06),((-40,-22),(36,-58),.05),((-20,30),(40,6),.05)]: roads.append(dict(k='residential',p=curve(a,b,c)))
creek=curve((-60,-40),(60,-78),-.14)
segs=[(np.array(a),np.array(b)) for r in roads for a,b in zip(r['p'],r['p'][1:])]; cs=[(np.array(a),np.array(b)) for a,b in zip(creek,creek[1:])]
def dist(pt,S):
    m=1e9
    for a,b in S:
        d=b-a; t=np.clip(np.dot(np.array(pt)-a,d)/max(d@d,1e-9),0,1); m=min(m,np.hypot(*(np.array(pt)-a-d*t)))
    return m
H=[];Tr=[]
for r in roads:
    for side in(1,-1):
        d=random.random()*2
        for a,b in zip(r['p'],r['p'][1:]):
            a,b=np.array(a),np.array(b); L=np.hypot(*(b-a)); e=(b-a)/L; nn=np.array([-e[1],e[0]])*side
            while d<L:
                q=a+e*d+nn*(1.9+.35*random.random()); d+=1.9+1.1*random.random()
                if dist(q,segs)<1.45 or dist(q,cs)<3.2 or any((q[0]-h[0])**2+(q[1]-h[1])**2<2.3 for h in H): continue
                H.append([round(float(q[0]),2),round(float(q[1]),2),round(math.atan2(e[1],e[0]),3),round(.8+.35*random.random(),2),round(.95+.5*random.random(),2),random.randint(0,5)])
            d-=L
for _ in range(1500):
    q=(random.uniform(-70,70),random.uniform(-90,48))
    if dist(q,segs)>1.3 and dist(q,cs)>2.2 and all((q[0]-h[0])**2+(q[1]-h[1])**2>1.2 for h in H): Tr.append([round(q[0],2),round(q[1],2),round(.5+.9*random.random(),2)])
i=11; a,b=np.array(main[i]),np.array(main[i+1]); e=(b-a)/np.hypot(*(b-a)); bus=(a+np.array([-e[1],e[0]])*.28).round(3).tolist()+e.round(4).tolist()
json.dump(dict(roads=roads,creek=creek,h=H,t=Tr,bus=bus),open('town.json','w')); print(len(H),len(Tr),bus)

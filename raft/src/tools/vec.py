import json,re,numpy as np,subprocess,sys
d=json.load(open('node_modules/wink-embeddings-sg-100d/wink-embeddings-sg-100d.json'))
print(d.keys()); 
V=d['vectors']; ks=list(V.keys()); print(len(ks),ks[:12],len(V[ks[100]]))
json.dump({'k':ks[:5]},open('/tmp/x','w'))
rank={w:i for i,w in enumerate(ks)}
bank=json.load(open('/home/claude/claudeslab/raft/bank.json'))
from collections import Counter
c=Counter()
for l in bank['lines']:
    t=l['t'].lower().replace('’',"'").replace('‘',"'")
    for w in re.findall(r"[a-z][a-z']*[a-z]|[a-z]",t): c[re.sub(r"'s$|'","",w)]+=1
lab=[w for w in c if w in V]; print('lab words',len(c),'known',len(lab), [w for w,_ in c.most_common(3000) if w not in V][:40])
top=[w for w in ks[:40000] if re.fullmatch('[a-z]{2,14}',w)][:14000]
sel=sorted(set(lab)|set(top),key=lambda w:rank[w]); print('selected',len(sel))
M=np.array([V[w][:100] for w in sel],np.float32)
big=np.array([V[w][:100] for w in ks[:30000]],np.float32)
mu=big.mean(0); B=big-mu; U,S,Vt=np.linalg.svd(B,full_matrices=False)
M=M-mu; M-= (M@Vt[:1].T)@Vt[:1]              # the direction every word shares says nothing
P=Vt[1:33]; Q=M@P.T; Q/=np.linalg.norm(Q,axis=1,keepdims=True)+1e-9
s=127/np.quantile(np.abs(Q),.9995); q=np.clip(np.round(Q*s),-127,127).astype(np.int8)
q.tofile('words.bin'); json.dump({"dim":32,'scale':round(float(1/s),6),'words':sel,'rank':[rank[w] for w in sel]},open('words.json','w'),separators=(',',':'))
Z=Q
def near(w,n=8):
    i=sel.index(w); o=np.argsort(-(Z@Z[i]))[1:n+1]; return [sel[j] for j in o]
print(len(sel))

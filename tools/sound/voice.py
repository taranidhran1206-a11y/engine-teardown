"""Measure each car's voice: how strong every half-order is (on and off the throttle) and how the exhaust and air colour it by frequency.
Fits  level[k,t] = order[k, on/off] + colour[frequency] + loudness[t]  to the tracked recordings."""
import sys,json; sys.path.insert(0,'tools'); import numpy as np, soundfile as sf
from scipy.sparse import coo_matrix,vstack; from scipy.sparse.linalg import lsqr
SRC=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../src/sounds/'); KS=np.arange(1,61)/2; EDGE=np.geomspace(35,11000,42); NB=len(EDGE); PPR=512
EXTRA={'rs3':('c_i5_idle',998)} # a genuine RS 3 idle, too short to have been used before
def frames(cid):
    x,sr=sf.read(f'wav/_{cid}.wav'); x=x if x.ndim==1 else x.mean(1); j=json.load(open(SRC+cid+'.json')); out=scan(x,sr,np.array(j['rpm'])*10.,j['cls'],j['hop'])
    if cid in EXTRA:
        k,rp=EXTRA[cid]; x,sr=sf.read(f'wav/{k}.wav'); x=x if x.ndim==1 else x.mean(1); n=int(len(x)/sr/.02); out+=scan(x,sr,np.full(n,float(rp)),'i'*n,.02)
    return out
def scan(x,sr,R,cls,hop):
    out=[]
    t=0.0; W=8 # revolutions per window
    while True:
        i=int(t/hop)
        if i>=len(R)-2: break
        r=R[i]; T=W*60/max(r,400); a=int((t)/hop); b=int((t+T)/hop)+1
        if b>=len(R)-1: break
        seg=cls[a:b+1]
        if 'x' in seg or R[a:b+1].min()<500: t+=.03; continue
        tt=np.arange(int(t*sr),int((t+T*1.25)*sr)+8)/sr; tt=tt[tt<len(x)/sr-.001]
        rr=np.interp(tt,np.arange(len(R))*hop,R); rev=np.cumsum(rr)/60/sr; best=None
        for q in np.linspace(-.012,.012,9): # polish the tracked speed: the right one makes the harmonics sharpest
            g=np.arange(W*PPR)/PPR/(1+q); 
            if g[-1]>rev[-1]: continue
            y=np.interp(np.interp(g,rev,np.arange(len(rev))),np.arange(len(tt)),x[int(t*sr):int(t*sr)+len(tt)]); F=np.abs(np.fft.rfft(y*np.hanning(len(y))))/len(y)*4
            s=np.sort(F[W//2:W*14])[-14:].sum()
            if best is None or s>best[0]: best=(s,F,q)
        if best:
            F=best[1]; rm=rr[:int(T*sr)].mean()*(1+best[2]); idx=(KS*W).astype(int); top=np.minimum(idx+1,len(F)-1); H=np.sqrt(F[idx-1]**2+F[idx]**2+F[top]**2)/1.225; fl=np.sqrt(np.minimum(F[np.minimum(idx+2,len(F)-1)],F[idx-2])**2+1e-14)
            f=KS*rm/60; ok=(f<sr*.42); u=max(set(seg),key=seg.count); out.append((rm,'u' if u=='u' else 'd',20*np.log10(H+1e-7),20*np.log10(fl+1e-7),ok))
        t+=max(.04,T*.5)
    return out
def fit(cid,show=True):
    fr=frames(cid); K=len(KS); T=len(fr); r=[];c=[];v=[];y=[];n=0; na=2*K
    for t,(rm,u,H,fl,ok) in enumerate(fr):
        for k in range(K):
            f=KS[k]*rm/60
            if not ok[k] or f<EDGE[0]: continue
            snr=H[k]-fl[k]; hk=10*np.log10(max(10**(H[k]/10)-2.2*10**(fl[k]/10),.08*10**(H[k]/10))); w=np.clip((snr-1)/9,.06,1); p=np.interp(f,EDGE,np.arange(NB)); b=min(int(p),NB-2); q=p-b
            for col,val in ((k+(K if u=='d' else 0),1),(na+b,1-q),(na+b+1,q),(na+NB+t,1)): r.append(n);c.append(col);v.append(val*w)
            y.append(hk*w); n+=1
    N=na+NB+T; A=coo_matrix((v,(r,c)),shape=(n,N)); reg=[];ry=[]
    def row(cols,vals,w): reg.append((cols,[a*w for a in vals])); ry.append(0)
    for b in range(1,NB-1): row([na+b-1,na+b,na+b+1],[1,-2,1],6)
    for b in range(NB): row([na+b],[1],.35)
    for k in range(K): row([k],[1],.25); row([K+k],[1],.25); row([k,K+k],[1,-1],1.2)
    rr=[i for i,(cs,_) in enumerate(reg) for _ in cs]; cc=[q for cs,_ in reg for q in cs]; vv=[q for _,vs in reg for q in vs]
    M=vstack([A,coo_matrix((vv,(rr,cc)),shape=(len(reg),N))]).tocsr(); ym=float(np.mean(y)); s=lsqr(M,np.r_[y,ry],iter_lim=400)[0]
    res=A@s-np.array(y); e=float(np.sqrt((res**2).sum()/(np.array(v).reshape(-1,4)[:,0]**2).sum())) if False else float(np.sqrt(np.mean(res**2)))
    on,off,col,g=s[:K],s[K:na],s[na:na+NB],s[na+NB:]; hnr=[]
    for lo,hi in ((60,200),(200,500),(500,1200),(1200,2500),(2500,5000)):
        z=[H[k]-fl[k] for rm,u,H,fl,ok in fr for k in range(K) if ok[k] and lo<=KS[k]*rm/60<hi and (KS[k]*2)%car_n(cid)==0]; hnr.append(round(float(np.median(z)),1) if z else None)
    if show: print(f"{cid:8} {T} frames, misfit {e:.1f} dB, on {sum(f[1]=='u' for f in fr)} off {sum(f[1]=='d' for f in fr)}, HNR by band {hnr}")
    return dict(on=on,off=off,col=col,g=g,rpm=[f[0] for f in fr],hnr=hnr)
CYL=dict(m4=6,gt3=6,f488=8,huracan=10,r34=6,supra=6,mustang=8,wrx=4,rs3=5,s2000=4); car_n=lambda c:CYL[c]
if __name__=='__main__':
    import pickle
    for c in sys.argv[1:]: pickle.dump(fit(c),open(f'wav/v_{c}.pkl','wb'))
def export(path):
    import pickle; out={}
    for c in CYL:
        v=pickle.load(open(f'wav/v_{c}.pkl','rb')); on,off,col=v['on'].copy(),v['off'].copy(),v['col'].copy(); top=max(on.max(),off.max()); on-=top; off-=top
        fmax=min(9000,np.percentile(v['rpm'],90)/60*30); i=int(np.searchsorted(EDGE,min(fmax,5000))); lo=int(np.searchsorted(EDGE,75)); col-=np.mean(col[lo:i])
        for b in range(i,NB): col[b]=min(col[b],col[i-1]-7*np.log2(EDGE[b]/EDGE[i-1])) # past what the recording really holds, just roll off
        for b in range(lo): col[b]=max(col[b],col[lo]-3.5*np.log2(EDGE[lo]/EDGE[b]))         # phones cannot hear the low end: give it back
        col=np.convolve(np.pad(col,1,mode='edge'),[.25,.5,.25],'valid'); h=[x if x is not None else 5 for x in v['hnr']]
        out[c]=dict(on=[round(float(x),1) for x in np.maximum(on,-48)],off=[round(float(x),1) for x in np.maximum(off,-48)],col=[round(float(x),1) for x in np.clip(col,-16,16)],hnr=h)
    for o in out.values():
        for q in ('on','off'): o[q][0]=min(o[q][0],-14.); o[q][1]=min(o[q][1],-10.) # half and first order are mostly wind and handling noise
    json.dump(out,open(path,'w'),separators=(',',':')); print('wrote',path,len(json.dumps(out)))

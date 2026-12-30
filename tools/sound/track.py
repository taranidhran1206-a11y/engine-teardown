"""Recover engine speed from a recording: score every rpm by the energy on its firing harmonics, then find the smoothest strong path."""
import numpy as np, sys
sys.path.insert(0,'tools')
from spec import load
from scipy.ndimage import maximum_filter1d, uniform_filter1d
HOP=0.02
def track(k,t0,t1,cyl,lo,hi,anchor=None,maxrate=9000,win=4096,orders=None):
    x,sr=load(k); s=x[int(t0*sr):int(t1*sr)]; hop=int(HOP*sr); n=1+(len(s)-1)//hop; pad=np.pad(s,(win//2,win))
    w=np.hanning(win); nf=win*4; T=np.arange(n)*HOP
    S=np.abs(np.fft.rfft(np.stack([pad[i*hop:i*hop+win]*w for i in range(n)]),nf)); L=np.log(S+1e-6*S.max()); L=L-uniform_filter1d(L,160,axis=1); L=np.clip(L,-1,3)
    rpm=np.exp(np.arange(np.log(lo),np.log(hi),0.004)); df=sr/nf; sc=np.zeros((n,len(rpm)))
    H=orders or [(cyl/2*h,1.0/h**0.35) for h in (1,2,3,4,5,6)]+[(cyl/2*(h-0.5),-0.35) for h in (1,2,3)]
    for o,wt in H:
        f=rpm/60*o/df; ok=f<S.shape[1]-2; i=f[ok].astype(int); fr=f[ok]-i; v=np.zeros((n,len(rpm))); v[:,ok]=L[:,i]*(1-fr)+L[:,i+1]*fr; sc+=wt*v
    # Viterbi with a limit on how fast an engine can change speed
    step=np.log(1+maxrate*HOP/rpm)/0.004; R=int(np.clip(np.max(step),2,40)); cost=np.full((n,len(rpm)),-1e9); back=np.zeros((n,len(rpm)),int)
    cost[0]=sc[0]
    if anchor: cost[0]=np.where(abs(np.log(rpm/anchor))<0.12,sc[0]+3,-1e6)
    off=np.arange(-R,R+1)
    for t in range(1,n):
        P=np.stack([np.roll(cost[t-1],d) for d in off]); 
        for j,d in enumerate(off):
            if d>0: P[j,:d]=-1e9
            elif d<0: P[j,d:]=-1e9
        P-=0.05*np.abs(off)[:,None]; P[np.abs(off)[:,None]>step[None,:]+1]=-1e9
        b=P.argmax(0); cost[t]=P[b,np.arange(len(rpm))]+sc[t]; back[t]=np.arange(len(rpm))-off[b]
    p=[int(cost[-1].argmax())]
    for t in range(n-1,0,-1): p.append(back[t][p[-1]])
    p=np.array(p[::-1]); return T+t0,uniform_filter1d(rpm[p],5),sc[np.arange(n),p]/sum(w for _,w in H if w>0)
def show(jobs,out,fmax=1000):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from scipy.signal import spectrogram
    fig,ax=plt.subplots(len(jobs),1,figsize=(17,3.3*len(jobs)),squeeze=False)
    for a,(k,t0,t1,cyl,lo,hi,kw) in zip(ax[:,0],jobs):
        t,r,q=track(k,t0,t1,cyl,lo,hi,**kw); x,sr=load(k); f,tt,S=spectrogram(x[int(t0*sr):int(t1*sr)],sr,nperseg=4096,noverlap=3072); m=f<fmax; D=10*np.log10(S[m]+1e-12)
        a.pcolormesh(tt+t0,f[m],D,vmin=np.percentile(D,40),vmax=np.percentile(D,99.7),cmap='gray_r',shading='auto'); a.plot(t,r/60*cyl/2,'r',lw=1); a.plot(t,r/60*cyl,'c',lw=.6); a.set_xlim(t0,t1); a.set_ylim(0,fmax); a.xaxis.set_major_locator(plt.MaxNLocator(24)); a2=a.twinx(); a2.plot(t,uniform_filter1d(q,15),'b',lw=.5); a2.set_ylim(-.5,4)
        a.set_title(f'{k} {t0}-{t1}s  rpm {r.min():.0f}..{r.max():.0f}  confidence {np.median(q):.2f}',fontsize=9); print(k,t0,t1,'rpm',int(r.min()),int(r.max()),'conf',round(float(np.median(q)),2))
    plt.tight_layout(); plt.savefig(out,dpi=60); plt.close()

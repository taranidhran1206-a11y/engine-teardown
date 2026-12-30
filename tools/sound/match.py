"""Real recording against the new voice along the same engine speeds: spectrograms, and how far apart their tone colour is."""
import sys,json,subprocess; sys.path.insert(0,'tools'); import numpy as np, soundfile as sf
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from flut import flutter
SRC=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../src/sounds/')
def bands(x,sr):
    n=4096; h=1024; w=np.hanning(n); F=np.abs(np.fft.rfft(np.stack([x[i:i+n]*w for i in range(0,len(x)-n,h)])))**2; f=np.fft.rfftfreq(n,1/sr); ed=np.geomspace(60,6000,21)
    B=np.stack([10*np.log10(F[:,(f>=a)&(f<b)].mean(1)+1e-10) if ((f>=a)&(f<b)).any() else np.full(len(F),np.nan) for a,b in zip(ed,ed[1:])],1); return B,10*np.log10(F[:,(f>30)&(f<1600)]+1e-9),f[(f>30)&(f<1600)]
def one(c,ax=None,mode='stock'):
    j=json.load(open(SRC+c+'.json')); a,b=j['clip']; b=min(b,a+9); x,sr=sf.read(f'wav/_{c}.wav'); x=(x if x.ndim==1 else x.mean(1))[int(a*sr):int(b*sr)]; i0,i1=int(a/j['hop']),int(b/j['hop'])
    ld=np.array([{'u':1.,'d':0.,'i':.05,'x':.5}[q] for q in j['cls'][i0:i1]]); ld=np.convolve(np.pad(ld,4,mode='edge'),np.ones(9)/9,'valid'); json.dump(dict(dt=j['hop'],rpm=[r*10. for r in j['rpm'][i0:i1]],load=ld.tolist()),open(f'st_{c}.json','w'))
    msg=subprocess.run(['node','tools/sweep.mjs',c,f'st_{c}.json',f'nv_{c}.f32',mode],capture_output=True,text=True); y=np.fromfile(f'nv_{c}.f32','<f4').astype(float); n=min(len(x),len(y)); x=x[:n]; y=y[:n]
    A,Sa,f=bands(x,sr); B,Sb,_=bands(y,sr); A=A-np.nanmean(A,1,keepdims=True); B=B-np.nanmean(B,1,keepdims=True); d=float(np.sqrt(np.nanmean((A-B)**2))); m=np.nanmean(A-B,0)
    print(f'{c:8} tone distance {d:.1f} dB | bias by band '+' '.join(f'{v:+.0f}' for v in m)+' | '+msg.stdout.strip()[-60:]+msg.stderr[:200])
    if ax is not None:
        for q,(S,t) in enumerate(((Sa,'REAL recording'),(Sb,'NEW sound'))): ax[q].imshow(S.T,origin='lower',aspect='auto',extent=[0,n/sr,f[0],f[-1]],cmap='magma',vmin=np.percentile(S,35),vmax=np.percentile(S,99.7)); ax[q].set_title(f'{c} {t}',fontsize=9)
if __name__=='__main__':
    cs=sys.argv[2:]; fig,ax=plt.subplots(len(cs),2,figsize=(15,3.1*len(cs)),squeeze=False)
    for i,c in enumerate(cs): one(c,ax[i])
    plt.tight_layout(); plt.savefig(sys.argv[1],dpi=65)

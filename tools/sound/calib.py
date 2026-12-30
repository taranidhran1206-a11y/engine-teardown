"""Nudge each car's colour curve until the new voice has the same balance as its recording, using full-throttle moments only."""
import sys,json,subprocess; sys.path.insert(0,'tools'); import numpy as np, soundfile as sf
from match import bands; from voice import EDGE
SRC=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../src/'); ED=np.geomspace(60,6000,21); MID=np.sqrt(ED[:-1]*ED[1:])
def real(c):
    j=json.load(open(SRC+f'sounds/{c}.json')); x,sr=sf.read(f'wav/_{c}.wav'); x=x if x.ndim==1 else x.mean(1); R=np.array(j['rpm'])*10.; cl=np.array(list(j['cls'])); lim={'supra':3000}.get(c,0) or np.percentile(R[cl!='x'],55)
    keep=(cl=='u')&(R>=min(lim,np.percentile(R[cl=='u'],40))); i=0; seg=[] # the longest runs on the throttle
    while i<len(R):
        if keep[i]:
            k=i
            while k<len(R) and keep[k]: k+=1
            if (k-i)*j['hop']>.35: seg.append((i,k))
            i=k
        else: i+=1
    seg=sorted(seg,key=lambda s:s[0]-s[1])[:4]; return j,x,sr,R,seg
def run(c):
    j,x,sr,R,seg=real(c); h=j['hop']; log=[]
    for it in range(3):
        A=[];B=[]
        for n,(a,b) in enumerate(seg):
            b=min(b,a+int(4/h)); json.dump(dict(dt=h,rpm=R[a:b].tolist(),load=[1.]*(b-a)),open(f'cal_{c}.json','w')); subprocess.run(['node','tools/sweep.mjs',c,f'cal_{c}.json',f'cal_{c}.f32'],check=True,capture_output=True); y=np.fromfile(f'cal_{c}.f32','<f4').astype(float); xx=x[int(a*h*sr):int(b*h*sr)]
            for z,o in ((xx,A),(y,B)): q=bands(z,sr)[0]; o.append(q-np.nanmean(q[:,4:15],1,keepdims=True))
        d=np.nanmedian(np.concatenate(A),0)-np.nanmedian(np.concatenate(B),0); log.append(float(np.sqrt(np.nanmean(d[2:]**2))))
        if it==2: break
        d=np.nan_to_num(d); d=np.convolve(np.pad(d,1,mode='edge'),[.25,.5,.25],'valid'); d[:2]=np.maximum(d[:2],-2); V=json.load(open(SRC+'voices.json')); col=np.array(V[c]['col']); add=np.interp(np.log(EDGE),np.log(MID),d); add=np.clip(add,-6,9)*.8
        V=json.load(open(SRC+'voices.json')); V[c]['col']=[round(float(v),1) for v in np.clip(col+add,-22,18)]; json.dump(V,open(SRC+'voices.json','w'),separators=(',',':'))
    print(c,'balance error',' -> '.join(f'{v:.1f}' for v in log),'dB')
for c in sys.argv[1:]: run(c)

"""How spiky is the sound between firings? Peakiness of the loudness envelope above 800 Hz, and of the whole wave, at matching engine speeds."""
import sys,json,subprocess,os; sys.path.insert(0,'tools'); import numpy as np, soundfile as sf
from scipy.signal import butter,sosfiltfilt,hilbert
SRC=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../src/sounds/')
def peaky(x,sr):
    b=butter(4,[800,4500],'bandpass',fs=sr,output='sos'); e=np.abs(hilbert(sosfiltfilt(b,x)))**2; o=[];c=[]
    for i in range(0,len(x)-int(.25*sr),int(.125*sr)):
        s=e[i:i+int(.25*sr)]; o.append((s**2).mean()/s.mean()**2); w=x[i:i+int(.25*sr)]; c.append(((w-w.mean())**4).mean()/w.var()**2)
    return np.median(o),np.median(c)
def groups(c):
    j=json.load(open(SRC+c+'.json')); x,sr=sf.read(f'wav/_{c}.wav'); x=x if x.ndim==1 else x.mean(1); R=np.array(j['rpm'])*10.; cl=j['cls']; G={}
    i=0
    while i<len(R)-15:
        q=set(cl[i:i+15])
        if len(q)==1 and 'x' not in q: r=R[i:i+15].mean(); G.setdefault('idle' if r<1500 else 'low' if r<3500 else 'high',[]).append((i,r,q.pop())); i+=15
        else: i+=1
    return j,x,sr,G
if __name__=='__main__':
    sm=sys.argv[1].split(','); T={}
    for c in sys.argv[2:]:
        j,x,sr,G=groups(c)
        for g,l in G.items():
            l=l[::max(1,len(l)//6)][:6]; a=[peaky(x[int(i*.02*sr):int((i+15)*.02*sr)],sr) for i,_,_ in l]; row=[f'{np.median([q[0] for q in a]):.2f}/{np.median([q[1] for q in a]):.2f}']
            for s in sm:
                b=[]
                rp=[];ld=[]
                for i,r,u in l: rp+=[r]*3; ld+=[1. if u=='u' else 0.]*3
                json.dump(dict(dt=.15,rpm=rp+rp[-1:],load=ld+ld[-1:]),open(f'sp_{c}.json','w')); subprocess.run(['node','tools/sweep.mjs',c,f'sp_{c}.json',f'sp_{c}.f32'],env=dict(os.environ,SMEAR=s),check=True,capture_output=True); y=np.fromfile(f'sp_{c}.f32','<f4').astype(float); b=[peaky(y[int(k*.45*44100):int((k*.45+.3)*44100)],44100) for k in range(len(l))]; row.append(f'{np.median([q[0] for q in b]):.2f}/{np.median([q[1] for q in b]):.2f}')
            print(c.ljust(8),g.ljust(5),'real',row[0],'| new at smear',' '.join(f'{s}: {v}' for s,v in zip(sm,row[1:])))

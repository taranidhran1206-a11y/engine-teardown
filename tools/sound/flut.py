"""How steady is a sound that should be steady? Loudness flutter and tone-colour flutter between 2 and 20 Hz, in dB."""
import sys,json; sys.path.insert(0,'tools'); import numpy as np
def flutter(x,sr):
    n=int(.05*sr); h=int(.0125*sr); w=np.hanning(n); F=np.abs(np.fft.rfft(np.stack([x[i:i+n]*w for i in range(0,len(x)-n,h)])))**2; f=np.fft.rfftfreq(n,1/sr)
    ed=[60,150,300,600,1200,2400,4800]; B=np.stack([10*np.log10(F[:,(f>=a)&(f<b)].sum(1)+1e-9) for a,b in zip(ed,ed[1:])],1); L=10*np.log10(F[:,(f>=60)&(f<4800)].sum(1)+1e-9)
    def mod(y): y=y-y.mean(); Y=np.fft.rfft(y*np.hanning(len(y)))/len(y)*2*1.63; q=np.fft.rfftfreq(len(y),h/sr); return float(np.sqrt((np.abs(Y[(q>=2)&(q<=20)])**2).sum()/2))
    return mod(L),float(np.mean([mod(B[:,i]) for i in range(B.shape[1])]))
def cap(p,a,b):
    x=np.frombuffer(open(p+'.pcm','rb').read(),'<i2')/32768; j=json.load(open(p+'.json')); return x[int(a*j['sr']):int(b*j['sr'])],j['sr']
if __name__=='__main__':
    for a in sys.argv[1:]:
        k,t0,t1=a.split(':')
        if k.startswith('wav/'):
            import soundfile as sf; x,sr=sf.read(k+'.wav'); x=x if x.ndim==1 else x.mean(1); x=x[int(float(t0)*sr):int(float(t1)*sr)]
        else: x,sr=cap(k,float(t0),float(t1))
        l,b=flutter(x,sr); print(f'{a:34} loudness flutter {l:.2f} dB   tone flutter {b:.2f} dB')

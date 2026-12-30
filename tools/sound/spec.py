import sys,subprocess,os,numpy as np,imageio_ffmpeg
from scipy.signal import spectrogram
import soundfile as sf, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
F=imageio_ffmpeg.get_ffmpeg_exe()
def load(k):
    w=f'wav/{k}.wav'
    if not os.path.exists(w): subprocess.run([F,'-v','error','-y','-i',f'raw/{k}.opus','-ac','1','-ar','24000',w],check=True)
    return sf.read(w)
def draw(k,t0=0,t1=None,fmax=1200,rows=1,out=None):
    x,sr=load(k); t1=min(t1 or len(x)/sr,len(x)/sr); span=(t1-t0)/rows
    fig,ax=plt.subplots(rows,1,figsize=(17,3.2*rows),squeeze=False)
    for r in range(rows):
        a=t0+r*span; s=x[int(a*sr):int((a+span)*sr)]
        f,t,S=spectrogram(s,sr,nperseg=4096,noverlap=4096-1024 if span<80 else 2048); m=f<fmax; D=10*np.log10(S[m]+1e-12); D-=np.median(D,axis=1,keepdims=True)*0.5
        ax[r,0].pcolormesh(t+a,f[m],D,vmin=np.percentile(D,35),vmax=np.percentile(D,99.6),cmap='magma',shading='auto'); ax[r,0].set_xlim(a,a+span); ax[r,0].set_ylabel('Hz'); ax[r,0].xaxis.set_major_locator(plt.MaxNLocator(25)); ax[r,0].grid(alpha=.15)
    ax[0,0].set_title(f'{k}  {len(x)/sr:.0f}s'); plt.tight_layout(); plt.savefig(out or f'spec/{k}.png',dpi=60); plt.close()
if __name__=='__main__':
    for a in sys.argv[1:]:
        p=a.split(':'); draw(p[0],float(p[1]) if len(p)>1 else 0,float(p[2]) if len(p)>2 else None,float(p[3]) if len(p)>3 else 1200,int(p[4]) if len(p)>4 else 1)

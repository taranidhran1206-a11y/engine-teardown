"""Cut the chosen stretches out of the original files, join them into one MP3 per car, and write the engine-speed map the page plays from."""
import sys,json,os,subprocess; sys.path.insert(0,'tools')
import numpy as np, soundfile as sf, imageio_ffmpeg
from track import track,HOP
from scipy.ndimage import uniform_filter1d
from cfg import CARS
F=imageio_ffmpeg.get_ffmpeg_exe(); APP=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../..'); SR=44100
I6=[(1.5,1),(3,1),(4.5,.6),(6,.8),(9,.4)]
def full(k):
    w=f'wav/{k}_full.wav'
    if not os.path.exists(w): subprocess.run([F,'-v','error','-y','-i',f'raw/{k}.opus','-ac','2','-ar',str(SR),w],check=True)
    return sf.read(w)[0]
OWN={'r_flat6':('Porsche idle','victormalloy','https://freesound.org/people/victormalloy/sounds/113216/','CC0','https://creativecommons.org/publicdomain/zero/1.0/'),
 'c_i4hi_hi':('2002 Honda F20C','Tyler Riddle','https://commons.wikimedia.org/wiki/File:2002-Honda-F20C.ogg','CC BY 3.0','https://creativecommons.org/licenses/by/3.0/'),
 'c_i6t_rev':('Toyota Supra on a chassis dyno','editboy23','https://freesound.org/people/editboy23/sounds/496171/','CC0','https://creativecommons.org/publicdomain/zero/1.0/')}
def credit(k):
    """Title, author, source page and licence for one recording."""
    if k in OWN: t,b,p,l,u=OWN[k]; return dict(title=t,by=b,page=p,license=l,licenseUrl=u,**(dict(changed='Trimmed, held at one speed and converted') if k.startswith('c_') else {}))
    if k.startswith('o_'):
        import re,html,glob
        f=OCS[k]
        for h in glob.glob('web/c_*.html'):
            s=open(h,errors='replace').read()
            for o in re.finditer(re.escape('../../sounds/'+f),s): # the credit sits on the same play button as the file
                a=re.search(r'&quot;[^"]*?source: [^"]*',s[o.end():o.end()+900]); m=a and re.search(r'^"(.+), [^,"]+" by (.+), (CC[^(]+?) \((\S+?)\), via Open Car Sound Library, source: (\S+)',html.unescape(a.group(0)))
                if m: return dict(title=m[1],by=re.sub(r'\s*\(YouTube\)','',re.sub(r'\s+',' ',m[2])),page=m[5],license=m[3],licenseUrl=m[4])
        raise SystemExit('no credit for '+k)
    m=json.load(open('cands.json'))[k]; return dict(title=m['title'].replace('.opus','').split(' - engine')[0],by=m['artist'].replace('(YouTube)','').strip(),page=m['page'],license=m['lic'],licenseUrl=m['licurl'])
OCS={a:b for a,b in (l.split() for f in ('ocs/pick.tsv','ocs/pick2.tsv') for l in open(f))}; OCS['o_mach']='ford-mustang-mach-1-2021-ab8fec-cold-start.mp3'
def build(cid,check=True):
    c=CARS[cid]; aud=[]; rpm=[]; cls=[]; g=[]; marks=[]; at=0
    st=c.get('start'); segs=c['segs']+([dict(st,cls='x',pts=st['pts'])] if st else [])
    for s in segs:
        x=full(s['k'])[int(s['t0']*SR):int(s['t1']*SR)].copy(); n=int((s['t1']-s['t0'])/HOP); x=x[:int(n*HOP*SR)]
        if 'pts' in s: r=np.interp(np.arange(n)*HOP+s['t0'],*zip(*s['pts']))
        elif 'rpm' in s: r=np.full(n,float(s['rpm']))
        else:
            t,r,q=track(s['k'],s['t0'],s['t1'],s['cyl'],s['lo'],s['hi'],anchor=s.get('anchor'),orders=s.get('orders'),maxrate=s.get('maxrate',9000)); r=np.interp(np.arange(n)*HOP,t-s['t0'],r)
        for a,b,v in s.get('fix',[]):
            i,j=int((a-s['t0'])/HOP),int((b-s['t0'])/HOP); r[i:j]=v; w=8; r[max(0,i-w):i]=np.linspace(r[max(0,i-w)],v,i-max(0,i-w)); e=min(len(r),j+w); r[j:e]=np.linspace(v,r[e-1],e-j) if e>j else r[j:e]
        d=np.gradient(uniform_filter1d(r,9),HOP); rel=d/np.maximum(r,1)
        k=np.where(rel<-0.12,'d','u'); k[(r<c['idle']*1.35)&(abs(rel)<0.25)]='i'
        if s.get('cls'): k[:]=s['cls']
        for a,b in s.get('skip',[]): k[max(0,int((a-s['t0'])/HOP)):int((b-s['t0'])/HOP)+1]='x'
        lvl=np.sqrt(uniform_filter1d((x.mean(1)**2),int(.12*SR))[(np.arange(n)*HOP*SR).astype(int)]+1e-9)
        want=0.11*(0.55+0.45*np.clip(r/c['limit'],0,1)); gg=np.clip(want/uniform_filter1d(lvl,7),0.15,8)
        e=int(.012*SR); x[:e]*=np.linspace(0,1,e)[:,None]; x[-e:]*=np.linspace(1,0,e)[:,None]; k[:1]='x'; k[-2:]='x'
        peak=np.abs(x).max(); aud.append(x/peak*0.92); g.append(gg*peak/0.92); rpm.append(r); cls.append(k); marks.append((at*HOP,(at+n)*HOP)); at+=n
    X=np.concatenate(aud); R=np.concatenate(rpm); K=np.concatenate(cls); G=np.concatenate(g)
    os.makedirs(f'{APP}/public/audio',exist_ok=True); os.makedirs(f'{APP}/src/sounds',exist_ok=True); sf.write(f'wav/_{cid}.wav',X,SR); o=f'{APP}/public/audio/{cid}.mp3'
    subprocess.run([F,'-v','error','-y','-i',f'wav/_{cid}.wav','-c:a','libmp3lame','-b:a','160k','-map_metadata','-1','-id3v2_version','3','-metadata',f"comment=Engine recordings under CC BY 3.0 or CC0, credits on the page",o],check=True)
    cr=list({c['page']+c['title']:c for c in (credit(key) for key in dict.fromkeys(s['k'] for s in segs))}.values())
    ci=c.get('clip',[0]); clip=[round(marks[ci[0]][0]+.02,2),round(marks[ci[-1]][1]-.05,2)]
    json.dump(dict(idle=int(round(np.median(R[K=='i'])/10)*10) if (K=='i').any() else 0,**(dict(start=[round(marks[-1][0]+.01,2),round(marks[-1][1]-.03,2),round(st['catch']-st['t0'],2),st.get('crank',0)]) if st else {}),dur=round(at*HOP,2),hop=HOP,rpm=[int(round(v/10)) for v in R],cls=''.join(K),gain=[int(round(v*100)) for v in G],clip=clip,note=c.get('note',''),credits=cr),open(f'{APP}/src/sounds/{cid}.json','w'),separators=(',',':'),ensure_ascii=False)
    u=R[K=='u']; dd=R[K=='d']; ii=R[K=='i']; f=lambda a:f'{a.min():.0f}-{a.max():.0f} ({len(a)*HOP:.1f}s)' if len(a) else 'none'
    print(f"{cid}: {at*HOP:.1f}s {os.path.getsize(o)//1024}KB | on power {f(u)} | overrun {f(dd)} | idle {f(ii)} | clip {clip}")
    if check: plot(cid,c)
def plot(cid,c):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from scipy.signal import spectrogram; from spec import load
    segs=[s for s in c['segs'] if 'rpm' not in s]; fig,ax=plt.subplots(len(segs),1,figsize=(17,3.4*len(segs)),squeeze=False)
    for a,s in zip(ax[:,0],segs):
        t,r,q=track(s['k'],s['t0'],s['t1'],s['cyl'],s['lo'],s['hi'],anchor=s.get('anchor'),orders=s.get('orders'),maxrate=s.get('maxrate',9000)); x,sr=load(s['k']); fm=min(1100,s['hi']/60*s['cyl']/2*1.6); f,tt,S=spectrogram(x[int(s['t0']*sr):int(s['t1']*sr)],sr,nperseg=3072,noverlap=2560,nfft=8192); m=f<fm; D=10*np.log10(S[m]+1e-12); D-=D.max(0)
        a.pcolormesh(tt+s['t0'],f[m],D,vmin=-34,vmax=0,cmap='gray_r',shading='auto'); a.plot(t,r/60*s['cyl']/2,'r',lw=1.1); a.plot(t,r/60*s['cyl']/4,'c',lw=.7); a.set_ylim(0,fm); a.set_xlim(s['t0'],s['t1']); a.xaxis.set_major_locator(plt.MaxNLocator(26)); a.set_title(f"{cid} {s['k']} firing line in red, {r.min():.0f}-{r.max():.0f} rpm",fontsize=9)
    plt.tight_layout(); plt.savefig(f'spec/chk_{cid}.png',dpi=60); plt.close()
if __name__=='__main__':
    for c in sys.argv[1:]: build(c)

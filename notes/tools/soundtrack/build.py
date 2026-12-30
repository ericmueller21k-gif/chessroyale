"""Whole tracks from the pieces: python3 build.py [id ...] -> masters/*.wav (16-bit 44.1), lengths and levels in tracks.json"""
import sys,os,json,subprocess,wave,re,numpy as np
S="/tmp/claude-0/s/926828309554/scratchpad/"; H=S+"ho/"; O=S+"masters/"; SR=48000; PAD=SR//2
os.makedirs(O,exist_ok=True)
TARGET=-16.0
def rd(p):
    w=wave.open(p); assert w.getframerate()==SR and w.getnchannels()==2,p
    return np.frombuffer(w.readframes(w.getnframes()),"<i2").reshape(-1,2).T/32768
def loop(b,f=None):
    x=rd(f"{H}{b}/{f or b+'-loop'}.wav"); return x[:,PAD:-PAD]
def intro(b,f=None): return rd(f"{H}{b}/{f or b+'-intro'}.wav")
def fade(x,secs,hold=0.0):
    """The start of the next pass, going down to nothing on a smooth curve."""
    k=int(secs*SR); y=x[:,:k].copy(); t=np.linspace(0,1,k); return y*np.cos(np.pi/2*t)**2
def lay(parts):
    """parts: (start sample, audio), summed."""
    n=max(a+x.shape[1] for a,x in parts); y=np.zeros((2,n))
    for a,x in parts: y[:,a:a+x.shape[1]]+=x
    return y
def song(b,secs,passes=1,intro_s=0.0,f=12.0):
    l=loop(b); at=0; parts=[]
    if intro_s: parts.append((0,intro(b))); at=round(intro_s*SR)
    for _ in range(passes): parts.append((at,l)); at+=l.shape[1]
    parts.append((at,fade(l,f))); return lay(parts)
def town():
    t=loop("town","town-loop"); a=rd(H+"town/town-solo-a.wav"); b=rd(H+"town/town-solo-b.wav")
    L=t.shape[1]; q=round(37.209313*SR); bar=round(4*60/129*SR); four=4*bar
    p=[(0,t),(L,a),(L+q,t[:,:four].copy()),(L+q+four,b),(L+2*q+four,fade(t,14))]
    e=int(.02*SR); p[2][1][:,-e:]*=np.linspace(1,0,e)
    return lay(p)
def boss():
    r="recluse"; i2=intro(r,"recluse-phase2-intro"); l2=loop(r,"recluse-phase2-loop"); bt=intro(r,"recluse-beaten-intro"); h=loop(r,"recluse-house-loop")
    i3=intro(r,"recluse-phase3-intro"); l3=loop(r,"recluse-phase3-loop")
    T=json.load(open(H+"recluse/themes.json"))["themes"]
    at=0;p=[]
    p.append((at,i2)); at+=i2.shape[1]
    # The first fight once through, up to where its build comes round again; there the book lands.
    cut=round(T["recluse-phase2"]["marks"]["buildAgain"]*SR); c=l2[:,:cut].copy(); p.append((at,c)); at+=cut
    e=int(.03*SR); c[:,-e:]*=np.linspace(1,0,e)
    p.append((at,bt)); at+=bt.shape[1]
    k=round(30*SR); m=h[:,:k].copy(); e=int(.6*SR); m[:,-e:]*=np.linspace(1,0,e); p.append((at,m)); at+=k
    p.append((at,i3)); at+=i3.shape[1]
    p.append((at,l3)); at+=l3.shape[1]; p.append((at,fade(l3,12)))
    return lay(p)
def house():
    h=loop("recluse","recluse-house-loop"); return np.concatenate([h,h,fade(h,12)],1)
def stranger():
    b=subprocess.run(["ffmpeg","-v","error","-i","/home/user/chessroyale/packages/app/public/music/stranger-loop.mp3","-f","f32le","-ac","2","-ar",str(SR),"-"],capture_output=True).stdout
    x=np.frombuffer(b,"<f4").reshape(-1,2).T.astype(float); l=x[:,PAD:PAD+160*SR]; return np.concatenate([l,fade(l,14)],1)
I=lambda b:json.load(open(f"{H}{b}/themes.json"))["themes"][b]["introSeconds"]
B={"town":town,"hidden-boss-prelude":house,"hidden-boss":boss,"stranger":stranger}
for b in "grex bigboy hollow folio zebra sawyer timber moo clown gingerbread alfil dash gardener pig tiger chandy hopper smudgy birdie santa bramble dungeon-holiday tower".split():
    B[b]=(lambda b:lambda:song(b,0,1,I(b)))(b)
def write(p,y,rate):
    with wave.open(p,"wb") as w: w.setnchannels(2);w.setsampwidth(2);w.setframerate(rate);w.writeframes((np.clip(y,-1,1).T*32767).astype("<i2").tobytes())
def measure(p):
    e=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",p,"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr.rsplit("Summary:",1)[1]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS",e)[1]),float(re.search(r"Peak:\s+(-?[\d.]+) dBFS",e)[1])
def main(ids):
    for b in ids:
        x=B[b]()
        # Trim what's near silent at the very front (under -60 dB of full scale), leave 10 ms; a 5 ms ramp so it can't click.
        a=np.max(np.abs(x),0); i=max(0,int(np.argmax(a>10**(-60/20)))-SR//100); x=x[:,i:]; k=SR//200; x[:,:k]*=np.linspace(0,1,k)
        raw=O+b+".f32"; x.T.astype("<f4").tofile(raw); g=0.0; p=O+b+".wav"
        for n in range(4):
            subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i",raw,"-af",f"volume={g}dB,aresample=176400:filter_size=64,alimiter=limit=0.86:level=false:attack=1:release=60:latency=1,aresample=44100:filter_size=64:osf=s16:dither_method=triangular","-c:a","pcm_s16le",p],check=True)
            l,t=measure(p)
            if abs(l-TARGET)<=.05: break
            g+=TARGET-l
        os.remove(raw)
        w=wave.open(p); s=w.getnframes()/w.getframerate()
        json.dump(dict(id=b,seconds=round(s,2),lufs=l,truePeak=t,gain=round(g,2),front=round(i/SR,3)),open(O+b+".json","w"))
        print(f"{b:22} {int(s//60)}:{s%60:04.1f}  {l} LUFS  TP {t}  gain {g:+.2f}  front trimmed {i/SR:.3f}s",flush=True)
if __name__=="__main__": main(sys.argv[1:] or list(B))

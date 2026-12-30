# At each join, how big the jump between neighbouring samples is against the loudest jumps around it (0.4 s each side); and front/end levels.
import sys,json,wave,numpy as np
S="/tmp/claude-0/s/926828309554/scratchpad/"
T=lambda b:json.load(open(f"{S}ho/{b}/themes.json"))["themes"]
def rd(b):
    w=wave.open(f"{S}masters/{b}.wav"); return np.frombuffer(w.readframes(w.getnframes()),"<i2").reshape(-1,2).astype(float)/32768
def look(b,js,fr):
    x=rd(b); d=np.abs(np.diff(x,axis=0)).max(1); out=[]
    for j in js:
        k=int(round((j-fr)*44100)); near=d[max(0,k-25):k+25].max(); a=np.r_[d[max(0,k-17640):max(0,k-60)],d[k+60:k+17640]]
        out.append(f"{j:.1f}s {near:.3f}/{a.max():.3f}{' <<<' if near>a.max() else ''}")
    rms=lambda y:20*np.log10(np.sqrt((y**2).mean())+1e-9)
    m=np.abs(x).max(1); first=np.argmax(m>.003)/44100
    print(f"{b:20} first sound {first:.3f}s  last 0.1s {rms(x[-4410:]):.0f} dB  last sample {m[-1]:.4f}  joins: {'; '.join(out)}")
import os
for f in sorted(os.listdir(S+"masters")):
    if not f.endswith(".json"): continue
    m=json.load(open(S+"masters/"+f)); b=m["id"]
    try:
        if b=="stranger": js=[160.0]
        elif b=="town": q=37.209313; bar=16/129*15; L=m["seconds"]-14-2*q-16*60/129+m["front"]; js=[L,L+q,L+q+16*60/129,L+2*q+16*60/129]
        elif b.startswith("hidden"):
            t=T("recluse"); h=t["recluse-house"]["loopSeconds"]
            if "prelude" in b: js=[h,2*h]
            else:
                a=t["recluse-phase2"]["introSeconds"]; c=a+t["recluse-phase2"]["marks"]["buildAgain"]; e=c+t["recluse-beaten"]["introSeconds"]; g=e+30; i=g+t["recluse-phase3"]["introSeconds"]; js=[a,c,e,g,i,i+t["recluse-phase3"]["loopSeconds"]]
        else: t=T(b)[b]; i=t["introSeconds"]; js=([i] if i else [])+[i+t["loopSeconds"]]
        look(b,js,m["front"])
    except Exception as e: print(b,"??",repr(e))

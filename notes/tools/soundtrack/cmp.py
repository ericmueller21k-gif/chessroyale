import sys,os,json,subprocess,numpy as np,wave
G="/home/user/chessroyale/packages/app/public/music/"; H="/tmp/claude-0/s/926828309554/scratchpad/ho/"
def dec(p):
    b=subprocess.run(["ffmpeg","-v","error","-i",p,"-f","f32le","-ac","2","-ar","48000","-"],capture_output=True).stdout
    return np.frombuffer(b,"<f4").reshape(-1,2).astype(float)
for b in sorted(os.listdir(H)):
    d=H+b
    if not os.path.isdir(d): continue
    for f in sorted(os.listdir(d)):
        if not f.endswith(".mp3"): continue
        if not os.path.exists(G+f): print(f,"no such game file"); continue
        x,y=dec(d+"/"+f),dec(G+f)
        same=open(d+"/"+f,"rb").read()==open(G+f,"rb").read()
        if same: print(f"{f:28} identical bytes"); continue
        n=min(len(x),len(y)); a,c=x[:n].ravel(),y[:n].ravel()
        g=a@c/(a@a); r=c-g*a
        print(f"{f:28} len {len(x)/48000:.3f} vs {len(y)/48000:.3f}  gain {20*np.log10(abs(g)+1e-12):+.2f} dB  residual {10*np.log10((r@r)/(c@c)):.1f} dB")

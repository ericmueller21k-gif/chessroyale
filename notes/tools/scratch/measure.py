import wave,sys,numpy as np
D="/tmp/claude-0/s/881837694579/scratchpad/mumble/"
def aw(f):
    f=np.maximum(f,1); r=(12194**2*f**4)/((f**2+20.6**2)*np.sqrt((f**2+107.7**2)*(f**2+737.9**2))*(f**2+12194**2)); return r*1.2589
for n in ("narrator-before","narrator-new"):
    w=wave.open(D+n+".wav"); x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768; R=w.getframerate()
    ps=[];ls=[]
    for i in range(0,len(x)-2048,1024):
        y=x[i:i+2048]
        if np.sqrt((y**2).mean())<.03: continue
        a=np.correlate(y,y,'full')[2047:]; lo,hi=R//1000,R//100
        k=lo+np.argmax(a[lo:hi]>0.9*a[lo:hi].max()); 
        while k+1<hi and a[k+1]>a[k]: k+=1
        ps.append(R/k); sp=np.abs(np.fft.rfft(y*np.hanning(2048)))*aw(np.fft.rfftfreq(2048,1/R)); ls.append((sp**2).sum())
    print(n,"median pitch",round(np.median(ps)),"10-90%",np.percentile(ps,[10,90]).round(),"A-level dB",round(10*np.log10(np.mean(ls)),1),"peak",abs(x).max().round(2),"sec",round(len(x)/R,1))

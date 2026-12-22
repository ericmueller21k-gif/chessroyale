import subprocess as sp
F="/usr/share/fonts/opentype/inter/Inter-Bold.otf"; S="stills/"
def cap(t,sub="",w=False):
    if w: return cap(t,sub).replace("x=(w-tw)/2:y=h-92","x=1115-tw/2:y=170").replace("x=(w-tw)/2:y=h-42","x=1115-tw/2:y=225").replace("fontsize=24","fontsize=20").replace("fontsize=40","fontsize=34")
    a=f"drawtext=fontfile={F}:text='{t}':fontsize=40:fontcolor=white:borderw=4:bordercolor=black:x=(w-tw)/2:y=h-92"
    return a+(f",drawtext=fontfile={F}:text='{sub}':fontsize=24:fontcolor=0xe8c060:borderw=3:bordercolor=black:x=(w-tw)/2:y=h-42" if sub else "")
big="crop=324:312:0:0,scale=iw*2:ih*2:flags=neighbor,pad=1280:720:(ow-iw)/2:0:0x15121b"
wide="scale=1280:720:flags=lanczos"
segs=[
 ("gifs/appear.gif",big,1.05,("The God Queen",""),[("appear",0.05)]),
 ("gifs/idle.gif",big,2.4,("The God Queen","calm, and very sure of herself"),[]),
 ("clips/strike-laptop.gif",wide,5.6,("Strike","three cuts of light"),[("cutIn",0.13),("slash",3.55),("slash",4.03),("slash",4.5),("hit",4.55)]),
 ("clips/move-laptop.gif","trim=0.4,setpts=PTS-STARTPTS,"+wide,4.9,("Play move","her light carries the piece"),[("cutIn",0.13),("bolt",3.4)]),
 ("clips/cant-laptop.gif",wide,1.6,("No charges left",""),[("cant",0.2)]),
 ("gifs/lastStand.gif",big,10.4,("Last Stand","she takes 25 hits for your team"),[("lastCrash",0.25),("cutIn",0.86),("lastSlashes",5.25),("lastGrunt1",5.33),("lastGrunt2",6.05),("lastGrunt1",6.77),("lastGroan",7.85)]),
]
inp=[];fc=[];cues=[];t=0
for i,(g,vf,L,c,q) in enumerate(segs):
    inp+=["-i",S+g]
    fc.append(f"[{i}:v]{vf},fps=30,tpad=stop_mode=clone:stop_duration=8,trim=0:{L},setpts=PTS-STARTPTS,{cap(*c,vf.endswith(wide))},format=yuv420p,setsar=1[v{i}]")
    cues+=[(s,t+a) for s,a in q]; t+=L
k=len(segs)
for j,(s,a) in enumerate(cues):
    inp+=["-i",f"snd/{s}.wav"]; fc.append(f"[{k+j}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(a*1000)}:all=1[a{j}]")
fc.append("".join(f"[v{i}]" for i in range(k))+f"concat=n={k}:v=1[v]")
fc.append("".join(f"[a{j}]" for j in range(len(cues)))+f"amix=inputs={len(cues)}:normalize=0:duration=longest,volume=1.2,alimiter=limit=0.9,apad=whole_dur={t},atrim=0:{t}[a]")
sp.run(["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(fc),"-map","[v]","-map","[a]","-c:v","libx264","-crf","18","-preset","medium","-c:a","aac","-b:a","160k","-movflags","+faststart","god-queen.mp4"],check=True)

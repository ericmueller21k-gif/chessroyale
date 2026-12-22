import json,sys
from PIL import Image
o=sys.argv[1]; names=json.load(open(o+".json")); raw=open(o+".raw","rb").read(); W,H=108,104; N=W*H*4
ims={n:Image.frombytes("RGBA",(W,H),raw[i*N:(i+1)*N]).crop((22,30,104,104)) for i,n in enumerate(names)}
want=sys.argv[2].split(","); S=int(sys.argv[3]) if len(sys.argv)>3 else 8
w,h=82,74; out=Image.new("RGB",(len(want)*w*S,h*S+h*2+8),"#1c1f27")
for i,n in enumerate(want):
    a=ims[n]; b=a.resize((w*S,h*S),0); out.paste(b,(i*w*S,0),b)
    for k,(z,bg) in enumerate(((1,"#ecdcc0"),(1,"#a97b52"),(2,"#ecdcc0"),(2,"#a97b52"))):
        x=i*w*S+[0,84,170,336][k]; t=Image.new("RGB",(w*z,h*z),bg); c=a.resize((w*z,h*z),0); t.paste(c,(0,0),c); out.paste(t,(x,h*S+4))
out.save(o+".png")

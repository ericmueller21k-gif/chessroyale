import json
from PIL import Image, ImageDraw, ImageFont
S="/tmp/claude-0/s/939280573047/scratchpad/q2/o"; n=json.load(open(S+".json")); r=open(S+".raw","rb").read(); N=108*104*4
im=lambda k:Image.frombytes("RGBA",(108,104),r[n.index(k)*N:(n.index(k)+1)*N])
D="/usr/share/fonts/truetype/dejavu/DejaVuSans"; F=lambda s,b=0:ImageFont.truetype(D+("-Bold" if b else "")+".ttf",s)
T={"A":("Long straight golden hair","Blue skirt split in front, white cape"),"B":("Auburn hair on the wind","White gown slit over one armored leg, blue cape"),"C":("Raven hair to her hips","Full leg armor, white cape lined in blue")}
cw=720; o=Image.new("RGB",(24+3*(cw+24),1010),"#14161b"); d=ImageDraw.Draw(o)
d.text((28,18),"The God Queen: three new standing looks",font=F(30,1),fill="#fff")
for i,k in enumerate("ABC"):
    x=24+i*(cw+24); y=72; d.rounded_rectangle((x,y,x+cw,y+850),16,fill="#1c1f27")
    d.text((x+20,y+14),k,font=F(34,1),fill="#f2c14e"); d.text((x+66,y+16),T[k][0],font=F(18,1),fill="#fff"); d.text((x+66,y+40),T[k][1],font=F(16),fill="#b9bfcc")
    for j,(q,l) in enumerate(((k,"Primary"),(k+"2","Secondary"))):
        a=im(q).crop((20,30,106,104)).resize((344,296),0); o.paste(a,(x+14+j*350,y+74),a); d.text((x+14+j*350+172,y+376),l,font=F(17),fill="#b9bfcc",anchor="ma")
    for z,yy,lab in ((2,y+440,"Board size, on a sharp screen"),(1,y+738,"Board size, pixel for pixel")):
        d.text((x+20,yy-24),lab,font=F(15),fill="#8b93a7")
        for row,flip in enumerate((0,1)):
            if z==1: ox,oy=x+20+row*(4*60+24),yy+16
            else: ox,oy=x+20,yy+row*126+10
            q=60*z; step=q if z==1 else q+0
            for c in range(4):
                col=("#ecdcc0","#a97b52")[(c+flip)%2]; d.rectangle((ox+c*q,oy,ox+c*q+q-1,oy+q-1),fill=col)
            who=[k,k+"2","king","reina"]
            for c,w in enumerate(who):
                a=im(w); a=a.resize((108*z,104*z),0); o.paste(a,(ox+c*q-34*z,oy-40*z),a)
d.text((28,950),"On each strip: Primary, Secondary, the God King, Reina. Same height as the God King, her feet and sword hand on his spots.",font=F(17),fill="#b9bfcc")
o.save("/tmp/claude-0/s/939280573047/scratchpad/q2/three-looks-2.png"); print(o.size)

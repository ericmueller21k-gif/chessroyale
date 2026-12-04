from PIL import Image, ImageDraw, ImageFont
R='/tmp/claude-0/s/853659198456/scratchpad/stills/raw/'; F='/tmp/claude-0/s/853659198456/scratchpad/final/'
B=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
N=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 28)
CAP=[('Hint, option A', 'The bosses\' white speech bubble, over your pawn'),
     ('Hint, option B', 'The town cards\' dark look, over your pawn'),
     ('Zoom at the farthest step', 'The minus is greyed and can\'t be pressed'),
     ('Zoom at the closest step', 'The plus is greyed and can\'t be pressed')]
NAMES=['hint-a','hint-b','zoom-farthest','zoom-closest']
def panel(im, cap, w):
    H=110; out=Image.new('RGB',(w, im.height+H),'#14151a'); d=ImageDraw.Draw(out)
    d.text((18,14),cap[0],font=B,fill='#ffffff'); d.text((18,62),cap[1],font=N,fill='#c9ccd3')
    out.paste(im,(0,H)); return out
def sheet(name, scheme, cols, scale=1.0):
    ims=[Image.open(f'{R}{name}-{scheme}-{n}.png').convert('RGB') for n in NAMES]
    if scale!=1.0: ims=[im.resize((round(im.width*scale), round(im.height*scale)), Image.LANCZOS) for im in ims]
    w=max(ims[0].width, 760); ps=[]
    for im,cap in zip(ims,CAP):
        if im.width<w:
            pad=Image.new('RGB',(w,im.height),'#14151a'); pad.paste(im,((w-im.width)//2,0)); im=pad
        ps.append(panel(im,cap,w))
    G=24; rows=(len(ps)+cols-1)//cols
    out=Image.new('RGB',(cols*w+(cols+1)*G, rows*ps[0].height+(rows+1)*G),'#000000')
    for i,p in enumerate(ps): out.paste(p,(G+(i%cols)*(w+G), G+(i//cols)*(p.height+G)))
    out.save(f'{F}{name}-{scheme}.png', optimize=True); print(name, scheme, out.size)
for s in ['light','dark']:
    sheet('phone-390', s, 4); sheet('phone-320', s, 4); sheet('computer-1440', s, 2, 0.5)
# The close-up: the corner before and after, a phone (320 px wide, 2x) and a computer (2x).
def crop(path, box, z=1):
    im=Image.open(path).convert('RGB').crop(box)
    return im.resize((im.width*z, im.height*z), Image.LANCZOS) if z!=1 else im
P=(640-340, 1136-340, 640, 1136)
C=((1019-60)*2, (796-60)*2, (1019+87+14)*2, 900*2)
cells=[('Phone, before', '27 px controls, one half dark', crop(R+'before-320.png', P)),
       ('Phone, after', '44 px controls, same places', crop(R+'phone-320-light-hint-a.png', P)),
       ('Phone, farthest', 'The minus greyed', crop(R+'phone-320-light-zoom-farthest.png', P)),
       ('Phone, closest', 'The plus greyed', crop(R+'phone-320-light-zoom-closest.png', P)),
       ('Computer, after', 'Still 27 px for a mouse', crop(R+'computer-1440-light-hint-a.png', C)),
       ('Computer, farthest', 'The minus greyed', crop(R+'computer-1440-light-zoom-farthest.png', C)),
       ('Computer, closest', 'The plus greyed', crop(R+'computer-1440-light-zoom-closest.png', C))]
w=560; ps=[]
for a,b,im in cells:
    pad=Image.new('RGB',(w,340),'#14151a'); pad.paste(im,((w-im.width)//2,(340-im.height)//2)); ps.append(panel(pad,(a,b),w))
G=24; cols=4
out=Image.new('RGB',(cols*w+(cols+1)*G, 2*ps[0].height+3*G),'#000000')
for i,p in enumerate(ps): out.paste(p,(G+(i%cols)*(w+G), G+(i//cols)*(p.height+G)))
out.save(F+'controls-close-up.png', optimize=True); print(out.size)

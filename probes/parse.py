import sys, re, json, gzip, io, math, zstandard
src, out, cap = sys.argv[1], sys.argv[2], int(sys.argv[3])
mv = re.compile(r'\d+\.+ (\S+?)[?!]* \{ (?:\[%eval ([^\]]+)\] )?\[%clk (\d+):(\d+):(\d+)\] \}')
def wp(e):
    if e is None: return None
    if e.startswith('#'): return 0.0 if '-' in e else 100.0
    return 50 + 50*(2/(1+math.exp(-0.368208*float(e)))-1)
dctx = zstandard.ZstdDecompressor()
n=0; h={}
with open(src,'rb') as f, gzip.open(out,'wt') as o:
    rd = dctx.stream_reader(f, read_across_frames=True)
    def lines():
        buf=b''
        while True:
            try: ch=rd.read(1<<22)
            except zstandard.ZstdError as e:
                print('stream end', e, file=sys.stderr); return
            if not ch: return
            buf+=ch
            parts=buf.split(b'\n'); buf=parts.pop()
            for p in parts: yield p.decode('utf-8','replace')+'\n'
    try:
        for line in lines():
            if line.startswith('['):
                k,_,v = line[1:-2].partition(' "'); h[k]=v.rstrip('"'); continue
            if not line.startswith('1.'): 
                if line.strip()=='' : continue
                h={}; continue
            hh=h; h={}
            if 'Blitz' not in hh.get('Event','') or 'clk' not in line: continue
            try: base,inc = map(int, hh['TimeControl'].split('+'))
            except: continue
            ms = mv.findall(line)
            if len(ms) < 40: continue
            sides=[[],[]]; prevclk=[base,base]; prevdest=None; prevcap=False; prevw=wp('0.2') if ms[0][1] else None
            for i,(san,ev,H,M,S) in enumerate(ms):
                c=int(H)*3600+int(M)*60+int(S); s=i&1
                t=prevclk[s]-c+inc
                w=wp(ev) if ev else None
                loss=None
                if w is not None and prevw is not None:
                    loss = (prevw-w) if s==0 else (w-prevw)
                dest = re.sub(r'[+#]|=.','',san)[-2:]
                iscap='x' in san
                recap = 1 if (iscap and prevcap and dest==prevdest) else 0
                if i>=16: sides[s].append([t, None if loss is None else round(loss,1), recap, prevclk[s]])
                prevclk[s]=c; prevdest=dest; prevcap=iscap; prevw=w
            for s,(u,rt) in enumerate((('White','WhiteElo'),('Black','BlackElo'))):
                try: el=int(hh[rt]); oe=int(hh['BlackElo' if s==0 else 'WhiteElo'])
                except: continue
                res=hh.get('Result','')
                sc = 0.5 if res=='1/2-1/2' else (1 if (res=='1-0')==(s==0) else 0)
                o.write(json.dumps([hh[u].lower(), el, oe, sc, base, inc, 1 if ms[0][1] else 0, sides[s]], separators=(',',':'))+'\n')
            n+=1
            if n>=cap: break
    except zstandard.ZstdError as e:
        print('stream end', e, file=sys.stderr)
print('games', n)

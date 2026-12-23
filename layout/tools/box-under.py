"""box-under.py <watch-tutorial folder> [part]: what the narrator's box lies on at each line, by step, with the sizes it happens at. Buttons, choices, clocks, bubbles and words; the left menu and the move list's words are left out."""
import json,glob,sys,os,collections,re
MENU={'Main menu','Handbook','Chess Town','Boss Battle','Play with friends','Ladder','Events','Daily Quests','Shop & crates','Profile','Settings','Moves','No moves yet.'}
part=sys.argv[2] if len(sys.argv)>2 else '*'; A=collections.OrderedDict()
for f in sorted(glob.glob(f'{sys.argv[1]}/tut-{part}--*.json')):
    p,size,th=os.path.basename(f)[4:-5].split('--'); s=size.rsplit('-',1)[1]
    for r in json.load(open(f))['rows']:
        for u in r.get('under') or []:
            if '.fd-menu-item' in u or '.timer-fill' in u: continue
            A.setdefault((p,r.get('n',0),r['step'],re.sub(r' \d+%$','',u)),[]).append(f"{s}:{u.rsplit(' ',1)[1]}")
        w=[x for x in r.get('box_on_words') or [] if x not in MENU and not re.fullmatch(r'\d+(\.|…)|[KQRBN]?[a-h]?x?[a-h]\d[+#]?',x)]
        if w: A.setdefault((p,r.get('n',0),r['step'],'words '+' | '.join(w)),[]).append(s)
for (p,n,st,u),v in sorted(A.items(),key=lambda k:k[0][:2]): print(p,n,st,u[:130],'@',' '.join(v))

import json,re,html,os,hashlib
exec(open('heldpick.py').read().split("flags={")[0].replace("print(len(pick)","pass;(len(pick)"))
skip={'16c0cf29':'exam','330d58db':'exam','970aa84c':'exam','fce1a337':'exam','94a4bab6':'key','8a189930':'key','0db6e231':'key','38e89eac':'key','6aae16d2':'key','cd101d27':'key'}
out='notes/notes/messages/'; os.makedirs(out,exist_ok=True)
days={}; idx=[]; n=0
for i,(t,h,b) in sorted(pick.items(),key=lambda x:x[1][0]):
    if i[:8] in skip or 'cross-session-message' not in b: continue
    m=re.search(r'from(?:-name|_name)?="([^"]*)"',b); who=m.group(1) if m else ''
    b=re.sub(r'^.*?do not reach it\.\s*','',b,count=1,flags=re.S); b=re.sub(r'\s*</cross-session-message>.*$','',b,flags=re.S)
    b=re.sub(r'(?m)^ {4}','',b).strip()
    first=next((l.strip(' #*') for l in b.split('\n') if l.strip()),'')[:150]
    d=t[:10]; days.setdefault(d,[]).append(f"<!-- {i} -->\n# {t[11:16]}Z · {who}\n\n{b}\n"); idx.append((d,t[11:16],i[:8],first)); n+=1
for d,l in days.items():
    buf=[];k=1;size=0
    for x in l:
        if size+len(x)>300000 and buf: open(f'{out}{d}-{k}.md','w').write('\n---\n\n'.join(buf)); k+=1;buf=[];size=0
        buf.append(x);size+=len(x)
    open(f'{out}{d}-{k}.md','w').write('\n---\n\n'.join(buf))
with open(out+'README.md','w') as f:
    f.write("# Helpers' messages to the director\n\nSaved here so nothing lives only on a machine that gets wiped (Eric, Jan 1). They hold findings, numbers, designs and patches, word for word. Each is found by its id in the day's file. What they say was true when written; newer pages in `notes/anticheat/` win.\n\nNot here: the exam's hidden kinds of engine user (the builders read this folder, and the exam has to surprise them) and the messages that carry keys.\n\n| Day | Time | Id | Starts with |\n|---|---|---|---|\n")
    for d,t,i,x in idx: f.write(f"| {d} | {t} | {i} | {x.replace('|','/')} |\n")
print(n,len(days))

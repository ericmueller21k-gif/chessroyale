# What the numbers flag, one line each: python3 layout/tools/report.py <out> [screen]
import json,glob,sys,collections
out=sys.argv[1]; only=sys.argv[2] if len(sys.argv)>2 else None
g=collections.OrderedDict()
for f in sorted(glob.glob(out+"/*--*.json")):
    d=json.load(open(f)); s,z=d.get("screen"),d.get("size")
    if not z or (only and s!=only): continue
    w=d.get("watch") or {}
    if "error" in w: g.setdefault((s,"ERR "+w["error"][:80]),[]).append(z); continue
    p=d.get("page") or {}
    if p.get("scrollX",0)>0: g.setdefault((s,"sideways scroll"),[]).append("%s %dpx"%(z,p["scrollX"]))
    for c in d.get("cut") or []: g.setdefault((s,"cut "+c["el"]+" past "+c["past"]),[]).append(z)
    for c in w.get("covered",[]): g.setdefault((s,"covered '%s' by %s"%(c["label"],c["by"])),[]).append(z)
    for c in w.get("spill",[]): g.setdefault((s,"spill %s '%s' %s"%(c["el"][:50],c["text"][:30],c.get("over") or ("cut" if c.get("cut") else "window"))),[]).append(z)
    for c in w.get("clash",[]): g.setdefault((s,"clash '%s' x '%s'"%(c["a"][:25],c["b"][:25])),[]).append(z)
    for c in w.get("small",[]):
        if min(c["box"]["w"],c["box"]["h"])<26: g.setdefault((s,"small '%s' %s"%(c["label"],c["el"][:40])),[]).append("%s %dx%d"%(z,c["box"]["w"],c["box"]["h"]))
short=lambda z:z.rsplit("-",1)[0] if "x" in z.rsplit("-",1)[-1] else z
for (s,k),v in g.items(): print(s,"|",k,"|",len(v),", ".join(v)[:150])

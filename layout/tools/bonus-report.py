"""What watch-bonus saw: python3 bonus-report.py <folder>. Each stop's card, its room under it and what's wrong; and whether the stage or its head changed place between the first card and the end."""
import json, sys, glob
for f in sorted(glob.glob(sys.argv[1] + "/bonus--*.json")):
    d = json.load(open(f)); fr = d.get("frames") or []; places = sorted({(tuple(x["stages"] or []), tuple(x["head"] or [])) for x in fr})
    print("==", f.split("bonus--")[1][:-5], d["errors"][:2] or "", "stage and head places:", places if len(places) > 1 else "one")
    for n, a in d["at"].items():
        if a.get("none"): print("  ", n, "NO CARD"); continue
        flags = a["bad"] + [b for b in a["btn"] if "OFF" in b or "UNDER" in b] + (["scrolls " + str(a["scrolls"])] if a["scrolls"] else []) + (["card over the head's words"] if a["overHead"] else []) + (["item off its picture by %s" % a["itemOff"]] if (a["itemOff"] or 0) > 2 else [])
        print("  ", n, "box", a["box"], "spare", a["spare"], "pic", a["pic"], flags or "ok")

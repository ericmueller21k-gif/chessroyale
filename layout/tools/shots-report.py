"""What the tools that use shots.ts flagged: python3 layout/tools/shots-report.py <folder> [part of a picture's name]. One line per thing, with the sizes it shows at."""
import glob, json, sys
from collections import OrderedDict
seen = OrderedDict()
short = lambda f: f.split("--")[-1][:-5].rsplit("-", 1)[0]
for f in sorted(glob.glob(sys.argv[1] + "/shots-*--*.json")):
    j = json.load(open(f))
    for e in j["errors"]: seen.setdefault(("ERROR", e[:200]), []).append(short(f))
    for n, s in j["shots"].items():
        if len(sys.argv) > 2 and sys.argv[2] not in n: continue
        add = lambda k: seen.setdefault((n, k), []).append(short(f)) if short(f) not in seen.get((n, k), []) else None
        for x in s.get("spill", []): add(f"{'cut' if x.get('cut') else 'spill'} \"{x['text'][:46]}\" {x['el'][:40]} {x.get('over', '')}")
        for x in s.get("clash", []): add(f"text on text \"{x['a'][:28]}\" / \"{x['b'][:28]}\"")
        for x in s.get("covered", []): add(f"button \"{x['label'][:28]}\" under {x['by'][:44]}")
        for x in (s.get("small", []) if "-v" in sys.argv else []): add(f"small button \"{x['label'][:28]}\" {x['box']['w']}x{x['box']['h']}")
        for x in s.get("past", []): add(f"past the window: {x}")
        if s.get("scroll", [0, 0])[0] > 1: add(f"scrolls sideways {s['scroll'][0]}")
        if s.get("scroll", [0, 0])[1] > 1: add(f"page scrolls {s['scroll'][1]}")
last = None
for (n, k), sizes in seen.items():
    if n != last: print(n); last = n
    print(f"    {k}  [{', '.join(sizes)}]")

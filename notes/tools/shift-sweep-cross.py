import json, glob, os, re, collections, sys
d = sys.argv[1]
NOISE = re.compile(r"timer-fill|vote-pawn|vote-layer|vote-zone|vote-label|vote-card-count|vote-card-fill|vote-banner|vote-tags|avatar|svg|speech|bubble|fight-banner|power-moment|pg-layer|pg-shadow|boss-intro|boss-loading|you-pawn|fd-pawn|dv-st-|crowd-mark|crowd-count|fx-sprite|mv-row|mv-list|fd-hop|reveal|kc-|fb-|pu-dot|round-score|poll-result|confetti|toast|fd-seat|es-|sprite|bs-fig|canvas")
agg = collections.defaultdict(lambda: {"sizes": set(), "ex": None, "screens": set()})
for f in sorted(glob.glob(d + "/*--*.json")):
    if os.path.basename(f).startswith("dump-"): continue
    screen, size = os.path.basename(f)[:-5].split("--")
    for s in json.load(open(f)):
        if s["seg"] == "start": continue
        for m in s["moved"]:
            if m["parentMoved"] or m["anim"] or NOISE.search(m["path"]): continue
            if m["n"] < 10: continue
            k = (s["seg"], " > ".join(m["path"].split(" > ")[-3:]))
            a = agg[k]; a["sizes"].add(size)
            b = m["boxes"]
            dx = max(abs(x["box"][i] - b[0]["box"][i]) for x in b for i in range(4))
            if a["ex"] is None or dx > a["ex"][0]:
                a["ex"] = (dx, size, " | ".join(f"{x['moment']}:{','.join(str(round(v)) for v in x['box'])}" for x in b[:4]))
for (seg, path), a in sorted(agg.items(), key=lambda kv: (kv[0][0], -len(kv[1]["sizes"]))):
    print(f"[{seg}] {path[-110:]}\n    sizes={len(a['sizes'])} {','.join(sorted(a['sizes']))}\n    max {a['ex'][0]:.0f}px @{a['ex'][1]}: {a['ex'][2][:330]}")

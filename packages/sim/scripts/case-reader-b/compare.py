"""Every reader on the same held-out cases at the same honest rate. python3 compare.py <held dirs> name=<model.pt|trees.txt> ... [--rate 0.01]
Bars are set on real players as they were (variant 0); every other honest kind is then a row of its own."""
import argparse
import numpy as np
import torch
from model import ENGINE, STORIES, Cases, Reader, odds

a = argparse.ArgumentParser(); a.add_argument("held"); a.add_argument("readers", nargs="*"); a.add_argument("--rate", type=float, default=0.01); a.add_argument("--threads", type=int, default=4)
o = a.parse_args(); torch.set_num_threads(o.threads)
COUNTS = (5, 10, 30)
data = Cases(o.held.split(",")); quiet = Cases(o.held.split(","), False)
idx = [i for i, r in enumerate(data.rows) if r["games"] >= 5]
v = np.array([data.rows[i]["v"] for i in idx])
people = [data.rows[i]["id"] for i in idx]
truth = {n: np.array([0 if data.rows[i]["story"] in ENGINE and not data.parts[data.rows[i]["part"]]["e"][data.rows[i]["move"] : data.rows[i]["move"] + data.parts[data.rows[i]["part"]]["s"][data.rows[i]["start"] + min(n, data.rows[i]["games"])]].any() else data.rows[i]["story"] for i in idx]) for n in COUNTS}
scores = {}
if "today" in data.rows[0]: scores["today"] = {n: np.array([data.rows[i]["today"][k] for i in idx]) for k, n in enumerate(COUNTS)}
for r in o.readers:
    name, file = r.split("=")
    if file.endswith(".txt"):
        import lightgbm as lgb
        from trees import summary
        m = lgb.Booster(model_file=file); d = quiet if "quiet" in name else data
        scores[name] = {n: m.predict(np.array([summary(d, i, 0, n)[0] for i in idx]), raw_score=True) for n in COUNTS}
        continue
    m = torch.load(file); net = Reader(m["see"], m["d"]); net.load_state_dict(m["state"]); net.eval(); d = data if m["timing"] else quiet
    with torch.no_grad():
        scores[name] = {n: torch.cat([odds(net(d.batch([(i, 0, n) for i in idx[k : k + 64]])[0])[0]) for k in range(0, len(idx), 64)]).numpy() for n in COUNTS}
kind = np.array([data.rows[i]["kind"] for i in idx]); load = np.array([data.rows[i].get("weight", 1) for i in idx])
level = np.array([data.rows[i].get("level", 0) for i in idx]); tags = [data.rows[i].get("tags", []) for i in idx]; rng = np.random.default_rng(3)
for n in COUNTS:
    y = truth[n]; real = (v == 0) & (load > 0); eng = np.isin(y, ENGINE)
    print(f"\n{n} games: bars at {1000 * o.rate:.0f} per 1,000 of {real.sum()} real players")
    names = list(scores); print(f"{'':24s} {'cases':>5s} " + " ".join(f"{x:>8s}" for x in names))
    hit = {x: scores[x][n] > np.quantile(scores[x][n][real], 1 - o.rate) for x in names}
    rows = [("honest: " + k, (kind == k) & ~eng) for k in sorted(set(kind[~eng]))] + [("engine: " + k, (kind == k) & eng) for k in sorted(set(kind[eng]))] + [("engine: all", eng)]
    rows += [("real people: " + t, np.array([t in x for x in tags]) & (v == 0)) for t in sorted({t for x in tags for t in x})]
    rows += [(f"real people: level {a} up", (v == 0) & (level >= a) & (level < b)) for a, b in ((0, 1400), (1400, 1800), (1800, 2200), (2200, 9999))]
    rows += [(f"engine users: level {a} up", eng & (level >= a) & (level < b)) for a, b in ((0, 1400), (1400, 1800), (1800, 2200), (2200, 9999))]
    for label, m in rows:
        if m.sum() >= 10: print(f"{label[:28]:28s} {m.sum():5d} " + " ".join(f"{hit[x][m].mean():8.3f}" for x in names))
    sd = []
    for x in names:
        s = scores[x][n]; sd.append(np.std([(s[eng][rng.integers(0, eng.sum(), eng.sum())] > np.quantile(s[real][rng.integers(0, real.sum(), real.sum())], 1 - o.rate)).mean() for _ in range(100)]))
    print(f"{'  give or take':28s}       " + " ".join(f"{x:8.3f}" for x in sd))

"""Teaches the learned case reader. python3 train.py <out.pt> <learn dirs, comma apart> <held-out dirs> [--see player|game|move] [--steps N] [--no-timing] [--threads N]"""
import argparse
import time
import numpy as np
import torch
from model import ENGINE, STORIES, TIMING, Cases, Reader, odds

a = argparse.ArgumentParser()
a.add_argument("out"); a.add_argument("learn"); a.add_argument("held")
a.add_argument("--see", default="player"); a.add_argument("--steps", type=int, default=600); a.add_argument("--batch", type=int, default=24)
a.add_argument("--lr", type=float, default=3e-3); a.add_argument("--no-timing", action="store_true"); a.add_argument("--threads", type=int, default=1)
a.add_argument("--seed", type=int, default=1); a.add_argument("--d", type=int, default=48)
o = a.parse_args()
torch.set_num_threads(o.threads); torch.manual_seed(o.seed)
rng = np.random.default_rng(o.seed)


def table(net, data, games):
    """Every held-out case read over its first `games` games: the log odds, whether an engine was used, and the variant."""
    net.eval(); s, y = [], []
    idx = [i for i, r in enumerate(data.rows) if r["games"] >= games]
    with torch.no_grad():
        for k in range(0, len(idx), 48):
            b, t, _ = data.batch([(i, 0, games) for i in idx[k : k + 48]])
            s.append(odds(net(b)[0])); y.append(t)
    net.train()
    return torch.cat(s).numpy(), torch.cat(y).numpy(), np.array([data.rows[i]["v"] for i in idx])


def report(net, data):
    for games in (5, 10, 30):
        s, y, v = table(net, data, games)
        honest = ~np.isin(y, ENGINE)
        bar = np.quantile(s[honest], 0.99)
        rank = np.argsort(np.argsort(s)); auc = (rank[~honest].mean() - rank[honest].mean()) / len(s) + 0.5
        per = " ".join(f"{STORIES[k]} {np.mean(s[y == k] > bar):.2f}({np.sum(y == k)})" for k in ENGINE if np.any(y == k))
        print(f"  {games:2d} games: auc {auc:.3f}; caught at 1% of {honest.sum()} honest cases {np.mean(s[~honest] > bar):.3f}: {per}", flush=True)


if __name__ == "__main__":
    learn, held = Cases(o.learn.split(","), not o.no_timing), Cases(o.held.split(","), not o.no_timing)
    net = Reader(o.see, o.d)
    print(f"{o.see}: {sum(p.numel() for p in net.parameters())} numbers, {len(learn.rows)} learning cases", flush=True)
    opt = torch.optim.AdamW(net.parameters(), lr=o.lr, weight_decay=0.01)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, o.lr, total_steps=o.steps, pct_start=0.1)
    # Honest people who look like engine users count most: a mistake on them is the one that matters.
    care = {"prepared": 4, "stronger": 2, "a good stretch": 3, "a tactic followed": 2, "a forced line": 2, "real": 3, "spikes": 1.5}
    weight = torch.tensor([float(care.get(r["kind"], 1)) for r in learn.rows])
    t0 = time.time(); run = 0
    for step in range(o.steps):
        picks = []
        for i in rng.integers(0, len(learn.rows), o.batch):
            n = learn.rows[i]["games"]; k = int(rng.integers(3, n + 1)) if n > 3 else n
            picks.append((int(i), int(rng.integers(0, n - k + 1)), k))
        b, y, eng = learn.batch(picks)
        if rng.random() < 0.3: b["x"][..., TIMING] = 0
        total, q, _ = net(b)
        w = weight[[i for i, _, _ in picks]]; w = w / w.sum(); f = torch.nn.functional
        loss = (w * f.cross_entropy(total, y, reduction="none")).sum() + 2 * (w * f.binary_cross_entropy_with_logits(odds(total), torch.isin(y, torch.tensor(ENGINE)).float(), reduction="none")).sum()
        per = torch.nn.functional.binary_cross_entropy_with_logits(q, eng, reduction="none")
        loss = loss + 2 * (per * b["counted"]).sum() / b["counted"].sum()
        opt.zero_grad(); loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); sched.step()
        run = 0.98 * run + 0.02 * loss.item()
        if step % 200 == 199: print(f"step {step + 1}: loss {run / (1 - 0.98 ** (step + 1)):.3f}, {time.time() - t0:.0f} s", flush=True)
    torch.save(dict(state=net.state_dict(), see=o.see, d=o.d, timing=not o.no_timing), o.out)
    report(net, held)

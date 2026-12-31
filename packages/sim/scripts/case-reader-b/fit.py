"""What a score is worth, fitted on players the network never learned from. python3 fit.py <model.pt> <choose dirs> <settings.json> [--rate 0.001] [--real-only]

By how many moves counted, the log of how much likelier an engine user is to get a score than an honest player: a + b x score, so any
assumed share of engine users can be put in afterwards. Half the players fit it, the other half check it: of the players it calls 90%,
how many are, at several shares. The bar is a high quantile of the honest players' log ratio, over every length read."""
import argparse
import json
import numpy as np
import torch
from model import ENGINE, Cases, Reader, odds

a = argparse.ArgumentParser(); a.add_argument("model"); a.add_argument("choose"); a.add_argument("out"); a.add_argument("--rate", type=float, default=0.001)
o = a.parse_args(); torch.set_num_threads(4)
m = torch.load(o.model); net = Reader(m["see"], m["d"]); net.load_state_dict(m["state"]); net.eval()
data = Cases(o.choose.split(","), m["timing"])
S, Y, N, W = [], [], [], []
half = {p: k % 2 for k, p in enumerate(sorted({r["id"] for r in data.rows}))}
picks = [(i, 0, k) for i, r in enumerate(data.rows) for k in (3, 6, 12, 20, 30, 60, 90) if k <= r["games"] or k == 3]
with torch.no_grad():
    for k in range(0, len(picks), 64):
        b, y, _ = data.batch(picks[k : k + 64])
        S.append(odds(net(b)[0])); Y.append(torch.isin(y, torch.tensor(ENGINE)))
        N.append(torch.zeros(b["n"]).index_add(0, b["owner"], b["counted"].sum(1)))
S, Y, N = (torch.cat(x).double().numpy() for x in (S, Y, N)); H = np.array([half[data.rows[p[0]]["id"]] for p in picks])


def fit(s, y):
    """Logistic a + b s with the two groups weighing the same, so it reads as a likelihood ratio (b never below 0)."""
    w = np.where(y > 0, 0.5 / max(1, y.sum()), 0.5 / max(1, (1 - y).sum())); t = np.zeros(2); X = np.stack([np.ones_like(s), s], 1)
    for _ in range(50):
        p = 1 / (1 + np.exp(-np.clip(X @ t, -30, 30)))
        t += np.linalg.solve((X * (w * p * (1 - p))[:, None]).T @ X + 1e-6 * np.eye(2), X.T @ (w * (y - p)) - 1e-6 * t)
    return float(t[0]), float(max(0, t[1]))


edges = [0, 40, 100, 200, 400, 800]
def table(use):
    out = []
    for lo, hi in zip(edges, edges[1:] + [10**9]):
        q = use & (N >= lo) & (N < hi)
        if q.sum() > 100 and 20 < Y[q].sum() < q.sum() - 20:
            x, z = fit(S[q], Y[q]); out.append(dict(moves=lo, a=round(x, 4), b=round(z, 4)))
    return out
def worth(t, s, n):
    row = np.array([max([i for i, r in enumerate(t) if k >= r["moves"]], default=0) for k in n])
    return np.array([r["a"] for r in t])[row] + np.array([r["b"] for r in t])[row] * s


t = table(H == 0); check = H == 1; L = worth(t, S[check], N[check]); y = Y[check] > 0
print("of the players called at least 90%, the share who are (and how many honest and engine cases that is):")
for share in (0.005, 0.02, 0.05, 0.2):
    p = 1 / (1 + np.exp(-(np.log(share / (1 - share)) + L)))
    for lo, hi in ((0.5, 0.9), (0.9, 1.01)):
        q = (p >= lo) & (p < hi); e = share * (q & y).sum() / y.sum(); h = (1 - share) * (q & ~y).sum() / (~y).sum()
        said = (share * p[q & y].sum() / y.sum() + (1 - share) * p[q & ~y].sum() / (~y).sum()) / max(1e-12, e + h)
        print(f"  share {share:5.3f}, called {lo:.0%} to {min(1, hi):.0%}: says {said:.3f}, is {e / max(1e-12, e + h):.3f} ({(q & ~y).sum()} honest, {(q & y).sum()} engine)")
whole = table(np.ones(len(S), bool)); L = worth(whole, S, N); y = Y > 0
real = np.array([data.rows[p[0]]["v"] == 0 for p in picks]) & ~y
top = {}
for (i, _, _), l, r in zip(picks, L, real):
    if r: top[i] = max(top.get(i, -99), l)
top = np.sort(np.array(list(top.values())))[::-1]
# The bar: the honest players' own quantile where there are enough of them, else a tail fitted past the 98th percentile.
u = np.quantile(top, 0.98); mean = (top[top > u] - u).mean(); bar = float(u + mean * np.log(0.02 / o.rate)) if o.rate < 0.02 else float(np.quantile(top, 1 - o.rate))
print(f"bar {bar:.2f} for {1000 * o.rate:.1f} per 1,000 of {len(top)} honest players over all their games; their highest {np.round(top[:5], 2)}")
json.dump(dict(scale=whole, flag=round(bar, 3), least=60), open(o.out, "w"))

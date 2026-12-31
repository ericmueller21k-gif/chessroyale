"""The ordinary comparison: boosted trees on each player's averages. python3 trees.py <out.txt> <learn dirs> [--no-timing] [--threads N]"""
import argparse
import numpy as np
import lightgbm as lgb
from model import ENGINE, F, TIMING, Cases


def summary(data, i, a, k):
    """One window of a player's games as averages: each counted move number's mean, spread and tenths, and how the games' means spread."""
    r = data.rows[i]; p = data.parts[r["part"]]
    st = p["s"][r["start"] : r["start"] + r["games"] + 1]
    b = min(a + k, r["games"])
    lo, hi = r["move"] + st[a], r["move"] + st[b]
    x = np.array(p["x"][lo:hi]); c = p["c"][lo:hi] > 0
    if not data.timing: x[:, TIMING] = 0
    per = [x[st[j] - st[a] : st[j + 1] - st[a]][c[st[j] - st[a] : st[j + 1] - st[a]]] for j in range(a, b)]
    means = np.array([q.mean(0) for q in per if len(q) > 2] or [np.zeros(F)])
    x = x[c] if c.any() else np.zeros((1, F), np.float32)
    # How the moves' quality goes with how hard and how long each was.
    q = x[:, 24] - x[:, 24].mean()
    turn = [(q * (x[:, j] - x[:, j].mean())).mean() / (x[:, j].std() * q.std() + 1e-6) for j in (4, 5, 15, 20, 33, 34)]
    planted = p["e"][lo:hi].sum()
    y = 0 if r["story"] in ENGINE and planted == 0 else r["story"]
    return np.concatenate([x.mean(0), x.std(0), means.std(0), means.max(0), means.min(0), np.quantile(x[:, 24], [0.1, 0.5, 0.9]), turn,
                           p["g"][r["game"] + a : r["game"] + b].mean(0), [np.log(c.sum() + 1), b - a]]), y


if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("out"); a.add_argument("learn"); a.add_argument("--no-timing", action="store_true"); a.add_argument("--threads", type=int, default=1)
    o = a.parse_args(); rng = np.random.default_rng(1); data = Cases(o.learn.split(","), not o.no_timing); X, Y = [], []
    for i, r in enumerate(data.rows):
        for _ in range(3):
            k = int(rng.integers(3, r["games"] + 1)) if r["games"] > 3 else r["games"]
            x, y = summary(data, i, int(rng.integers(0, r["games"] - k + 1)), k); X.append(x); Y.append(y in ENGINE)
    lgb.train(dict(objective="binary", learning_rate=0.04, num_leaves=15, min_data_in_leaf=40, feature_fraction=0.4, bagging_fraction=0.7, bagging_freq=1, lambda_l2=5, num_threads=o.threads, verbose=-1),
              lgb.Dataset(np.array(X), np.array(Y)), 400).save_model(o.out)
    print(f"trees: {len(X)} windows")

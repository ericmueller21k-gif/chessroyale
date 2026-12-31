"""The learned case reader's network and its data (packages/anticheat/src/case-reader-b/ reads a player with the same arithmetic).

A player's score for each story is a starting value plus one number per counted move, so evidence adds up over games and the moves that
weighed most can be read off the sum. `see` sets how much of the player a move is read with: "player" (every game), "game" (its own game
only) or "move" (nothing else: a plain learned sum).
"""
import json
import numpy as np
import torch
from torch import nn

F, G = 42, 17
STORIES = ["honest", "improver", "prepared", "every", "some", "hard", "hidden", "spikes"]
ENGINE = [3, 4, 5, 6, 7]
TIMING = [2, 32, 33, 34, 35, 36, 37, 41]


class Reader(nn.Module):
    def __init__(self, see="player", d=48, drop=0.1):
        super().__init__()
        self.see = see
        self.move1 = nn.Linear(F + G, d)
        self.move2 = nn.Linear(d, d)
        extra = 0
        if see != "move":
            self.game_gru = nn.GRU(d, d // 2, batch_first=True, bidirectional=True)
            self.game_mix = nn.Linear(2 * d + G, d)
            extra += 2 * d
        if see == "player":
            # (The player's plain averages: what the ordinary trees read, so the network starts from no less.)
            self.usual = nn.Linear(2 * F, d)
            self.player_gru = nn.GRU(d, d // 2, batch_first=True, bidirectional=True)
            extra += 3 * d
        self.head1 = nn.Linear(d + extra, d)
        self.head2 = nn.Linear(d, len(STORIES) + 1)
        self.start = nn.Parameter(torch.zeros(len(STORIES)))
        self.drop = nn.Dropout(drop)
        nn.init.normal_(self.head2.weight, std=0.01)
        nn.init.zeros_(self.head2.bias)

    def forward(self, b):
        """b: x [games, moves, F], mask and counted [games, moves], g [games, G], owner [games], place [games], n players, longest."""
        x, mask, g = b["x"], b["mask"], b["g"]
        h = torch.nn.functional.gelu(self.move1(torch.cat([x, g[:, None].expand(-1, x.shape[1], -1)], -1)), approximate="tanh")
        h = self.drop(torch.nn.functional.gelu(self.move2(h), approximate="tanh"))
        parts = [h]
        if self.see != "move":
            lens = mask.sum(1).long().clamp(min=1)
            packed = nn.utils.rnn.pack_padded_sequence(h, lens, batch_first=True, enforce_sorted=False)
            s, _ = nn.utils.rnn.pad_packed_sequence(self.game_gru(packed)[0], batch_first=True, total_length=h.shape[1])
            m = mask[..., None]
            v = torch.cat([(s * m).sum(1) / lens[:, None], (s * m - 9 * (1 - m)).max(1).values.clamp(min=-1), g], -1)
            v = torch.nn.functional.gelu(self.game_mix(v), approximate="tanh")
            parts += [s, v[:, None].expand(-1, h.shape[1], -1)]
            if self.see == "player":
                grid = v.new_zeros(b["n"], b["longest"], v.shape[1])
                grid[b["owner"], b["place"]] = v
                counts = torch.bincount(b["owner"], minlength=b["n"])
                packed = nn.utils.rnn.pack_padded_sequence(grid, counts, batch_first=True, enforce_sorted=False)
                c, _ = nn.utils.rnn.pad_packed_sequence(self.player_gru(packed)[0], batch_first=True, total_length=b["longest"])
                inside = (torch.arange(b["longest"])[None] < counts[:, None])[..., None]
                whole = (c * inside).sum(1) / counts[:, None]
                w = b["counted"][..., None]
                many = torch.zeros(b["n"], 1).index_add(0, b["owner"], w.sum(1)).clamp(min=1)
                mean = torch.zeros(b["n"], F).index_add(0, b["owner"], (x * w).sum(1)) / many
                spread = (torch.zeros(b["n"], F).index_add(0, b["owner"], (x * x * w).sum(1)) / many - mean * mean).clamp(min=0)
                u = torch.nn.functional.gelu(self.usual(torch.cat([mean, spread], 1)), approximate="tanh")
                parts += [u[b["owner"]][:, None].expand(-1, h.shape[1], -1), c[b["owner"], b["place"]][:, None].expand(-1, h.shape[1], -1), whole[b["owner"]][:, None].expand(-1, h.shape[1], -1)]
        out = self.head2(self.drop(torch.nn.functional.gelu(self.head1(torch.cat(parts, -1)), approximate="tanh")))
        e = out[..., : len(STORIES)] * b["counted"][..., None]
        total = self.start[None] + torch.zeros(b["n"], len(STORIES)).index_add(0, b["owner"], e.sum(1))
        return total, out[..., -1], e


class Cases:
    """Cases written by build.ts, kept on disk and read a window of games at a time."""

    def __init__(self, dirs, timing=True):
        self.timing = timing
        self.parts, self.rows = [], []
        for d in dirs:
            cs = json.load(open(d + "/cases.json"))
            p = dict(x=np.memmap(d + "/moves.f32", np.float32, "r").reshape(-1, F), g=np.memmap(d + "/games.f32", np.float32, "r").reshape(-1, G),
                     s=np.fromfile(d + "/start.i32", np.int32), c=np.fromfile(d + "/counted.u8", np.uint8), e=np.fromfile(d + "/engine.u8", np.uint8))
            mo = ga = 0
            for c in cs:
                self.rows.append(dict(c, part=len(self.parts), move=mo, game=ga))
                mo += c["moves"]
                ga += c["games"]
            # (Each case's `start` holds games + 1 numbers.)
            at = 0
            for r in self.rows[-len(cs):]:
                r["start"] = at
                at += r["games"] + 1
            self.parts.append(p)

    def batch(self, picks):
        """picks: (row, first game, games). Returns the batch, the story and which moves an engine chose."""
        gs, owner, place, y = [], [], [], []
        for n, (i, a, k) in enumerate(picks):
            r = self.rows[i]
            p = self.parts[r["part"]]
            st = p["s"][r["start"] : r["start"] + r["games"] + 1]
            planted = 0
            for j in range(a, min(a + k, r["games"])):
                lo, hi = r["move"] + st[j], r["move"] + st[j + 1]
                gs.append((p["x"][lo:hi], p["g"][r["game"] + j], p["c"][lo:hi], p["e"][lo:hi]))
                planted += p["e"][lo:hi].sum()
                owner.append(n)
                place.append(j - a)
            # (A window without one engine move is an honest one.)
            y.append(0 if r["story"] in ENGINE and planted == 0 else r["story"])
        L = max(1, max(len(q[0]) for q in gs))
        x = np.zeros((len(gs), L, F), np.float32)
        mask, counted, eng = (np.zeros((len(gs), L), np.float32) for _ in range(3))
        for t, (a, _, c, e) in enumerate(gs):
            x[t, : len(a)], mask[t, : len(a)], counted[t, : len(a)], eng[t, : len(a)] = a, 1, c, e
        if not self.timing:
            x[..., TIMING] = 0
        g = np.stack([q[1] for q in gs])
        b = dict(x=torch.from_numpy(x), mask=torch.from_numpy(mask), counted=torch.from_numpy(counted), g=torch.from_numpy(g),
                 owner=torch.tensor(owner), place=torch.tensor(place), n=len(picks), longest=max(place) + 1)
        return b, torch.tensor(y), torch.from_numpy(eng)


def odds(total):
    """Log odds of engine use: any engine story against any honest one."""
    honest = [i for i in range(len(STORIES)) if i not in ENGINE]
    return torch.logsumexp(total[:, ENGINE], 1) - torch.logsumexp(total[:, honest], 1)

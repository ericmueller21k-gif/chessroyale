"""Writes a trained network for the reader (net.ts parseWeights). python3 save.py <in.pt> <out.bin> [settings.json: scale, flag, least]"""
import json
import sys
import torch

m = torch.load(sys.argv[1])
s = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else dict(scale=[dict(moves=0, a=0.0, b=1.0)], flag=99, least=60)
with open(sys.argv[2], "wb") as f:
    f.write((json.dumps(dict(tables=[[k, list(v.shape)] for k, v in m["state"].items()], timing=m["timing"], **s)) + "\n").encode())
    for v in m["state"].values():
        f.write(v.numpy().astype("float32").tobytes())

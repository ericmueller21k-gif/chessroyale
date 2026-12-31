"""The network's own scores for a folder's first cases, for parity.ts. python3 parity.py <in.pt> <dir> <out.json> [cases]"""
import json
import sys
import torch
from model import Cases, Reader

m = torch.load(sys.argv[1]); net = Reader(m["see"], m["d"]); net.load_state_dict(m["state"]); net.eval()
data = Cases([sys.argv[2]], m["timing"]); n = int(sys.argv[4]) if len(sys.argv) > 4 else 40
with torch.no_grad():
    out = [net(data.batch([(i, 0, data.rows[i]["games"])])[0])[0][0].tolist() for i in range(n)]
json.dump(out, open(sys.argv[3], "w"))

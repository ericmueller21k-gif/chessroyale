"""Home's card as watch-homecard saw it: python3 homecard-report.py <folder> [<main's folder>]: overlaps, words cut or past the card, home scrolling, "View profile" out of line, the least room round the gold button, rides under it, and the Events words' room. With main's folder: what's worse than there."""
import json, sys, glob, os
A = sys.argv[1]; M = sys.argv[2] if len(sys.argv) > 2 else None
for f in sorted(glob.glob(A + "/homecard--*.json")):
    n = os.path.basename(f)[10:-5]; d = json.load(open(f)); m = {}
    if M and os.path.exists(f"{M}/homecard--{n}.json"): m = json.load(open(f"{M}/homecard--{n}.json"))["at"]
    print("==", n, d["errors"][:2] or "")
    if n.startswith("rides"): print("   under the button:", {k: v for k, v in d["at"].items() if v.get("px") or v.get("no")} or "none", len(d["at"]), "rides"); continue
    if n.startswith("events"): print("   ", {k: (v["text"], min(v["room"][:2]), "names level" if len(set(v["names"])) == 1 else v["names"], len(set(v["heights"]))) if not v.get("none") else "none" for k, v in d["at"].items()}); continue
    C = [(k, a) for k, a in d["at"].items() if not a.get("none")]
    if not C: continue
    seen = {}
    for k, a in C:
        b = m.get(k) or {}
        fl = [x for x in a["bad"] if not ("past the card" in x and x.split(" ")[0] in a["cut"] + (["icon"] if n.startswith("queue") else []))] + [u for u in a["under"] if a.get("button") or ".tl-home" not in u] + ([f"scrolls {a['scroll']}"] if a["scroll"] > (b.get("scroll") or 0) + 1 else []) + ([f"wide {a['wide']}"] if a["wide"] > 0 else []) + ([f"rank cut {a['rankCut']}"] if a["rankCut"] and a["rankCut"] > 1 else []) + (["name cut"] if "name" in a["cut"] and not ("name" in (b.get("cut") or []) and b) else []) + ([f"out of line {a['lined']}"] if a["lined"] and abs(a["lined"]) > 1 else [])
        for x in fl: seen.setdefault(" ".join(w for w in x.split(" ") if not w[:1].isdigit()), []).append((k, x))
    for x, L in seen.items(): print("   ", x, len(L), "of", len(C), "|", ", ".join(f"{k} ({y})" for k, y in L[:7]))
    cl = {q: min(((a["clear"][q], k) for k, a in C if a["clear"][q] is not None), default=None) for q in ("name", "rank", "profile")}
    ph = [a["pawn"][1] - m[k]["pawn"][1] for k, a in C if k in m and m[k].get("pawn") and a.get("pawn")]
    print("    least room to the button", cl, "step", sorted({a["step"] for _, a in C if a["step"] is not None})[:1], sorted({a["step"] for _, a in C if a["step"] is not None})[-1:], "button", sorted({tuple(a["button"]) for _, a in C if a.get("button")})[:3], "pawn against main", (round(min(ph)), round(max(ph))) if ph else "")

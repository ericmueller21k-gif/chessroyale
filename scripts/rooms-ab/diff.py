"""A/B pixel diff of the rooms' stills (scripts/rooms-ab/capture.mjs): for each `<name>.old.png` / `<name>.new.png` pair in a folder,
the share of pixels that differ, where, a sheet (old | new | where they differ) and crops of the places that differ most.

  python3 scripts/rooms-ab/diff.py <stills dir> <out dir> [--crops 4]

Writes `<out>/sheets/<name>.jpg` (old | new | diff, at most 1700 px wide), `<out>/crops/<name>.<n>.png` (old | new | diff of one place, pixels
enlarged) and `<out>/summary.json`; prints a line a pair. A pixel "differs" when any channel is more than 8 apart (of 255), "differs a
lot" past 48.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

TILE = 32


def regions(mask: np.ndarray, weight: np.ndarray):
    """The places that differ: hot tiles (TILE px) joined with their neighbors, each a box and its weight, heaviest first."""
    h, w = mask.shape
    th, tw = (h + TILE - 1) // TILE, (w + TILE - 1) // TILE
    hot = np.zeros((th, tw), bool)
    wt = np.zeros((th, tw))
    for ty in range(th):
        for tx in range(tw):
            m = mask[ty * TILE:(ty + 1) * TILE, tx * TILE:(tx + 1) * TILE]
            if m.sum() >= 4:
                hot[ty, tx] = True
                wt[ty, tx] = weight[ty * TILE:(ty + 1) * TILE, tx * TILE:(tx + 1) * TILE].sum()
    seen = np.zeros_like(hot)
    out = []
    for ty in range(th):
        for tx in range(tw):
            if not hot[ty, tx] or seen[ty, tx]:
                continue
            stack, box, total = [(ty, tx)], [tx, ty, tx, ty], 0.0
            seen[ty, tx] = True
            while stack:
                y, x = stack.pop()
                total += wt[y, x]
                box = [min(box[0], x), min(box[1], y), max(box[2], x), max(box[3], y)]
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = y + dy, x + dx
                        if 0 <= ny < th and 0 <= nx < tw and hot[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            stack.append((ny, nx))
            x0, y0, x1, y1 = box[0] * TILE, box[1] * TILE, min(w, (box[2] + 1) * TILE), min(h, (box[3] + 1) * TILE)
            ys, xs = np.nonzero(mask[y0:y1, x0:x1])
            out.append({"box": [int(x0 + xs.min()), int(y0 + ys.min()), int(x0 + xs.max() + 1), int(y0 + ys.max() + 1)], "weight": float(total), "px": int(len(ys))})
    return sorted(out, key=lambda r: -r["weight"])


def heat(d: np.ndarray, base: np.ndarray) -> Image.Image:
    """Where they differ: the old still greyed and faint, a differing pixel orange, one that differs a lot red."""
    grey = (base.mean(axis=2, keepdims=True) * 0.35 + 160).clip(0, 255)
    img = np.repeat(grey, 3, axis=2).astype(np.uint8)
    img[d > 8] = (255, 150, 0)
    img[d > 48] = (220, 0, 0)
    return Image.fromarray(img)


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    ncrops = int(sys.argv[sys.argv.index("--crops") + 1]) if "--crops" in sys.argv else 4
    (out / "sheets").mkdir(parents=True, exist_ok=True)
    (out / "crops").mkdir(parents=True, exist_ok=True)
    summary = []
    for old_p in sorted(src.glob("*.old.png")):
        if ".FAILED." in old_p.name:
            continue
        name = old_p.name[: -len(".old.png")]
        new_p = src / f"{name}.new.png"
        if not new_p.exists():
            print(f"{name}: no new still")
            continue
        a_img, b_img = Image.open(old_p).convert("RGB"), Image.open(new_p).convert("RGB")
        if a_img.size != b_img.size:
            print(f"{name}: SIZES DIFFER old {a_img.size} new {b_img.size}")
            summary.append({"name": name, "sizes": [a_img.size, b_img.size]})
            continue
        a, b = np.asarray(a_img).astype(np.int16), np.asarray(b_img).astype(np.int16)
        d = np.abs(a - b).max(axis=2)
        px = d.size
        regs = regions(d > 24, d.astype(np.float64))
        row = {
            "name": name,
            "size": list(a_img.size),
            "over8": round(float((d > 8).sum()) / px * 100, 3),
            "over48": round(float((d > 48).sum()) / px * 100, 3),
            "mean": round(float(d.mean()), 3),
            "max": int(d.max()),
            "regions": [{**r, "weight": round(r["weight"])} for r in regs[:8]],
            "nregions": len(regs),
        }
        summary.append(row)
        print(f"{name}: over8 {row['over8']}%  over48 {row['over48']}%  mean {row['mean']}  regions {len(regs)}  top {[r['box'] for r in regs[:3]]}")
        # The sheet: old | new | where they differ, half scale.
        w, h = a_img.size
        hm = heat(d, a)
        sheet = Image.new("RGB", (w * 3 + 40, h + 44), (34, 34, 34))
        for i, (im, label) in enumerate(((a_img, "old (2D canvas, ?engine=old)"), (b_img, "new (the world engine)"), (hm, f"differ: {row['over8']}% (a lot: {row['over48']}%)"))):
            sheet.paste(im, (i * (w + 20), 44))
            ImageDraw.Draw(sheet).text((i * (w + 20) + 8, 10), label, fill=(238, 238, 238), font_size=26)
        dr = ImageDraw.Draw(sheet)
        for n, r in enumerate(regs[:ncrops]):
            x0, y0, x1, y1 = r["box"]
            dr.rectangle([2 * (w + 20) + x0 - 6, 44 + y0 - 6, 2 * (w + 20) + x1 + 6, 44 + y1 + 6], outline=(0, 90, 255), width=3)
            dr.text((2 * (w + 20) + x0 - 4, 44 + y0 - 36), str(n + 1), fill=(0, 90, 255), font_size=28)
        k = min(0.5, 1700 / sheet.width)
        sheet.resize((round(sheet.width * k), round(sheet.height * k)), Image.LANCZOS).save(out / "sheets" / f"{name}.jpg", quality=80)
        # The crops: each place that differs, old | new | diff, pixels enlarged (nearest).
        for n, r in enumerate(regs[:ncrops]):
            x0, y0, x1, y1 = r["box"]
            pad = 24
            x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)
            # (A big place: its heaviest 360 px window.)
            if x1 - x0 > 360 or y1 - y0 > 360:
                sub = d[y0:y1, x0:x1].astype(np.float64)
                ww, hh = min(360, x1 - x0), min(360, y1 - y0)
                ii = np.pad(sub.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
                best, at = -1.0, (0, 0)
                for yy in range(0, sub.shape[0] - hh + 1, 16):
                    for xx in range(0, sub.shape[1] - ww + 1, 16):
                        s = ii[yy + hh, xx + ww] - ii[yy, xx + ww] - ii[yy + hh, xx] + ii[yy, xx]
                        if s > best:
                            best, at = s, (xx, yy)
                x0, y0 = x0 + at[0], y0 + at[1]
                x1, y1 = x0 + ww, y0 + hh
            k = max(2, min(6, 900 // max(x1 - x0, y1 - y0)))
            cw, ch = (x1 - x0) * k, (y1 - y0) * k
            crop = Image.new("RGB", (cw * 3 + 24, ch + 36), (34, 34, 34))
            for i, (im, label) in enumerate(((a_img, "old"), (b_img, "new"), (hm, f"differ, at {x0},{y0} ({x1 - x0}x{y1 - y0}) x{k}"))):
                crop.paste(im.crop((x0, y0, x1, y1)).resize((cw, ch), Image.NEAREST), (i * (cw + 12), 36))
                ImageDraw.Draw(crop).text((i * (cw + 12) + 4, 6), label, fill=(238, 238, 238), font_size=22)
            crop.save(out / "crops" / f"{name}.{n + 1}.png")
    (out / "summary.json").write_text(json.dumps(summary, indent=1))


main()

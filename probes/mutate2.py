"""Delta review of PR 1195: the first review's S6 survivors, run again on the new head. Usage: python3 -I probes/mutate2.py"""
import subprocess, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
TESTS = ["packages/server/test/ranked-audit.test.ts"]
M = [
 ("R1 S6 rank-protection unrated", "packages/server/src/rank-protection.ts", "AND event IS NULL AND unrated IS NULL", "AND event IS NULL"),
 ("R1 S6 pool undo unrated", "packages/server/src/fairplay-pool.ts", "AND g.event IS NULL AND g.unrated IS NULL AND g.ended_at > MAX", "AND g.event IS NULL AND g.ended_at > MAX"),
 ("R1 S6 profile filter", "packages/server/src/ranked-schema.ts", "AND g.event IS NULL AND g.unrated IS NULL ORDER BY g.ended_at DESC", "AND g.event IS NULL ORDER BY g.ended_at DESC"),
 ("R1 S6 pairToday end bound", "packages/server/src/ranked.ts", "ended_at > ?3 AND ended_at <= ?4 AND id != ?5", "ended_at > ?3 AND id != ?5"),
 ("R1 S6 replay unranked answer", "packages/server/src/ranked.ts", "coins: 0, ...(was ? { unranked: true } : {})", "coins: 0, ...({})"),
]
for name, path, old, new in M:
    f = ROOT / path
    src = f.read_text()
    n = src.count(old)
    if n != 1:
        print(f"SKIP  {name}: pattern found {n} times"); continue
    f.write_text(src.replace(old, new))
    try:
        r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, capture_output=True, text=True, timeout=240)
        out = r.stdout + r.stderr
        fails = [l.strip() for l in out.splitlines() if l.strip().startswith("×")][:2]
        print(("CAUGHT  " if r.returncode else "SURVIVED") + f"  {name}" + ("   <- " + " | ".join(fails)[:240] if fails else ""), flush=True)
    finally:
        f.write_text(src)

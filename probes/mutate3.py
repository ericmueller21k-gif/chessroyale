#!/usr/bin/env python3
"""Delta 2 review of #1195: one mutation at a time against the round-3 fixes, each run against its tests, file restored after.
Run from the repo root of the PR head (4876d234): python3 probes/mutate3.py [name ...]. One at a time: it edits source files."""
import subprocess, sys, pathlib

T_RANKED = ["packages/server/test/ranked-audit.test.ts", "packages/core/test/ranked.test.ts"]
T_LADDER = ["packages/server/test/residents.test.ts", "packages/server/test/ladder.test.ts"]
T_QUEUE = ["packages/server/test/duel-queue.test.ts"]
T_FP = ["packages/server/test/fairplay.test.ts"]

M = [
    ("M1 resident arm back in LEFT_OUT", "packages/server/src/ranked-schema.ts",
     "SELECT id FROM users WHERE closed_at IS NOT NULL AND id IS NOT NULL)`",
     "SELECT id FROM users WHERE closed_at IS NOT NULL AND id IS NOT NULL UNION ALL SELECT id FROM users WHERE resident = 1 AND id IS NOT NULL)`",
     T_LADDER),
    ("M2 gains only (MAX 0)", "packages/server/src/ranked.ts",
     "`SELECT COALESCE(${me}_points, 0) AS p FROM", "`SELECT MAX(0, COALESCE(${me}_points, 0)) AS p FROM", T_RANKED),
    ("M2 losses floored at -0 room (core: room never above the cap)", "packages/core/src/ranked.ts",
     "Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - fromNew))",
     "Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - Math.max(0, fromNew)))", T_RANKED),
    ("draws uncapped (score > 0 -> score >= 1)", "packages/server/src/ranked.ts",
     "const day = !unranked && score > 0 &&", "const day = !unranked && score >= 1 &&", T_RANKED),
    ("newToday < ?5 -> <= ?5", "packages/server/src/ranked.ts",
     "json_extract(pre, '$.${opp}.g') < ?5", "json_extract(pre, '$.${opp}.g') <= ?5", T_RANKED),
    ("newToday end bound dropped", "packages/server/src/ranked.ts",
     "WHERE ${me}_id = ?1 AND ended_at > ?2 AND ended_at <= ?3 AND id != ?4",
     "WHERE ${me}_id = ?1 AND ended_at > ?2 AND ?3 = ?3 AND id != ?4", T_RANKED),
    ("newToday counts this game too (id != ?4 dropped)", "packages/server/src/ranked.ts",
     "AND ended_at <= ?3 AND id != ?4\n       AND event IS NULL AND unrated IS NULL AND json_extract",
     "AND ended_at <= ?3 AND ?4 = ?4\n       AND event IS NULL AND unrated IS NULL AND json_extract", T_RANKED),
    ("retry: was = unranked", "packages/server/src/ranked.ts",
     "const was = row.unrated === 1;", "const was = unranked;", T_RANKED),
    ("fair play range lower bound", "packages/server/src/fairplay.ts",
     "b.played_at BETWEEN a.played_at - ${RANK_PROTECTION.crowdMatchMs} AND",
     "b.played_at BETWEEN a.played_at AND", T_FP),
    ("forget guard dropped", "packages/server/src/matchmaker.ts",
     "    if (this.q.playingOf(uid) !== code) return;\n", "", T_QUEUE),
    ("newer-game answer dropped", "packages/server/src/matchmaker.ts",
     "      if (newer) return { playing: newer };\n", "", T_QUEUE),
    ("newer-game answer gives the old code", "packages/server/src/matchmaker.ts",
     "if (newer) return { playing: newer };", "if (newer) return { playing: open };", T_QUEUE),
]

only = set(sys.argv[1:])
root = pathlib.Path(".")
for name, path, old, new, tests in M:
    if only and not any(o in name for o in only):
        continue
    p = root / path
    src = p.read_text()
    if src.count(old) != 1:
        print(f"SKIP {name}: target found {src.count(old)} times")
        continue
    p.write_text(src.replace(old, new))
    try:
        r = subprocess.run(["npx", "vitest", "run", *tests], capture_output=True, text=True, timeout=900)
        out = r.stdout + r.stderr
        failed = [l.strip() for l in out.splitlines() if l.strip().startswith(("×", "FAIL")) and "›" not in l][:4]
        print(f"{'CAUGHT ' if r.returncode else 'SURVIVED'} {name}" + (("\n    " + "\n    ".join(failed)) if failed else ""), flush=True)
    finally:
        p.write_text(src)

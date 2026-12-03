import subprocess, sys, os
# Run from a checkout of claude/money-audit-fixes: python3 -I probes/mutate.py [index ...]. It edits a file, runs its tests, restores it.
H = os.environ.get("PR_CHECKOUT", os.getcwd())
SC = "packages/chess/src/solo-check.ts"
BT = "packages/server/src/boss-tokens.ts"
PU = "packages/server/src/purchases.ts"
CHESS_T = ["packages/chess/test/solo-check.test.ts"]
SERVER_T = ["packages/server/test/rewards.test.ts", "packages/server/test/boss-tokens.test.ts", "packages/server/test/accounts.test.ts"]
REF_T = ["packages/server/test/refunds.test.ts"]
M = [
 ("a token counts the record's moves", BT, "battleCounts({ moves: 0, ms })", "battleCounts({ moves: 10, ms })", ["packages/server/test/boss-tokens.test.ts"]),
 ("refund pressed after the dispute: carve-out again", PU, "AND status = 'pending' AND created_at < ?\"", "AND status = 'pending' AND created_at < ? + 1e15\"", REF_T),
 ("carve-out takes no spent coins", PU, "const legs = takeBackLegs(me.user, ref, take, p.remaining, ref);\n    // (Its sign-in", "const legs = takeBackLegs(me.user, ref, unsent ? Math.min(take, p.remaining) : take, p.remaining, ref);\n    // (Its sign-in", REF_T),
 ("carve-out counts after all", PU, "const counts = !unsent;", "const counts = true;", REF_T),
 ("a base may bring back a position", SC, "&& counts.has(key)) return null;", "&& counts.has(key) && false) return null;", CHESS_T + ["packages/server/test/rewards.test.ts"]),
 ("no repetition end", SC, "(counts.get(keys[i]!) ?? 0) >= 3 ||", "false ||", CHESS_T + ["packages/server/test/rewards.test.ts"]),
 ("no fifty-move end", SC, "game.isDrawByFiftyMoves() ||", "false ||", CHESS_T),
 ("no insufficient-material end", SC, "|| game.isInsufficientMaterial())", "|| false)", CHESS_T),
 ("a Revision needn't be its position", SC, "if (placeOf(fen) !== places[base.from]) return null;", "", CHESS_T),
 ("a Revision doesn't count through", SC, "for (const k of line(base.from)) counts.set(k, (counts.get(k) ?? 0) + 1);", "counts.set(key, 1);", CHESS_T),
 ("Classic: a position any number of times", SC, "if (n > 2) return", "if (n > 1e9) return", CHESS_T + ["packages/server/test/rewards.test.ts"]),
 ("Classic pays the device's win", SC, "return { ok: true, turns: turns.length, won: false };", "return { ok: true, turns: turns.length, won: claim.won };", CHESS_T + SERVER_T),
 ("turns not tied (all counted)", SC, "if (!spot || spot.n < 1) continue;", "if (!spot || spot.n < 1) { counted++; continue; }", CHESS_T + SERVER_T),
 ("one turn a position: no", SC, "    spot.n--;\n", "", CHESS_T),
 ("bases count as your moves", SC, "if (move !== undefined) sidePlies++;", "if (move !== undefined) sidePlies++;\n        if (base) sidePlies++;", CHESS_T),
 ("maxAllPlies off", SC, "if (plies > SOLO_CHECK.maxAllPlies)", "if (plies > 1e9)", CHESS_T),
 ("a turn's pick needn't be legal", SC, "if (move !== null && !spot.played.has(move) && !legalHere(fen, move, known)) return", "if (false) return", CHESS_T),
]
only = sys.argv[1:] 
for i, (name, f, old, new, tests) in enumerate(M):
    if only and str(i) not in only: continue
    p = os.path.join(H, f)
    src = open(p).read()
    if src.count(old) != 1:
        print(f"[{i}] {name}: PATTERN COUNT {src.count(old)}", flush=True); continue
    open(p, "w").write(src.replace(old, new))
    try:
        chess = [t for t in tests if t.startswith("packages/chess")]
        rest = [t for t in tests if not t.startswith("packages/chess")]
        out = ""; code = 0
        for grp, extra in ((chess, ["-t", "what the check"]), (rest, [])):
            if not grp: continue
            r = subprocess.run(["npx", "vitest", "run", *grp, *extra], cwd=H, capture_output=True, text=True, timeout=900)
            out += r.stdout + r.stderr; code = code or r.returncode
        class R: pass
        r = R(); r.returncode = code
        tl = [l for l in out.splitlines() if l.strip().startswith("Tests ")]
        fails = [l.strip() for l in out.splitlines() if l.strip().startswith("FAIL ")][:4]
        print(f"[{i}] {name}: {'CAUGHT' if r.returncode else 'SURVIVED'} {tl[-1].strip() if tl else ''}", flush=True)
        for l in fails: print("     ", l[:200], flush=True)
    finally:
        open(p, "w").write(src)

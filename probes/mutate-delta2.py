#!/usr/bin/env python3
"""Mutations of #1194's round 3 (68566524). Run from the checkout's root: python3 probes/mutate-delta2.py > probes/mutate-delta2.out
Each mutation is applied alone, the touched tests run, and the file restored (git checkout)."""
import subprocess, sys
TESTS = ["packages/server/test/judges-audit.test.ts", "packages/server/test/lobby-do-judges.test.ts", "packages/server/test/engine-server.test.ts",
         "packages/server/test/match-end-save.test.ts", "packages/server/test/lobby-do-mode-ranks.test.ts", "packages/server/test/judges.test.ts"]
L = "packages/server/src/lobby.ts"; D = "packages/server/src/lobby-do.ts"; E = "packages/server/src/engine.ts"
M = [
 ("M1 off: useAlone never fails closed", L, 'if (this.auditsDue) this.unaudit([...new Set([a, ...t.tried])]', 'if (false) this.unaudit([...new Set([a, ...t.tried])]'),
 ("M1 marks the answerer only", L, 'this.unaudit([...new Set([a, ...t.tried])]', 'this.unaudit([a]'),
 ("M1 marks the silent partner only", L, 'this.unaudit([...new Set([a, ...t.tried])]', 'this.unaudit(t.tried.filter((j) => j !== a)'),
 ("M1 on auto alone (no server set up)", L, 'if (this.auditsDue) this.unaudit([...new Set(', 'if (this.r.auto) this.unaudit([...new Set('),
 ("a majority's missed audit marks one judge (t.judges)", L, 'this.unaudit(pair, this.r.judges?.checksSpent ? "the day\'s checks on the engine server are spent" : "the engine server isn\'t answering");', 'this.unaudit(t.judges, this.r.judges?.checksSpent ? "the day\'s checks on the engine server are spent" : "the engine server isn\'t answering");'),
 ("an audit's null marks nobody (audited)", L, 'this.unaudit(pair, this.r.judges?.checksSpent ? "the day\'s checks on the engine server are spent" : "the engine server didn\'t answer an audit");', 'this.unaudit([], "x");'),
 ("unaudit overwrites the first reason", L, 'const fresh = judges.filter((j) => marks[j] === undefined);', 'const fresh = [...judges];'),
 ("unauditedFor: by seat only (no other seat of the account)", L, '  if (marks[playerId] !== undefined) return marks[playerId];\n  const account', '  return marks[playerId];\n  const account'),
 ("ranked() whole match again", L, 'if (this.r.party || this.r.unvouched) return false;', 'if (this.r.party || this.r.unvouched || Object.keys(this.r.unaudited ?? {}).length) return false;'),
 ("rankedFor ignores unaudited", L, '!phase2Unvouched(this.r, h.id) && !unauditedFor(this.r, h.id) && !this.partied(h.id)', '!phase2Unvouched(this.r, h.id) && !this.partied(h.id)'),
 ("results message: no unaudited branch", L, ': unauditedFor(this.r, h.id) && !this.r.unvouched ? unaudited :', ':'),
 ("pay: cap ignores unaudited", D, 'cap: rec.unvouched || unauditedFor(rec, r.playerId) || phase2Unvouched', 'cap: rec.unvouched || phase2Unvouched'),
 ("rank write ignores unaudited", D, '!rec.unvouched && !unauditedFor(rec, p.playerId) && rec.modes', '!rec.unvouched && rec.modes'),
 ("counter counts everyone once anyone is marked", D, 'if (unauditedFor(rec, r.playerId)) countCall("lobby.unaudited");', 'if (rec.unaudited && Object.keys(rec.unaudited).length) countCall("lobby.unaudited");'),
 ("dispute during a rest: no verdict (round 2)", L, 'if (this.judgeServerOn || (this.serverOn && !ref)) return this.askVerdict(t);', 'if (this.judgeServerOn) return this.askVerdict(t);'),
 ("dispute: verdict during a rest even with a referee", L, 'if (this.judgeServerOn || (this.serverOn && !ref)) return this.askVerdict(t);', 'if (this.serverOn) return this.askVerdict(t);'),
 ("N2: a D1 error is a refusal again (catch)", E, 'return pool === "recluse" ? true : null;', 'return pool === "recluse";'),
 ("N2: null signalled as a refusal (serverScoreAt)", E, 'if (budget === false) refused?.();', 'if (!budget) refused?.();'),
 ("N3: useAlone records no late partner", L, '    if (pending.length) (this.jr.late ??= {})[t.job.id] = { job: t.job, judge: a, board: t.boards[a]!, pending, at: this.io.now() };\n    if (t.want < 2) return;', '    if (t.want < 2) return;'),
 ("N3: gone partners recorded as pending", L, 'const pending = t.tried.filter((j) => j !== a && !(j in t.reports) && this.human(j)?.connected);', 'const pending = t.tried.filter((j) => j !== a && !(j in t.reports));'),
 ("N1: noLone never set", L, '      t.noLone = true;\n      t.waitUntil = undefined;\n      return this.settleTask(t);', '      t.waitUntil = undefined;\n      return this.settleTask(t);'),
]
def run(name, path, old, new):
    src = open(path).read()
    n = src.count(old)
    if n != 1:
        return f"| {name} | NOT APPLIED ({n} matches) |"
    open(path, "w").write(src.replace(old, new))
    try:
        r = subprocess.run(["npx", "vitest", "run", *TESTS], capture_output=True, text=True, timeout=600)
        out = r.stdout + r.stderr
        failed = [l.strip() for l in out.splitlines() if l.strip().startswith("×")]
        verdict = "killed" if r.returncode != 0 else "SURVIVED"
        by = "; ".join(f[:160] for f in failed[:3])
        return f"| {name} | {verdict} | {by} |"
    finally:
        subprocess.run(["git", "checkout", "--", path])
print("| Mutation | Result | Failing tests (first three) |\n| --- | --- | --- |")
for m in M:
    print(run(*m), flush=True)

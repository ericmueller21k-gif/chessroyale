# Independent review: PR #1322, the Hidden Boss's slow moves in phase 2 and his strength cap

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: the server, the engine server, a boss's strength,
fair play's shared code. Time box about 45 minutes. PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1322, branch
`claude/recluse-slow-moves`, head abc763ee (main merged in). Its brief: `notes/briefs/recluse-slow-moves.md` on `claude/director-notes`
(Eric's words on the 20 s moves and on his strength). The helper's log timeline: `notes/recluse-slow-moves.md` on the PR branch.

## Look hardest at
1. **The lost-try retry** (`recluse.ts`, `lobby.ts`, `lobby-do.ts`: `phase2Searching`, `lost`, `hisTryOut`, the wake on a fresh
   object). Can a try be sent twice and both answers land (two moves on one board, a move on the wrong turn or after the fight ended)?
   Can a fresh object wake and search when nothing is out? Does it hold across a deploy mid-phase-1 and mid-phase-2, and when a board
   has already ended? Is anything kept only in memory that a restart needs from storage?
2. **The strength cap:** `RECLUSE_ONLINE.strength`/`strengths` and `hisChoices` (the 60 cp window in cpFromExpected; mate in one
   always played; never an illegal or stale move; a move that hangs mate is never "within 60 cp"). `strength: "full"` really restores
   the old behavior. The solo boss, the bots' fallback and fair play stay unchanged.
3. **The move of `moveGroups` to `judges.ts`** and `fairplay-deep.ts`'s re-export: no behavior change for fair play or the judge.
4. **The measurement** (`packages/sim/scripts/recluse-strength.ts`, `reports/recluse-strength.md`): does it measure the code the lobby
   runs (`bosses/recluse-pick.ts`), and is "about 2,650" a fair reading of Eric's 2,500 to 2,750 ask?
5. **The second warm-up and the new log lines:** no extra engine cost beyond one wake; no player data in logs beyond what's logged
   today (no account ids or names where they weren't before).
6. The 8 new tests: each fails without its fix. No existing check changed; no guard test of Eric's rules may change.

## Output
Write `notes/review-recluse-slow-moves.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report. American English. Commits end with `Claude-Session: <your session URL>`, no Co-Authored-By.

# 1 v 1 detection: the fix round + a one-game fast path (PR #1120, branch claude/duel-detection). Opus, xhigh, alone. FULL lane

**Eric, Dec 1** (on "engine every move: flagged within 10 games, median 5"): "A cheater using every engine move should be flagged in about
25 moves, not 10 games. I mean, that's bizarre. That's way too many games."

Read `CLAUDE.md`, `docs/areas/fairplay.md`, the PR (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), its decision
`docs/decisions/2026-12-01-duel-detection.md`, the sim report `reports/fairplay-duel.md`, and the independent review (`git show
origin/review/duel-detection:review.md`). Work on `claude/duel-detection` (merge `origin/main` first).

**The review and the fast path together (the director's calls):**
- M2 and the fast path don't conflict: the fast path counts only **verified** moves (both devices agreed, or the engine server checked).
  Moves one device sent alone never carry a review by themselves (M2's cap stays for them); a game whose unverified moves would cross
  the fast path's bar goes to the engine server at the top tier and flags once its moves are confirmed.
- M1: a dispute on a player's own moves is evidence against them (two honest devices match exactly): top tier for the server, and
  repeated disputes against different opponents put the account at watch, as the review says.
- M3 (residents): every ranked game must be checked. Pick how residents' games are scored by the computing priorities (the residents'
  own runner scoring the person's moves is ours and counts as verified, if it runs where it can), and say what it costs; never leave
  them unchecked. If a resident game can't be scored at once, it is still scored later, never dropped.
- S5: same-device pairs count as disputed. S1-S4, S6, N1-N3: as the review says.

1. **Fix every must-fix and should-fix in the review** (nits as you judge), each with a test where it can fail.
2. **A fast path: flag within one game (~25 counted moves) when the evidence is that strong.** After each scored game, also weigh that
   game alone (and the last two together): a run of near-best moves an honest player at that rating essentially never plays, counting
   only moves with real alternatives (hard positions weigh more; forced or obvious moves count little or nothing, as the main score does).
   Its own threshold in `FAIRPLAY.duel`, set by the sim so honest false flags stay about where they are now (state the number; Eric's
   stance: a flag is a review with the rank held and a person decides, never a ban, so a few more reviews are acceptable, but say how
   many per 1,000 honest players). Rating-relative, so a strong honest player needs more evidence: report how many games an engine user
   needs at 1200, 1500, 1800, 2100 and 2400, and for a brand-new (provisional) account. If a device score is missing or disputed and the
   game crosses the fast path's bar, it goes to the engine server first (that's the "suspicious" priority) and flags once confirmed.
3. **Re-run the sim** with the fast path: the table as before plus "flagged after game 1 / 2 / 3" for every-move engine users, and the
   per-rating rows. Target: every-move engine users at typical ratings flagged after their first full game in most cases.
4. Update the decision note, `docs/areas/fairplay.md`, the PR body file (changed checks old → new).

Prove it: unit tests for the fast path (crossing and not crossing, a strong honest player's best game, a short game, forced moves), the
sim, typecheck, the touched e2e (`fairplay.spec.ts`). Push at each real step; PR body to `notes/pr-body.md`. Don't open PRs or wait on CI.
Commits end with only `Claude-Session: <your session URL>`, no model name. American English. Report in 10 lines when done.

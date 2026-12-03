# Boss rules engine audit fixes (Fable round 2, Dec 3): review/fable-bosses

Effort xhigh (rules, the judge, online sync). Boss lane plus the judges' rules: targeted + the boss kit + one quick review. Starts after
#1194 merges (step 1 reuses its judges' settle). Branch `claude/bosses-audit-fixes` from main. Read the review
(`git show origin/review/fable-bosses:review.md`) and its probes (six failing tests in `probes/`): each becomes a real test as it passes.

## The director's calls
1. **Power steps never rest on one device in a match that counts** (issue 1): first, `unvouch` when a step's answer (or "wait") stood on
   the host alone; then the step's ask goes to the checker and is settled as the boss's move is (same candidates on every device; the
   engine server decides a disagreement), so honest raids stay vouched. Measure the added engine calls per raid.
2. **The judge on a changed board** (issue 2): where a mark changes the replies the engine considers (a wall, a hold, a shield binding a
   reply), that round's scores don't feed the strike's victim or the final placing for anyone (unscored, the same for every player),
   unless scoring with the layer's legal moves is simpler: say which and why. Fix the "same rules" comments to say what's true.
3. **One runtime gate for a power's board edit** (issue 3 and the missing gate): one `setBoard` every power uses, refusing a position the
   kit would fail (an instant promotion, a king in check that can't be, …); a refused edit makes the power fizzle. Mammoth Slam's instant
   queen is the first test.
4. **One repetition rule** (issue 4, half): one function for the runner, `solo-check` and Chess960's base counting; seed 7078's honest
   battle passes. The forged base (probe 2b) is closed by the solo-pay change (notes/briefs/solo-pay-server-bosses.md); here, a base must
   be the position the replay holds unless a power's own edit made it (refuse otherwise), if that's small; else leave it to that work.
5. **A party floor's unplayable answer** (issue 6): fails closed to the engine's move, never chess.js's first legal move.
6. **Promises:** the Handbook's Last Stand and rage-meter lines say what's true (writing.md); rules.ts:455 and solo-check.ts:16 too.
7. **Clean-ups worth it now:** delete `ultimateNow` (no user since Nov 26). The kit also plays the natural meter, not only the admins'
   trigger. A long fuzz on a schedule through `.github/workflows/batch.yml` (nightly, sharded), not on a helper's box.
Not now (note them in the PR body): the three ways to stop a move, piece ids in the layer, `asBoss` swapping.

## For Eric
Chandy: a mate, then no input for the Dodge's three rounds, loses 193 of 200 (by his Nov 26 design). Should a won game need no further
input to stay won (e.g. no input counts as a dodge)?

Push at each step; `notes/pr-body-bosses-audit.md` on claude/director-notes; report in 5 lines. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).

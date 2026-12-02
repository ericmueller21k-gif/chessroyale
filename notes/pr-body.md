Follow-ups to #1131's review (`review.md` on `review/duel-detection-theory`): all five findings. Targeted lane (fair play data, small fixes).
Decision: `docs/decisions/2026-12-02-duel-detection-theory-followup.md`.

## What changed

1. **Hash collision (finding 1).** `build-theory.ts pack` walks every legal move from every set member reached from the start (474,403
   positions one move outside) and picks the FNV starting value under which none of them matches a member's hash. It's stored in
   `THEORY_DATA.basis` (`0x811c9dc6`, the second tried; the standard value had the review's 3 matches). The review's English line
   (…6.O-O Nge7 7.Ne5) now leaves theory at 7.Ne5, and that's tested.
2. **Reproducible set (finding 2 and the two nits).** The masters crawl is pinned to `until=2026-06` (`THEORY_DATA.until`). Re-crawled within
   the explorer's limits: 10,187 positions, the same set #1131 shipped (all 14,887 hashes match). The kept positions are committed in
   `packages/chess/data/theory-masters.txt.gz` (70 KB), and `pack` rebuilds from the repo alone at the bar the file records (500). The
   header's rate (about 2 a second) and the `.gitignore` comment are fixed.
3. **Late numbers (finding 3).** `lateNumbers`: `const missing = wanted.size - add.length;`, tested with an old side whose missing count
   held theory plies.
4. **The cap (nit 4).** `duelJudgePlies` counts `maxPlies` from the book as before theory, then leaves the theory plies out. Tested.
5. **Sim streams (nit 5).** `Math.imul(seed, K1) ^ Math.imul(shape + 1, K3) ^ Math.imul(idx + 1, K2)`, and the run stops if two careers
   share a stream. The pooled report was rerun on GitHub's runners (80 shards; the temporary workflow is removed in this branch). It's a
   fresh draw: held-out steady 6.8 (5.0 to 9.3) per 1,000 against 5.5 (3.9 to 7.7), prep at 2100 415 against 445, and engine users in
   range unchanged. Everything is inside the ranges' overlap, and the bars are unchanged.

## After the deploy

Run the admin relevel once: on the case page of each player with a 1 v 1 level, press "1 v 1 level" (`duel:weigh`). Stored levels
aren't recomputed by the deploy, so a level raised by theory plies before #1131 stays until that player's next settled game. Pre-launch
that's only test accounts.

## Player-visible changes

None.

## Checks

Added: `theory.test.ts` (the cap counted from the book; the review's colliding line leaves theory, `until` recorded) and
`fairplay-duel-detection.test.ts` (an old side's missing count holding theory plies clears). None changed or removed. Ran: typecheck,
`theory.test.ts`, `fairplay-duel-detection.test.ts`, `fairplay-duel.test.ts`, `duel-rules.test.ts` (66 of 66 pass). e2e:
`fairplay.spec.ts` and `ranked-1v1.spec.ts` (`theory-data.ts` changed), on CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvodgsUEbPZFWNchvM

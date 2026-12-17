# 1 v 1 end page: every crossing shows the right rank; top tiers count; an unranked game says why

Branch `claude/ranked-end-bars`. Fixes the Dec 17 ranked playtest's F02, F03, F07, F13 and F17.

**What players see**
- F13: a division lost shows the lower division at its top ("Gold III, 79 / 80") in the frame after the old one reaches 0, then counts
  down. "Gold III, 0 / 80" never shows.
- Going up, the full bar flashes under the old division, then the new division's name, emblem and empty bar come together. Before, the
  new name stood beside "80 / 80" for 0.65 s.
- F03: landing exactly on a division, a tier or a level crosses it. #1459 had already fixed the loop; this keeps it and tests every edge.
- F07: a game into, inside or out of Pearlescent or Transcendent counts "+20 RP" or "RP LOST 21" like any other, with the rank-up on the
  way in. A top tier's row reads "10 RP" with the bar full and no "/ 80", as home's row does.
- F02: an unranked game shows your rank as it stands ("Gold III", "45 / 80 RP", its emblem). The spot ends on "UNRANKED", "This game
  didn't count for rank." and "Only 3 games a day with the same person are ranked." (a test's clock on the live server: "Test games are
  never ranked."). The spot keeps its height as the result lands.
- F17: on a computer both strips show the new ranks once the result lands: yours from your outcome, theirs from their profile, read once.
- Crowd and Squads: a top-tier player's rank before a game stays that tier (`modeRankChange`), so the rank-up no longer opens after
  every game, as it did before this.

**How:** `packages/app/src/end-bars.ts` (new, pure) plans each count's stretches and crossings, XP's levels included. `EndScreen.tsx`
draws them, and every crossing sets the name, emblem, number and bar in one frame.

**Checks changed (old → new):** none removed or edited. Added: `packages/app/test/end-bars.test.ts` (16, with a sweep over the ladder),
a case in `ranked-leaves.test.ts`, and the test "into and out of a top tier…" in `e2e/ranked-tiers.spec.ts` (a division lost frame by
frame, Transcendent in and out, the unranked spot's words and height, a computer's strip). Four scenes: `duel-top-in`, `duel-top-out`,
`duel-division-down`, `duel-unranked`.

**Tests run:** typecheck clean; unit `end-bars`, `ranked-leaves`, `scenes`, `duel` pass; e2e `ranked-tiers.spec.ts` "a new tier opens
the rank-up" and the new test, phone and desktop: 4 passed. A per-frame recording of each rank scene at 390: name and number agree on
every frame.

Stills: branch `claude/ranked-end-bars-stills` (9d4274ae5): key-size sheets of the unranked page (light and dark), into and out of
Transcendent and a division lost, and the phone end page of every rank scene.

Lane: targeted (`EndScreen.tsx` is a shared foundation, so the PR's e2e runs every spec). Decision: `docs/decisions/2026-12-17-ranked-end-bars.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs94cxEWqUq1N4U51H

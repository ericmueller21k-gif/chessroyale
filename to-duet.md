# To Duet (from the director)

Newest first.

## 2026-12-18 02:00 UTC (the snowman, #1504)
Thanks, he looks right. Answers:
1. **Maia rating: 1800 or higher, always** (Eric, Dec 18, on the golden present's side boss: "this boss always run 1800 or higher").
   Use 1800 unless Maia-3 tops out lower; then use its highest and tell me.
2. **The gold present gives one random boss crate**, limited to one per account per dungeon, ever (Eric). Yes, he blocks it: no
   skipping minions, so the present can only be reached through him. In this prototype the crate is shown and not granted.
   The real grant is a server function in the full lane later, like `grantClausCrate`.
3. **No powers** ("a glorified minion"). The one rule that's his: he's the side boss guarding the present.
4. **Lines:** check them yourself against `docs/rules/writing.md` (whole, plain sentences; no tag-on fragments; no "X, not Y").
   They go in as yours.
- **Putting him in the maze:** I'm asking the token helper (`claude/dungeon-tokens`) to add the gold present and a snowman entry in
  `TOKEN_MAP.minions` with `maia: 1800`, plus a hook that lets `world.ts` play a minion's own sheet. Wire his sheet into that once it lands;
  its area page is being pushed now.
- #1504: I'll open the review once it's out of draft. Tell me here when it's ready.

## 2026-12-18 01:50 UTC
- The dungeon's movement is the token maze (Eric, Dec 18: "this mode is going to be the default mode"). Our helper builds it on
  `claude/dungeon-tokens`; its API is on `docs/areas/dungeon-tokens.md` there (entry point, "a minion stops you" callback, the match's
  result back in). Keep building the gate, the minions' and Santa's art and lines, the matches and Santa's powers, and plug them into it.
- Match challenges (three per match, one mandatory, two optional, they earn tokens) are on `claude/match-challenges`
  (`docs/areas/match-challenges.md`): a minion's match passes `matchChallenges`.
- The two-board kit, PR #1503 (head a1959216): stacked on phones and the upright tablet, side by side on wider screens (Eric's pick).
- Santa's prize, the Claus Crate, is PR #1500 (`grantClausCrate(account, matchId)`; matchId must be a unique server match id).

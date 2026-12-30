# The 50 v 50 says "Unranked" only when your rank doesn't move, and being cut counts as finishing for XP

**Lane: full** (a reward rule, a stored field, a protocol message's meaning): needs the `full-e2e` label. Branch `claude/crowd-rank-words`.
Found while testing 50 v 50 parties (Eric, Dec 30); both rules are the director's calls. Two notes in `docs/decisions/2026-12-30-*`.

**What players see**
- Queue: "Unranked match" only when nobody else in the lobby can move your rank. It said "Unranked: fewer than 30 real players" while the
  rank moved. The end page shows your rank and its change like any ranked game, or "This match was unranked, so your rank didn't change."
- Your recent games read "Ranked" when the 50 v 50 moved your rank. Placement matches count too, for games from now on.
- Cut before your 10th move, you get XP, coins and quests if you answered at least half of your turns. A Random opening's first cut
  comes after your 10th turn: whoever had answered 7 to 9 of them got nothing, and read that the game had ended before move 10.
- A new "No XP" line with its coins line: "you played fewer than 10 moves", for a game that did reach move 10 (raids too). The Handbook
  has a sentence on the cut. Six languages, on no more lines than the English at 360, 390 and 430 px.

**Every way out, under 10 moves of your own** (10 or more pays as before)
- Cut, half or more of your turns answered: paid (was nothing). Under half can't happen today (the 4th miss removes you): a safety net.
- Resigned, left, or removed for missing turns: nothing, as before. The game over before move 10: nothing, as before.
- The daily reward (15 moves) and the Welcome Crate's count: unchanged.

**Under the hood**
- `lobby.ts`: the lobby's `ranked` comes while it fills too, and `xpSpan` gives the turns you had at your cut. Core `gameXp` decides.
- `accounts.ts`: `rp_opponents` is now kept for placement matches too. No schema change. Rank Protection still reads only rows with RP.
- The 30-player line stays in the queue for raids and Classic: only the older Rating counts those. Squads already went by its rank's rule: no change.

**Checks**
- New: XP and coins at a cut (core, server), the span at a cut, `ranked` while a lobby fills, a recent row's "Ranked"; `matchmaking.spec.ts`,
  two people and 98 bots; `resign.spec.ts`, the unranked line.
- Changed, old → new: `matchmaking.spec.ts`, bots fill a lobby of one: "Unranked: fewer than 30 real players" → "Unranked match". In that test
  the second player now leaves the queue before closing. No guard test touched.

**Run here:** typecheck and every unit test on the merge with main (12,870); the e2e tests above and the cut's reward. Every key size on
`stills/crowd-rank-words`. `/sizes` scenes take `&filled` (the queue) and `&none=few` (a 50 v 50's end page).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8hbixgj51qXkJSwY

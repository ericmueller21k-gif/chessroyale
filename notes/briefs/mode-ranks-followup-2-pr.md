Title: Ranked 50 v 50 and Squads: the Resign cost line only when the match counts, and #1263's last nits

## What changed
- **The cost line, fixed at the cause (#1263's review, the two rare lobbies after B1).** The lobby message's optional `ranked` now means
  "this match counts for ranks": a ranked lobby with someone to compare with (core `crowdCounts` / `squadsCounts`), worked out from the
  same entrants the results are written with (`crowdEntrantsOf` / `squadsEntrantsOf`, moved beside their lobbies; callers changed only
  their import). The app drops its own guess (`crowdOthersReal` / `squadsOthersReal` stay for the result screens' words). No new field.
- **N1:** a Squads rank wait ends at an answer with its XP and no rank (ranks paused meanwhile): unranked, no more asks.
- **N2:** `modeRankParts`' `late` case is gone: only its own unit line reached it (50 v 50's podium never waits).
- **M1:** a "squads resign confirm" shot in `scripts/screen-stills/mode-ranks.spec.ts`, measuring the box, its sentence and both buttons
  whole at each key size. All 8 are whole (360 × 640: five lines); no layout change.

## What players see
- Resign in a matchmade 50 v 50 or Squads match with only bots, only your own party or only guests: no "…costs 10 RP more." line.
- Squads results while ranks get paused mid-wait: "Unranked match" at the next ask, not "Your rank will show on your profile" minutes later.
- No new text. Still accepted (decision note): a seat whose record read failed, or a judge whose own job went unchecked, may still see it.

## Checks changed (old → new; none guards an `eric.md` rule)
- `lobby-do-mode-ranks.test.ts` "a public 50 v 50 says it counts …; a private lobby doesn't" (one person, the object) → removed; now
  `mode-ranks-store.test.ts` "the lobby says it counts … only with someone to compare with" (the lobby itself: bots only, your party only,
  guests only: none; one outside player: everyone; private: none).
- `squads-mode-ranks.test.ts` "a matchmade lobby says it counts …; a test lobby doesn't" (one person) → "the lobby says it counts … only
  with two squads or more with a person" (your party alone, one read among unread: none; another squad with a person: all; test control: none).
- `ranked-leaves.test.ts`: the `late` → "See profile" line removed with its branch.
- New: `mode-rank-wait.test.ts` "ends at an answer with its XP and no rank" (fails on the old code).

## Tests
Typecheck. Unit tests of core, app and server: 420 files, 6461 passed. Locally (`--trace off --retries 0`, phone): `e2e/resign.spec.ts`
(5) and `e2e/squads-play.spec.ts:169` passed. Stills: branch `stills/mode-ranks-followup-2` (the sheet and 360 × 640).

Lane: targeted (server lobby messages, the app's exit notes). CI runs everything: `protocol.ts` and `lobby.ts` are shared foundations.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKop7DkpBs7UnHhUF

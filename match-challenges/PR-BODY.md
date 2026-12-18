## Match challenges (Eric, Dec 18): a kit for the dungeons

**What changed**
- Core (`packages/core/src/challenges.ts`, settings `MATCH_CHALLENGES`): 15 challenges as data (words, goal, reward `{ piece, count }`, required or bonus) with a test over the move list; `pickChallenges(seed)` deals one required and two bonus (never a clashing pair); `challengeResult` clears only a win with the required one done and pays only then.
- Device (`packages/app/src/match-challenges.ts`): `ChallengeTracker` reads the boss board's moves after every update (new moves only; a power's changed position read from its base), notes when each was done, plays the quest-done sound, and gives the result at the battle's end.
- Wiring: `startSolo("raid", { matchChallenges: { seed } | { ids }, onChallenges })`, stored as ids on `Settings.matchChallenges` (a resumed battle keeps them). Test switch `?challenges=1 | <seed> | id,id,id` (admins and local). `startTwoBoardMatch` isn't wired (not on main yet).
- Docs: `docs/areas/match-challenges.md`, `docs/decisions/2026-12-18-match-challenges.md`, README row.

**What players see** (only with challenges on: no battle today has them)
- At the battle's first playable frame, the three slide in over the board one at a time, hold and fly into the corner; taps go through.
- A tab ("0/3") above the board's top-right corner. A tap opens the list (Required or Bonus, words, "4/6", the reward); another closes it. The boss bar keeps the tab's room, so a boss's prop sits clear of it.
- A challenge done: the list opens by itself with a check and the quest sound, then closes after 2.2 s (that list takes no taps).
- The result screen: a Challenges card (the end screen's width) with each one done or missed and "You earned" the pieces.

**Checks**
- New: `packages/core/test/challenges.test.ts` (every challenge met and missed, the pick, the result), `packages/app/test/match-challenges.test.ts` (move reading, bases, tracker), `e2e/match-challenges.spec.ts` (new area in `e2e/areas.json`), and a `@perf` check of the intro (`e2e/perf.spec.ts`).
- No existing check changed or removed. No guard test touched.
- Lane: targeted (the director decides). `packages/core/src/index.ts` gains one export line, so the PR's e2e run is the whole suite.
- Stills: branch `claude/match-challenges-stills`, `match-challenges/` (every key size, five moments; the seven bosses with a bar prop, phone and computer).

# Match challenges

A reusable kit (Eric, Dec 18, for the dungeons): a solo boss battle can carry three challenges, one required and two bonus ones,
each earning pieces. You still have to win. Decision: [2026-12-18-match-challenges.md](../decisions/2026-12-18-match-challenges.md).

## How it works today

- **A challenge is data** (`packages/core/src/challenges.ts`): an id, its words, a goal, a reward (`{ piece, count }`), required or
  bonus, and a test over the moves played so far. Its progress comes from the move list alone (chess.js-style verbose moves:
  `color`, `piece`, `from`, `to`, `captured`, `promotion`, `flags`, `check`), never from the screen, so the same game always gives
  the same result and a server can check it later by replaying the game. Moves a boss's power makes between turns aren't moves
  (a burned piece isn't "lost").
- **The list** (15): required: lose a piece, castle, move the same piece twice in a row, give check 3 times, capture with a pawn
  twice. Bonus: capture 6 pawns, both rooks, both bishops, both knights, their queen, the same piece 3 times in a row, promote,
  en passant, win without moving your queen, win in 30 moves or fewer, lose your queen. Two of them ("win without…", "win in…")
  are met only by the win and can fail on the way; queen-stays and lose-queen are never dealt together.
- **A match's three**: `pickChallenges(seed)`, one required and two bonus, the same for the same seed; or named ids (the first is
  the required one).
- **The result** (`challengeResult`): cleared only by a win with the required one done (`clearNeedsMandatory`); pieces are paid
  only when cleared (`payOnlyWhenCleared`), merged by piece.
- **On the device** (`packages/app/src/match-challenges.ts`, `ChallengeTracker`): reads the boss battle's board after every update
  (only the new moves), notes when each challenge was first done, and plays the quest-done sound (`questDone`) for it. At the end
  (`SoloMatch.finish`) it takes the verdict and tells the start's `onChallenges` once.
- **On screen** (`components/MatchChallenges.tsx`, `match-challenges.css`), on the play screen and the boss's screen alike:
  - At the battle's first playable frame the three come over the board one at a time: each slides in, holds and flies into the
    corner (`introCardMs` each). Taps go through to the board.
  - Then a tab ("0/3") sits above the board's top-right corner, on the boss's strip, never over a square. A tap opens the list
    over the board's corner (required or bonus, the words, progress such as "4/6", the reward); another tap closes it. The boss
    bar keeps the tab's room for the whole battle (`mc-room`: a computer's bar gives up the prop slot's right, a phone's its bottom),
    so a boss's prop there (Babur's pump, Hollow's bulbs, Chub & Chirp's counts) sits clear of it.
  - A challenge done opens the list by itself with a check for `doneOpenMs`, then it closes. That list takes no taps.
  - Each moment is timed from when it began (kept on the tracker), so a screen drawn again mid-way carries on.
  - The result screen shows a Challenges card (the end screen's width) with each one done or missed and the pieces earned.

## Using it (the dungeon's start)

```ts
startSolo("raid", {
  matchChallenges: { seed },            // or { ids: ["castle", "promote", "en-passant"] }, the first required
  onChallenges: (r) => { /* r.challenges: [{ id, done }], r.rewards: [{ piece, count }], r.cleared */ },
});
```

Only a boss battle alone (not a Solo raid with bots). The start turns the option into ids on `Settings.matchChallenges`, so a battle
resumed after a reload keeps its three (the `onChallenges` callback isn't kept: read `match.challenges.result` instead).
`startTwoBoardMatch` takes the same two options (`onChallenges` once a round, before `onResult`): one tracker for the match
(`SoloMatch.shareChallenges`: each board reads into its own slot), the three counted over both boards (`challengeProgressOn`: counts add
up, a run "in a row" is one board's, a win-only one is missed if either board misses it). Its tab sits in the top line left of the gear;
the intro flies into it. [2026-12-18-two-boards-challenges.md](../decisions/2026-12-18-two-boards-challenges.md).

## Settings

`MATCH_CHALLENGES` in `packages/core/src/settings.ts`: each challenge's goal and reward, `clearNeedsMandatory`,
`payOnlyWhenCleared`, `introCardMs`, `doneOpenMs`.

## Tests and tools

- `packages/core/test/challenges.test.ts`: every challenge met by a short move list and missed by another, the pick, the result.
- `e2e/match-challenges.spec.ts`: the intro shows three, the tab sits above the board, a tap opens and closes it, a challenge done
  opens it and it closes, the result card lists the reward.
- Test switch (admins and local): `?challenges=1` (three by a random seed), `?challenges=<seed>`, or `?challenges=id,id,id`, on any
  boss battle started from Boss Battle.

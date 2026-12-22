# Brief: the two-board fight pays what one normal minion pays (Dec 22)

Branch `claude/two-boards-xp`, from main. Eric, Dec 22, asked whether the fight on two boards in the Holiday Dungeon should pay the same XP and coins as one normal minion: "same xp". Today it pays nothing: no game is
recorded, and the result page says so (`docs/areas/two-boards.md`, "Not on the server"). Read that page, `docs/areas/accounts.md` and the decision notes on a minion's rewards first.

- **One fight, one reward:** a two-board fight is one game: won, lost or left, it pays exactly what one normal minion's fight does there (XP, coins, daily limits, streak, quests, stats), never twice, never more
  for two boards. First write down, from the code, what a normal minion's fight pays and through which report, then send the pair through that same path. Don't build a second one.
- **Which numbers go in the report** (moves, minutes, accuracy): the fewest that can't be used to earn more than one fight would. Say what you chose and why.
- **The server checks it as it checks a minion's fight:** no more trust in the device than today, and a report sent twice, late, after a reload or from two tabs pays once. If a check today can't read two boards, tell me before
  loosening anything. A weakness that works today goes to me by message only, never in a public file.
- **The result page** shows the XP and coins the way a normal minion's does, at every key size; the line saying nothing is paid goes away. No new words if the normal page's do.
- Guests: as for a minion.

Not yours: App.tsx, GameInProgress and dungeon-tokens/ are in #1653, which merges soon: start from it if it's in main. Champions on sale is another helper's.

Full lane (coins, stored data): a fresh reviewer comes after you, label `full-e2e`. A money or coins number changes nowhere. PR body (at most 40 lines) to `notes/pr-body-two-boards-xp.md`, a sheet of the result page to
`notes/sheets/two-boards-xp.png`. One push when done, then the full sha to me and the layout watch (session_01JuCWRu7VBPuoGq9pCztUtj).

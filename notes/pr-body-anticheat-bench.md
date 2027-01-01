# The bench: an admin page that times a volunteer's own moves and copied ones

Our timing checks rest on guesses about how long it takes to copy a move by hand. At `/bench` an admin plays the practice bot on the real 1 v 1 screen, on their own and through a second board, 25 moves a game, and copies the seconds of each move to send to us.

**For players:** nothing changes. `/bench` is home for anyone who isn't an admin. The games give no rank, coins or record, nothing that judges people reads them, and they stay on the tester's device.

**In the code**
- `packages/app/src/bench/` (the page, the game, the recorder), `BENCH` in settings.ts, `/bench` as a front-door page.
- `BotDuel` takes an optional color and time control with no vote, and `engineMove` is `protected`. Other bot games play as before.
- `scripts/bench-read.ts` reads the files; `docs/fairplay-bench.md` is the tester's guide.

**Checks:** new `packages/app/test/bench.test.ts` and `e2e/bench.spec.ts` (admins only; a game recorded and nothing about it sent; the copied file has no name). Changed check: `no-english.test.ts`, the list of our own pages left in English: dev, sizes, scenes, rush and three others → the same plus `bench/`. No other check changed or removed.

**Lane:** targeted. Stills of all eight sizes: `stills/anticheat-bench`, 2207ebb8.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrKe63kQKLC1KL7T1G

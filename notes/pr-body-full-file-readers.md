Fair play: two more checks in the full file, on trial, and its 1 v 1 checks leave out prepared moves.

Follows the full file's PR. Logged only, as the file is: nothing acts on it.

**What changes**
- **Two new checks, on trial** (stored in the file, out of the sum and off the page): a player's hard moves against their own play on the rest, and every move of their games together. Both read the newest 25 games, each from move 15 on (`FAIRPLAY.file.fromMove`). New file: `packages/anticheat/src/fitted-readers.ts`.
- Their numbers were fitted on 236 honest public players (Lichess open database, CC0) and are in `FAIRPLAY.file.fits`.
- **The 1 v 1 checks already there start at each game's 5th judged move** (`FAIRPLAY.file.skipMoves`), since people play their prepared moves before it. A cleared game gives no reading any more, because what's kept of it doesn't say which moves came first; the file says how many were left out.
- **Readings of the same games average how much likelier each says**, not the logs of it, so a weak one beside a strong one no longer halves it.
- The page says that longer preparation can still read high, and that the total isn't known to say more than the strongest single check.
- `reading.ts` holds what the Readers share, moved out of `full-file.ts` as it was.

**What a player sees:** nothing.

**Measured** (the ideas lane, on 30 honest public players the fit never saw, over 25 games): none reads 20 to 1. With 6 moves a game known past theory, 1 of 30 does on each check; with 8, 8 and 9 do. That's why they're on trial.

**Changed checks (old → new)**, all in `anticheat/full-file.test.ts` and `fairplay-duel-detection.test.ts`:
- The reading's name: "1 v 1, every move" → "1 v 1, against their level".
- A cleared game: read from what was kept → left out, and said so.
- The sum's average: of the evidence → of how much likelier (30 to 1 and 2 to 1 make 16 to 1).
- The line for games left out: "no counted move" → "no counted move past the first 4".

New: `anticheat/fitted-readers.test.ts`, one check in `full-file.test.ts`. None guards a rule in `docs/rules/eric.md`.

**Tests:** on the follow-up by itself (on f181a54d0), the typecheck and every unit test of `packages/server` (4,146), `packages/app` (5,648, 4 skipped), `packages/core` and `packages/anticheat` (892 together) pass. e2e has not run: the PR runs all of it.

**Lane:** full (`full-e2e`): fair play. Docs: `docs/areas/fairplay.md`, `docs/decisions/2027-01-01-full-file.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs3axvKCT5PbJUkcMH

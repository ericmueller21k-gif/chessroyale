# 1 v 1's code

First `explore-1v1-common.md`. Yours is the **code** half: `packages/app/src/screens/Duel.tsx`, `duel.ts`, `link.ts`, `components/Duel*.tsx`, `DuelStage`, the search (App.tsx, home's rows, the bar), `packages/chess/src/duel/`, `packages/server/src/duel-room.ts`,
`duel-do.ts`, the queue's 1 v 1 parts, the rank after a game, and their tests.

- **Correctness first:** races (two moves at once, a move as the time runs out, a draw accepted as a move lands, a reconnect during the vote or the end), states that can't be left, answers arriving late or twice, timers left running, a clock that can drift
  from the server's, a rank counted twice or not at all. Write a small throwaway test to prove what you suspect, and put its text in the report.
- **Speed:** what is drawn again on every clock tick or move that needn't be, work on the main thread at a move, what's loaded before the first move, memory over 20 games in a row. Measure it.
- **Shape:** `duel.ts` (1,294 lines) and `Duel.tsx` (1,085) do a lot. Where would a split or one shared piece make mistakes less likely? Two ways of doing the same thing (1 v 1, Cup, town, bot; phone and computer), dead code, comments that no longer hold.
  Only what pays for itself: say which past bug it would have prevented.
- **Tests:** which important behaviors have none, and which tests are slow or have failed by chance (`notes/STATUS.md`, `docs/history/lessons.md`), with their causes.

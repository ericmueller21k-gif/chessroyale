# A search's first ask is answered at once, so a Cancel is never lost

**What was wrong.** On main, `autochess-online.spec.ts:168` needed its retry: Bob was paired, and Ann stayed on "Finding opponent…".
The server held a search's first ask for up to 2.5 s, and the app learned its ticket only from that answer. A Cancel pressed meanwhile
couldn't be told, so the canceled search stayed in line. Bob was paired with it, the late Cancel ended that game, and Ann's new search was
alone in line. This is a bug in the game, and ranked 1 v 1 had it too: there, the player who had canceled could also be charged a dodge.

**What changed.** In 1 v 1 and Auto chess, the first ask waits only for the pairing it starts, then answers with the game or the ticket
(`matchmaker.ts`, `ask`). The asks after it are held as before. The other modes are unchanged.

**For players.** Cancel in the first seconds of a search works at once, and nobody is paired with someone who has canceled. No new text,
nothing moves on screen.

**Changed checks (old → new).** No assertion changed or removed, and no e2e test changed. In `duel-queue.test.ts`, three setups changed:
- "the whole way: both asks out": the new search's held ask was its first → its next one, with its ticket.
- "two devices' asks held on one ticket": two first asks → two asks with the ticket.
- "a game whose opening throws": Ann and Bob now queue 5 ms apart (the old hold used to separate them).

**New tests.** One each in `duel-queue.test.ts` and `autochess-do.test.ts`: the first ask answers with its ticket at once, and after a
Cancel nobody is paired with that search. Both fail without the fix.

**Tests run.** Typecheck; all of `packages/app/test`, `packages/server/test` and `packages/core/test` (10,419 passed, 4 skipped); on the
phone project, `autochess-online.spec.ts:168` and `:297` and `ranked-1v1.spec.ts:1055`. A throwaway spec that delayed Ann's second search
failed as main did before the fix ("Finding opponent…" from 0:01 to 0:05) and passed after it.

**Lane.** Targeted: the queue's logic.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrbusV7BQMcLfPQqt9

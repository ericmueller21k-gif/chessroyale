# 1 v 1: a dropped game socket says "Reconnecting…"; a move made then waits on the server with your clock running (F04)

Branch `claude/duel-reconnect`. Fixes the Dec 17 ranked playtest's F04. A dropped socket showed nothing. A move made then was drawn as played, with the clock stopped and "… is thinking", while the server still had that player to move. When the socket came back, their clock jumped from 1:23 to 1:13.

**What changed for players**
- When your game socket drops, the status line says **"Reconnecting…"** in red in its usual place: under the board on a phone, and in your strip's chip on a computer. The board and the panels stay where they are.
- Your move is still drawn at once, but the turn, your clock and the move list stay the server's until it answers, so your clock keeps running. While the socket is down, or after 0.6 s without an answer (`DUEL_LINK.pendingShowMs`), the move's squares take the premove color. On a live socket the line then says **"Sending your move…"**. The board takes no other move meanwhile, but premoves still work.
- Retries wait at most 2 s (`DUEL_LINK.reconnectMaxMs`; other modes wait up to 8 s). The move is still sent again on reconnect and is never played twice. A refusal puts the board back.
- New text: "Reconnecting…", "Sending your move…".

**How**: `NetDuel` no longer edits the server's view on your move. It keeps the waiting move apart (`pendingMove`) and draws it through the snapshot's `fen` and `lastMove` (`pending`, `reconnecting`). The screen reads `linkShown()`. Crowd and Squads have no reconnect state to reuse. They reconnect silently with the same backoff.

**Changed checks (old → new)**: none changed or removed. Added:
- `packages/app/test/duel.test.ts`: 3 tests. One checks that a waiting move leaves the turn and clock running and that the answer plays it. One covers a refusal or end dropping the move. One covers "Reconnecting…" at once, resend on the new socket, and retries ≤ 2 s.
- `e2e/ranked-1v1.spec.ts` (a guard spec, but only a new test is added): "a dropped socket (F04)". It cuts White's socket and checks "Reconnecting…" with the board box unchanged. A move made while cut is waiting (2 premove squares), White's clock is `on` and ticking, and Black's game is unchanged. After the socket returns, the move is played on both screens.
- Scene `duel-reconnecting` (packages/app/src/scenes.ts) for the key-size sheet.

**Lane**: targeted (29 specs plus the smoke set; the numbers sit in their own `DUEL_LINK` so `RANKED_1V1` stays untouched and the run stays targeted).
**Local**: typecheck clean; `duel.test.ts` and `scenes.test.ts` 24/24. e2e: the new test, the checkmate-by-taps and reload/draw tests, and both premove tests in `board-tools.spec.ts` (phone and desktop), 5/5 passed.
**Stills**: `claude/duel-reconnect-stills` (commit 74ede9e): the key-size sheet in light and dark. Note: `docs/decisions/2026-12-17-duel-reconnect.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu5YqbvAvPV5Nt48SN

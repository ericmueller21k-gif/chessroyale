# 1 v 1: a tap already on its way never presses a result's button, no "Reconnecting…" flash, and a silent Colosseum engine no longer stops the game

**What a player notices**
- The end page's buttons (Play again, Back to event, Home, Back to town) take taps 0.6 s after the page opens, as a draw offer's do. Before, on a phone, a tap meant for the board or for Resign's Cancel could press Play again or Home as the game ended. A tap in that time is dropped. The buttons look the same throughout.
- Coming back to the page with the connection gone, a reconnect that takes under 1.5 s shows no "Reconnecting…". One that is really down is said up to 1.5 s later than before.
- Colosseum: if this device's Stockfish goes silent, the fighter plays a random legal move 5 s after its thinking time and a fresh engine takes over. Before, the game stood still for good. A late move from the replaced engine is dropped.

**Measured (localhost)**
- Phone 390 × 844, Resign's question open as the other player resigns: the end page came 58 ms later (one run), with Play again under both of the question's buttons.
- Back with the socket already closed, after the change: down 14 to 25 ms, "Reconnecting…" shown 0 ms, 6 of 6 returns.
- Nothing to fix: a move reaches the other player's page in 24 to 28 ms (median), 65 at most, over 60 moves (one run a layout). Frames over 20 ms: 1 in the first 20 plies, 0 in the next 40 (phone, computer, Focus mode). Memory flat at about 15 MB.

**Lane:** targeted. No layout, text or color changed, so there are no stills and no key-sizes sheet.

**Tests**
- New: `packages/app/test/colosseum-engine.test.ts`, one test in `duel.test.ts`, one in `e2e/finisher-1v1.spec.ts` (phone). Each fails on the old code.
- Changed checks, old → new: none.
- App, server and core unit tests: 10546 passed, 4 skipped, none failed. Typecheck passes.
- finisher-1v1, focus-mode, colosseum, ranked-1v1, ranked-1v1-browse, ranked-tiers, town-ranked and events, both projects: 107 passed, 6 skipped, 1 failed.
- The failure: `ranked-1v1.spec.ts:480`, the board 84 px from the chat right after the window is made a tablet's (24 allowed). The same test then passed 10 of 10 on this branch. Main wasn't seen to fail it. This branch changes no CSS, and the page's heights are the same on both builds. The likely cause, not proven: it reads once, before the board has its new width.

**Not checked:** a real phone; the end words in languages other than English; the `@perf` specs; the fair-play judge (read only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRtkwfBto41QYM97TY4

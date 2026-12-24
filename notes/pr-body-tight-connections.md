# What you press as the connection drops isn't lost, and a search survives a change of network

**What changes for players**
- **1 v 1 search:** a phone that changed networks just as an opponent was found kept searching, or was told "You're already in a 1 v 1 game", and the opponent got a no-show. Now it asks again after 6 s and gets its game. Auto Chess's search asks again the same way.
- **1 v 1:** a time-control pick, Resign, a draw offer and its answer, pressed in a drop, go again once it's back.
- **Leaving with no connection** (1 v 1 after Resign, 50 v 50, Squads, parties) is told to the server once there is one. The others used to wait for someone who had left. Coming back in first takes the Leave back, so Cancel then PLAY keeps your seat.
- **50 v 50 and Squads clocks:** one late message (the app put away) could show 8 s too many. They keep the quickest message's time, as the 1 v 1 does. In every mode, setting the phone's clock mid-match no longer leaves the wrong time up for 5 minutes.
- **Parties:** a silent connection is noticed and made again, as in a match.
- **Back in the app** with a reconnect stuck, a new try goes out at once.

No words, screens or rules changed.

**Lane: full.** It touches ranked matchmaking (`matchmaker.ts` `duelNext`, `queue.ts` `pairedBy`), so it needs a second reader. The one-game-at-a-time rule stands: another tab, device or later search is still refused.

**Changed checks (old → new)**
- `duel.test.ts`, the server's clock: reads `d.offset` → `d.clock.offset`, same numbers.
- `duel.test.ts`, the shared link: its `document` stub keeps its listeners; one check added (a stuck try, back in the app).
- `autochess-online.test.ts`: `OFFSET_KEEP_MS` comes from `link.ts`, was `duel.ts`.
- New: `duel-drops.test.ts` (32), `parting-word.test.ts` (5), four in `duel.test.ts`, one in `duel-queue.test.ts`. No check removed; none in `docs/rules/eric.md` touched.

**Tests**
- 46 unit test files that use this code: all 802 passed. Typecheck passes in every package.
- 4 existing browser tests pass on a phone: the dropped socket (F04), Cancel then PLAY, two in Auto Chess. CI will run every browser test.
- By hand, real browsers on a local server, connection cut or silent: 1 v 1, 50 v 50 and Squads for 1 to 125 s, Auto Chess for 1 to 75 s.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtgF8BGFqqJdbofuHh

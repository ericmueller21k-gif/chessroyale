# Title: Engine fixes: each position searched once on a device, and a device that takes over the scoring gets its full time

Two fixes from the engine audit of Dec 23. Full lane: scoring and fair play.

**What changed**
- **Each position's top moves are searched once on a device, outside a boss battle.** The eval bar has been off since Nov 1 but still searched every position, and the cache dropped a search it had to start itself. `TopMovesCache` now keeps what it starts (a failed search isn't kept), and the bar searches nothing outside a boss battle. In one it still works the value out, because the God King's lines read it (`EvalBar`'s `read`).
- **A device that takes over the scoring gets its full time** (`LobbyRecord.scoreAsked`), as one that takes over the boss's move already does. `JUDGES.hostAsks` (3) devices a round can get it as others leave, and the next gets the time left, so a round always ends and is no longer with more people in it.
- **A device told the engine server re-checks its close calls stays told for the round,** however often it's asked again.
- **Not built:** solo's re-checks on the player's own computer. They would take 2 to 4 times as long at the depth that's as fair; the numbers are on the engine's area page.

**8-line searches on one device in about 70 seconds** (repeats in brackets; local browsers sharing one machine)

| Mode | Before | After |
|---|---|---|
| 50 v 50, 3 browsers, quick picks | 22 to 26 (9 to 13) | 9 to 13 (0) |
| 50 v 50, 3 browsers, a pick after 4 s | 13 to 15 (5 to 7) | 5 to 7 (0) |
| Raid, 2 browsers | 43 and 51 (25 and 33) | 16 and 21 (0 and 5) |
| Solo boss battle | 49 (32) | 30 (10) |

**The scores are the same:** each device's answer was compared with a fresh engine's on the same job. All 122 after the change match exactly, as did all 126 before it.

**When the scores come:** with a pick after 4 seconds, the wait's median went from 1.5 to 1.7 s down to 1.2 to 1.3 s (8 rounds, one run each). With quick picks and three browsers sharing 4 cores it was 0.1 to 0.35 s longer, and the cause isn't proven.

1 v 1 and Squads use neither the cache nor the bar, so nothing changes there.

**Player-visible changes:** none.

**Changed checks, old → new:** none changed or removed. New: two in `top-cache.test.ts`, six in `device-trust.test.ts`, and `judges.spec.ts` also checks that neither device searches a position twice. The main check of each fix fails without it. No guard of `docs/rules/eric.md` is touched.

**Tests, with main merged in (#1743):** the typecheck passes for the app, server, chess and e2e, and so do 11 unit test files (247 tests). `judges.spec.ts` (made for the computer project only) and `eval-bar.spec.ts` pass on the computer project; `eval-bar.spec.ts` passed on the phone before the last changes. CI runs every spec for this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRueunyiJpZcE1EnXv9

# 50 v 50: a vote stored once, a message to everyone written once

Built on #1630, now on main. The hunt's findings 1 and 2 (`notes/hunt/crowd.md`), and its early vote close.

## What changed
- **A vote** kept its own copy of the whole vote for each of 100 people. Everyone now shares one, so it's stored once (`castVote`).
- **A message to everyone** is turned into text once (`messageTexts`), and the sockets are listed by player once an event (`sendList`). A socket's attachment is written in one place (`attach`), which clears that list: at `hello`, in `refuseResident`, and as a socket opens.
- **Differences from the hunt's patch:** only the last message's text is kept, and it's rewritten when the clock moves. Who's still connected is still read from the sockets.
- **Pre-game votes** close 1 s after the last vote they wait for, the bots' included (`VOTE_CLOSE_MS`). Everyone is sent the new closing time, so the timer bar on screen runs to it.

## What players notice
- With only people in the lobby, the votes before the game end sooner once everyone has voted, and the bar drops to the last second. With many bots, no change. No new text.
- **Every mode's move timer:** the shared `TimerBar` now draws its first frame from the start (`fill: "both"`, was `"forwards"`). Before, a new time could show a full bar for one frame. Nothing after that frame changes.

## Measured (local only, 100 people, the hunt's own scripts)
| | Before | After |
| --- | --- | --- |
| Server work in the same 52 s | 10.1 and 10.4 s | 2.0 and 2.0 s |
| Pick to answer, middle | 21 and 23 ms | 10 and 11 ms |
| Kept messages stored per vote | 2,266 KB | 23 KB |
| Everything stored per vote | 2,332 KB | 88 KB |
| Stored in a 24-turn match | 967 MB | 158 MB |

- All measured before the merge of 99f6327f, and not repeated since. "After" is before the early vote close. With it, one run did 2.1 s of work, playing more turns in the same 52 s (147 picks, about 105 before). The slowest 5% of picks varied too much to compare: 43 and 151 ms before, 75 and 28 ms after, 18 ms in the last run.
- Before the early close, a 24-turn match sent every player the same bytes in the same order as the old code. A 20-person, 10-round raid still does.
- Old code read the new store and new code read the old one, in a vote and mid-turn: the same messages both ways (a one-off check).
- 1 v 1 and Squads have their own rooms, which this doesn't touch.

## Checks
- New: `server/test/lobby-do-one-copy.test.ts` (6): one copy stored; the old store read; a second tab, a drop and a return; a refused resident; who sees picks; the text never old. Three fail if `attach` stops clearing the list.
- New in `lobby.test.ts`: when a pre-game vote closes (someone still to vote, dropped or leaving; with bots).
- Changed or removed: none. No guard in `docs/rules/eric.md` was touched.
- Local, on 99f6327f: typecheck; server and core unit tests (3,709) and the app's (4,370) pass, 4 of the app's skipped. One app test (`stand-on-page.test.ts`) timed out at 5 s with three jobs running at once, and passes alone. E2e, all green: on a phone, two players' queue chat, the online clock and all of `matchmaking.spec.ts` (8 tests); on a computer, "Play now" (the votes before the game). The reopened app's test passed 3 more times in a row.

## Lane
Full (`full-e2e`). A fresh reviewer read it at a742be3b (MERGE); their two small points are in 42883cc6, read by the director.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRu6mWsGpFG8njRvumv

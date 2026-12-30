# Back on the page after a sleep: the 50 v 50 and Squads ask for the match afresh, so the clock is right

**The problem.** A phone's own clock can stop while it sleeps. The app then took a message that had waited for it as just sent, and the turn's clock was wrong by that wait.

**What changed**
- 50 v 50, boss raids and the Hidden Boss's room: shown again after more than 5 s hidden in a live match, the page asks for the turn on a second socket, made beside the first. It takes over at its first word, so the server never sees the player leave. Squads sends its `sync` on the socket it has.
- What waited for the page while it was hidden never sets the clock, also when it sleeps again before the answer comes.
- A turn sent again keeps the pick, a power-up's moves, the boss's strike and fair play's look-away count, and is drawn once.
- Server: the hello has an optional `awake`. For a seat that never dropped, `connect()` changes nothing: the host stays ready with Maia, and another player's waking asks nobody for work. A seat that did drop comes back as before, whatever `awake` says.
- The waking host's own work is sent once more, as it may have gone with the old socket. Its page skips a repeat of engine work already under way, for up to 5 s, unless an answer of it may have been lost.
- The boss's checker, back on a new socket, is asked its unanswered check again and told again to load Maia. Before, that went only to its old socket, so an ordinary reconnect missed it too.
- The numbers are `WAKE` in settings.ts. The 1 v 1 (Focus mode too) and auto chess share `link.ts` but don't ask for any of this.

**What a player sees**
- The right clock after a sleep. "Reconnecting…" waits 1.5 s after the page is shown again in these modes, so a connection that is really down is said up to 1.5 s later than before. No layout or text changed, so there are no stills.

**Measured**
- Browser test, 50 v 50, asleep as a turn began: main 2.07 to 2.10 s off (3 of 3 runs); this branch within the test's 0.25 s in every run.
- Simulation with assumed delays, 10 to 40 s asleep, clocks over 0.2 s off in the 50 v 50 on wifi: 90% before, 0.3% after (LTE 3.2%, poor signal 17.2%). "After" counts only the late-message rule, not the fresh ask.
- **Not verified on a real phone:** whether a phone stops that clock with the socket still open.

**Lane:** full (the hello and lobby.ts): add `full-e2e`. Reviewed, and a delta review; its two fixes are in, and the reviewer is asked for a short look at them.

**Tests**
- New: `packages/app/test/wake-fresh.test.ts` (17), two in `packages/server/test/boss-check.test.ts`, and two in `e2e/back-into-match.spec.ts` (50 v 50 on a phone and a computer, Squads on a phone). The Squads one checks that it asks afresh, once; its clocks were right on main in that test too.
- All unit folders: 12836 passed, 6 skipped. Typecheck passes. Not run here: the other e2e specs.
- Checked by hand before the delta's two fixes, not kept as a test: the Hidden Boss's room, asleep 7 s in his first fight, his phase change and the four boards, phone and computer. Clock within 10 ms, one socket each, no "Reconnecting…".
- Changed checks, old → new: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt4mBXR2VqpAxbUiSj

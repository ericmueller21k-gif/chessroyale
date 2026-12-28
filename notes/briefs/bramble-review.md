# Review: Bramble's wiring (one quick pass, read-only, about 30 minutes)

Branch `claude/bear-boss` at 6e3cc590aa9e3e12822582643c2fb586717f5819, against `origin/main`. His rules (#1862) are merged and were reviewed: only what this branch changes in them counts.
Read first: `notes/pr-body-bramble.md`, `notes/briefs/bramble-wiring.md`, `docs/areas/bosses.md` (a new boss's checklist), `docs/rules/eric.md`, `.claude/LESSONS.md`.

**Look hardest at, in this order**
1. **The change for every boss** (its own commit; `solo.ts` `heldBoss`, `game.ts`, `MovePanel.tsx`, `Play.tsx`, `sawyer.ts`): while a boss's move is held back, the list, his mood and the dock follow the position on screen. Does anything now read a stale position: the clock, whose turn it is, champion powers (the God King's save, strike), premoves or taps, resign, the battle's end and mate, saving and resuming mid-hold, a battle of several bosses, Dash's and Sawyer's own cases, online?
2. **The server and runner** (`lobby.ts`, `runner.ts`, `bosses/bramble.ts`, `tiger.ts`, `HoopsAsk.layer`): the extras dropped when the host's move is refused; an older app beside the new server and the other way round; other bosses unchanged.
3. **Admins first:** no way for a player to meet him or see his name: the select stage, Battle Tower's floors, raids, Handbook, Events, a link, town, crates.
4. **His show:** a reload over the comb and mid-hunt; two moments on one turn; reduced motion; leaving during the hunt; timers, sounds and canvases let go of afterward.
5. **Layout gate:** his battle at the 8 key sizes, 320x568 and 1536x730, light and dark: rest, bubble, comb, hunt, sealed, and his speech box. Nothing cut by the page's edge, no words or buttons covered, no letters under 8 px. At 1366x768 and 1024x768 his back touches the menu's edge at rest: compare with Babur and Moo & Moon there. In light mode on a computer the move list is dark: say whether main does the same.
6. **Words:** American English, plain, `docs/rules/writing.md`.

Test links: `?boss=bramble&wip=1`, `&power=honeycomb`, `&stage=4` (a bubble waiting every turn).
Don't run whole suites (CI does), don't wait on CI, change nothing on the branch, post nothing on GitHub.
Report by message to the director: MERGE or FIX FIRST, then each finding with file:line, how it happens and how bad it is. A way to cheat or abuse goes in the message only, never in a file.

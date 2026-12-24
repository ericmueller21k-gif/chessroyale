A raid's end page after a Last Stand keeps Home on the screen on a computer and on a tablet held across. The Last Stand card made that page longer than the window, so Home was below the bottom.

**What a player sees** (raids that ended after a Last Stand only)

| Window | Home past the bottom before | Now |
| --- | --- | --- |
| 1024x768 tablet, 1366x768 | 143 px | 10 px or more inside |
| 1536x730 | 134 px | 10 px inside |
| 1886x959 | 182 px | 11 px inside |

(The Stranger with every reward, the tallest page.)

- The gaps, the quests and the Last Stand card are tighter, as on a phone since #1790. The whole left column is then a little smaller. The boss and your pawn keep 89% of their size, or 97% with a chat.
- Raids without a Last Stand, phones and upright tablets are unchanged.
- The quests card still takes its rows as they come. That is Eric's own exception (Nov 26), and it is now in the list in `docs/rules/eric.md`.

**Call made:** the coin strip keeps its height, because a shorter one made its boost tag touch the line under it.

**Changed checks**
- New in `boss-result.spec.ts`: a raid after a Last Stand with two quests done, at 1280x600, 1366x768, 1536x730 and 1886x959, with and without a chat. Home is whole, the page doesn't scroll and the boss keeps his size. It fails without the change.
- No existing check changed. `docs/rules/eric.md` gets one new line, and no rule in it changed.

**Tests run on my machine:** the new test, the raid's older computer test, and both typechecks. CI runs on the pull request.

Decision: `docs/decisions/2026-12-24-raid-last-stand-home.md`. Stills: branch `stills/layout-fixes-20`, `4-raid-last-stand.webp`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtB1ifpcbGdsrLA9EN

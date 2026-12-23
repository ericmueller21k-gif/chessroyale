# On a computer, the tutorials' narrator stands by what he's talking about

Eric, at 50 v 50's second vote: "its a little hard to see the chat down here it may need to shift around a bit to be near the point of action but not blocking?"

**What a player sees, once the tutorials are live** (windows 900 px and wider; phones and upright tablets stay as they were)
- **His box is right beside the glow or the lit thing**, 16 px away: off the board when that's close, else over the dimmed board. It never covers what's lit.
- **Nothing lit, or the whole board:** he's at the board's top right, else the screen's top right. In a small window where the top right would cover a bright board, he takes a corner off the board, the lower right if need be. At 900 x 700 he hid the checkmate he was talking about.
- **He stays put** while he's still beside the next thing. He keeps off speech bubbles, a vote's other choices, and the glow's way to its next square. In the 1 v 1 the glow slid under his box for about a tenth of a second, and a tap there would have landed on him.
- **His box is lower:** 340 x 122, it was 168. All English lines fit with the letters as they were, but for two in Squads ("boards" and "clock"), now two boxes each with the same words: one more tap for each.
- **After a resize** his place follows the board's new size by the same rule, in place of #1724's own code for it.

**How:** `standBy` in `tutorial/light.ts`. A step names what he should keep off on a computer with `clearWide`.

**Lane:** targeted.

**Changed checks.** The box rule (`e2e/tutorial-box.ts`) is unchanged.
- `tutorial-kit.test.ts`, "on a computer the box stands off what's lit and, where there's room, off the board" → six checks of the new rule: beside what's lit, the top right, a narrower box before the top left, staying put, what he keeps off, and the glow's way.
- `tutorial-kit.test.ts`, "his box keeps clear of what a step says it must, over a board if need be…": the board is gone from it, since `placeFor` is only for phones now. What it checks of `clear` and the lit things is the same.
- `tutorial-squads.test.ts`, "fill every value a line names": it read one line a step → it reads all of a step's lines.

Added: at 50 v 50's three votes he's within a box's width of the glow and off every choice, at 1886 x 959 and 900 x 700 (`tutorial-crowd.spec.ts`).

**Checked:**
- Pictures looked at: every step of the five tutorials at 900 x 700 (dark), 1024 x 768 (light) and, before the last small changes, 1536 x 730 (dark). At 1886 x 959 (light) and 1920 x 1080 (dark), every step but the later part of the Boss Battle. The Welcome Chest's walk at 1886 and 1536. Not looked at: 1366 x 768, where only the box rule's test ran.
- Every frame of the 1 v 1, 50 v 50, the Boss Battle and Squads at 1886, 1280 and 900 wide: the glow never passes under his box. The tower and the chest weren't watched this way.
- On phones, his box is in the same place as on main at the 14 steps that name something new, at 4 sizes.
- Typecheck, and all the tutorials' specs with the box rule, on phone and computer. After the last merge of main: typecheck, the tutorials' unit tests and the tower, kit, Squads and town specs again.
- All unit tests: 11,236 passed, 6 skipped, 1 failed. The one that failed had found my own picture script in `e2e/`; with the script gone it passes. That run was before the last small change (the top right before the top left) and the last merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz

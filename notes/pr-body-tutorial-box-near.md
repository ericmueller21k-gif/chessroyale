# On a computer, the tutorials' narrator stands by what he's talking about

Eric, at 50 v 50's second vote: "its a little hard to see the chat down here it may need to shift around a bit to be near the point of action but not blocking?"

**What a player sees, once the tutorials are live** (windows 900 px and wider; phones and upright tablets stay as they were)
- **His box is right beside the glow or the lit thing**, 16 px away: off the board when that's close, else over the dimmed board. It never covers what's lit.
- **He keeps off every button and clock**, then scores and counts, words, pieces and empty squares, in that order. A place a bit farther off beats one over a clock. The first version covered Accept, Strike, Resign and several clocks (the layout watch's findings 3 to 7).
- **Nothing lit, or the whole board:** he's at the board's top right, else the screen's, else a lower corner in a small window.
- **He stands still.** His place is chosen as he starts to talk, and he moves at most once in a step. On his way out he fades where he stood, so there's no white flash. In the town he waits for the camera to come to rest before he talks (findings 1 and 2).
- **He stays put** while he's still beside the next thing. The glow never slides under him on its way to its next square.
- **His box is lower:** 340 x 122, it was 168. All English lines fit with the letters as they were, but for two in Squads ("boards" and "clock"), now two boxes each with the same words: one more tap for each.
- **After a resize** his place follows the board's new size by the same rule, in place of #1724's own code for it.

**How:** `standBy` in `tutorial/light.ts` takes the cheapest place on the screen. `thingsIn` reads the page itself for buttons, `role="timer"`, clocks, counts, words and small `data-tut` things, with their prices in `COST`. The steps' own lists (`clearWide`) are gone. A tablet lying down uses the same rule.

**Stills**, before and after at 1366 x 768 ("before" is this branch's first version, 3396a41d): [1 v 1 and Squads](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/f4b325e15d4ccad38d59ecadfffb24b2cb8df6db/box-near-keeps-off-1.webp), [Squads and the tower](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/f4b325e15d4ccad38d59ecadfffb24b2cb8df6db/box-near-keeps-off-2.webp).

**Lane:** targeted.

**Changed checks.** None of them guards a rule in `docs/rules/eric.md`.
- The box rule (`e2e/tutorial-box.ts`): all it checked is still checked. On windows 900 px and wider it now also fails when he's over a button or a clock in view, and 1886 x 959 is added to the computer's sizes.
- `tutorial-kit.test.ts`, "on a computer the box stands off what's lit and, where there's room, off the board" → seven checks of the new rule: beside what's lit, the top right, a narrower box before the top left, staying put, buttons and clocks, what a step names, and the glow's way.
- `tutorial-kit.test.ts`, "his box keeps clear of what a step says it must, over a board if need be…": the board is gone from it, since `placeFor` is only for phones now. What it checks of `clear` and the lit things is the same.
- `tutorial-squads.test.ts`, "fill every value a line names": it read one line a step → it reads all of a step's lines.

Added:
- `e2e/tutorial-still.spec.ts` and `tutorial-still-boss.spec.ts` walk every step of all five parts at 1366 x 768, 1886 x 959 and 900 x 700. They fail when he covers a button or a clock in view, moves more than once in a step, or moves on his way out. On this branch's first version, four parts (all but the Boss Battle, which wasn't run on it) failed with 233 faults, 185 of them a button or a clock covered. All pass now, so no step had to be left out at 900 x 700.
- At 50 v 50's three votes he's within a box's width of the glow and off every choice, at 1886 x 959 and 900 x 700 (`tutorial-crowd.spec.ts`).

**Checked:**
- Both new specs in full, and the box rule on phone and computer, all five parts, passed on the final code before the last merge of main. After that merge: typecheck, the tutorials' 92 unit tests, and 87 checks in the kit, 50 v 50, 1 v 1, Squads, tower, Boss Battle and town specs. The walks of 50 v 50, 1 v 1 and Squads passed again too; my time limit stopped that run before the tower's, so CI runs that one on the merged code.
- Phones: at 390 x 844 his box is in the same place as on main at all 183 steps compared. The Boss Battle's last 15 steps weren't compared, as main's run was stopped by its time limit.
- Pictures looked at: every step of the five parts at 1366 x 768 and 1886 x 959 (light), all but 50 v 50 and Squads at 1366 on the last version. The Boss Battle and the tower at 1366 (dark), and every step at 900 x 700 (light), from before the last small changes.
- Not run: the full unit suite after this change, and reduced motion by eye.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz

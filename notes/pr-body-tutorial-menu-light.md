# The tutorials: the champion's menu shows together with its light

The layout watch, on #1758: in the Boss Battle ("Play move") and the Battle Tower ("Roll"), the light's frame showed a moment before the champion's menu did, so it framed a pale strip of the board.

**What a player sees, once the tutorials are live:** the menu, its light and the narrator's line come in the same frame. In the tutorial the menu no longer grows in over 0.12 s. The menu in a real game is unchanged, and so are the tutorials' report sheet, Ranks list and boss cards.

**Cause:** the menu opens in three jumps and can't be seen in the first one, while the light goes straight to where it will be (17 to 84 ms measured).

**How:** two lines in `tutorial/Stage.tsx`. When what he says to tap is still opening, it's shown fully open at once.

**Still:** [both menus as his line begins, before and after, at 390 x 844](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/1fe37d90c9bd376f6469fb08597345fb6f4ec6d6/tutorial-menu-light.webp).

**Lane:** targeted.

**Changed check** (guards no rule in `docs/rules/eric.md`): `stillRule` in `e2e/tutorial-box.ts`, new: the light is never on the champion's menu before it shows fully. Nothing was removed. Without the fix it fails at "play" and "roll" at all three windows.

**Checked:** the walks of all five parts (7 passed), the box rule on phone and computer (16), the tutorials' own specs (89), 92 unit tests, typecheck. Frame by frame at 1886 x 959, 1366 x 768, 900 x 700 and 390 x 844: no frame with the light on a menu that is unseen or half seen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz

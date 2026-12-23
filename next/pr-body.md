Four layout fixes from the audit: the Battle Tower's title with an item, a touch-only computer's window, and two of the admins' testing buttons.

**What players see**
- **Battle Tower on a computer (84):** in a window 900 to 1099 px wide, the item you carry no longer covers the floor's number. "Floor 13" and the hearts share a row, and the item has the row under them. With two or three items, on every computer, the icons are 18 px and the title keeps its room.
- **A computer with touch and no mouse (85), such as a Windows tablet without its keyboard:** the whole page shows. Before, a 900 x 700 window cut 34 px off the top and the bottom. Sideways tablets are unchanged. Touch laptops never had this: their trackpad counts as a mouse.

**What admins see**
- **Lights Out on a phone (89):** in solo and the tower, "Lights out: the moves come back after." starts under the testing buttons.
- **Squads on a computer:** "Next round (test)" sits in the gap between the board and the column. It covered the board's number.

**Looked at:** 84 at seven computer sizes with one, two and three items; 85 at 900 x 700, 1280 x 720 and a sideways tablet; 89 at the eight key sizes and 1536 x 730; Squads at twelve sizes in Relay and Pairs. Sheets: `stills/layout-fixes-10`, folder `next/stills/`. Dark mode at two sizes each: `91-dark.png`.

**Checks added (none changed or removed).** Each fails without its fix and passes here:
- `battle-tower.spec.ts`, the 900 x 700 window: the title's parts and the item are clear of each other. The test now carries a Freeze and goes up to the floor.
- `home-layout.spec.ts`: a window with touch and no mouse keeps its own height (new test).
- `hollow.spec.ts`, the admins' trigger: the panel's words are under the testing buttons.
- `squads-three-boards.spec.ts`, 1099 to 1452 px: "Next round" is between the board and the column.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRunc8yiSLMGxykXzSo

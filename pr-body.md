Nine layout fixes from the audit (79 to 82, 84 to 86, 89, 91). Lane: targeted (CI runs every spec: `ShopRoom.tsx` is shared).

**What players see**
- **Bosses' houses (79):** your pawn shows from the first frame you're inside. Every room's door is see-through while you're under it, by one rule. Before, the door hid you in 11 of the 19 houses.
- **Battle Tower (80, 84):** on phones every boss's name is whole beside "60 moves left" with two or three bosses. In a computer window 900 to 1099 px wide, the item you carry no longer covers the floor's number. On every computer, two or three items have 18 px icons and leave the title its room.
- **1 v 1 (81, 82):** "Item scoresheets" is dark ink on its cream box in dark mode too. Beside a small pawn the rank emblem keeps its size and sharp pixels and moves inward, off the crown, with "VS" just under it.
- **Hollow's Lights Out (86):** the dock keeps its usual height, so "needs 70%" stays in a computer's window, and nothing moves down 28 px on phones and an upright tablet. The prompt is 13 px on computers (it was 15), and "c-pawn" never splits at its hyphen.
- **A computer with touch and no mouse (85), such as a Windows tablet without its keyboard:** the whole page shows. Before, a 900 x 700 window cut 34 px off the top and the bottom. Sideways tablets and touch laptops (a trackpad counts as a mouse) are unchanged.

**What admins see:** Lights Out's words start under the testing buttons on a phone (89). Squads' "Next round (test)" sits between the board and the column on a computer, off the board's number (91).

**Looked at** (sheets: `stills/layout-fixes-10`, folder `stills/`): 79, 81, 82, 86 and 89 at the eight key sizes and 1536 x 730, 82 also at 390 x 664 and 320 x 568; 80 at six of them; 84 at seven computer sizes; 85 at three; 91 at twelve. Dark mode: 81 and 82 at every size, 84, 85, 89 and 91 at two.

**Checks added.** No assertion is changed or removed; the tower's 900 x 700 test now carries an item up to the floor. Each fails without its fix:
- `shop.spec.ts`, `shop-room.test.ts`: the door is see-through from the first frame; the doors' rule.
- `battle-tower-shared.spec.ts`: every playable boss's name is whole. `battle-tower.spec.ts`: the title and the item are clear of each other.
- `scoresheets.spec.ts`: the line's contrast. `ranked-1v1.spec.ts`: each emblem is clear of its pawn's head.
- `hollow.spec.ts`: Lights Out moves nothing, its meter is in the window, its words are under the buttons.
- `home-layout.spec.ts`: a window with touch and no mouse keeps its height (new test). `squads-three-boards.spec.ts`: "Next round" is clear of the board.

`shop.spec.ts`, `ranked-1v1.spec.ts`, `hollow.spec.ts` and `home-layout.spec.ts` also guard rules in `eric.md`. All four only gain lines. Notes: `docs/decisions/2026-12-23-layout-fixes-10.md`, `-11.md`, `2026-12-23-lights-out-dock.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRunc8yiSLMGxykXzSo

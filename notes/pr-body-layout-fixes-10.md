# Layout fixes: see-through doors in every house, whole boss names in the Battle Tower, the rank emblem, the scoresheets line and the Lights Out dock

Five layout fixes from the audit (79, 80, 81, 82, 86). Lane: targeted (CI runs every spec: `ShopRoom.tsx` is shared).

**What players see**
- **Bosses' houses (79):** your pawn shows from the first frame you're inside. Every room's door is see-through while you're under it, by one rule, so a new house has it without a setting. Before, the door hid you in 11 of the 19 houses.
- **Battle Tower (80):** on phones every boss's name is whole beside "60 moves left" with two or three bosses, at 11 px or more. Boingo's status takes two rows on a small phone.
- **1 v 1's end page (81):** "Item scoresheets" is dark ink on its cream box in dark mode too.
- **1 v 1 (82):** the rank emblem gets smaller with a small pawn, so it no longer covers a crown while searching or as an opponent is found.
- **Hollow's Lights Out (86):** the dock keeps its usual height, so the "needs 70%" meter stays in a computer's window, and on phones and an upright tablet your pawn, Hollow and the panel no longer move down 28 px. The prompt is 13 px on computers (it was 15), and "c-pawn" never splits at its hyphen.

**Looked at:** 79 (19 houses), 81, 82 and 86 (solo, raid, Battle Tower) at the eight key sizes and 1536 x 730; 80 at six of them. 81 and 82 in light and dark. Sheets: `stills/layout-fixes-10`, folder `stills/`. The faint trophy, gray and bolt icons in 86's sheet are the admins' testing buttons; players never get them.

**Checks added (none changed or removed).** Each fails on main and passes here:
- `shop.spec.ts`, Babur's tent: the door is see-through from the first frame and turns solid once as you walk away.
- `battle-tower-shared.spec.ts`: `namesWhole`, every playable boss at three phone sizes, on floors of two and three.
- `scoresheets.spec.ts`: the line's contrast is over 4.5 in light and dark.
- `ranked-1v1.spec.ts`, "the stage fits": each emblem is clear of its pawn's head.
- `hollow.spec.ts`: Lights Out moves nothing and its meter is in the window (a phone and a computer).
- `shop-room.test.ts`: `goesThru`, the doors' rule.

`shop.spec.ts` and `ranked-1v1.spec.ts` also guard rules in `eric.md`; both only gain lines.

Run here: typecheck, the app's 4,710 unit tests, and the tests above on phone and computer. Notes: `docs/decisions/2026-12-23-layout-fixes-10.md`, `2026-12-23-lights-out-dock.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRunc8yiSLMGxykXzSo

# Hollow's box in Lights out covers nothing

Lane: targeted. Layout findings 96 and 97. Decision: `docs/decisions/2026-12-23-hollow-short-box.md`. Holds #1704 and #1710 merged in; they land first.

**What players see**
- Hollow's box over the board repeated the whole list and covered his name, his level and "BOSS · move 2". That box is gone.
- He says a short taunt by his head as each round opens, in a new order each time: "Do you remember?", "What did you see?", "Now show me where." On a phone it stands in the corner he left, clear of his body.
- The row under the board names his pieces, whole, on every phone 360 px wide or more, short phones included.
- The crowd's meter at 100% stands clear of "needs 70%" (6 px or more at every size; it was 0.3 px). In a narrow row it says "70%" alone. The row keeps its height.

**How:** the taunts go through his own voice (`lightsFind`). The fit steps `fit1` to `fit5` and every `.lo-line` rule are gone; `.pm-line` stays for WipPreview.

**Checks changed (none guards a rule in `eric.md`)**, in `e2e/hollow.spec.ts` but the last
- "The admins' trigger": his box on screen every frame of each round with that round's line → the row's list whole, uncut and on screen every frame of each round, and all three taunts said.
- "Hollow whole on the screen": measures `.lo-line` → measures his speech box.
- New: his words cover no word and no square in any round, his longest lists fit the row's two lines, and the meter's gap, at every key size and on a short phone. On main it fails at every phone and tablet size (not run there on computers).
- `e2e/tutorial-boss.spec.ts`, "in Lights Out the narrator's box…": leaves Hollow's box, the prompt and the meter to be read → leaves the prompt and the meter to be read (his box is gone).

**Tests:** typecheck, the Hollow and speech unit tests, and the Lights out tests of `hollow.spec.ts` and all of `tutorial-boss.spec.ts` pass on the merged code.

**Sheet:** branch `stills/hollow-short-box`, `stills/before-after.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtQv9NPfDKFm9A7xMt

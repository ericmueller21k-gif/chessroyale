## Battle Tower beside the board, round 2: Eric's Dec 8 asks, each checked against his stills

Eric's stills match a 2560 × 1440 window: the Moves box is 340 px wide and the God King is at 1.7. Each point below is checked against them.

1. **Layering.** Your pawn, the God King (every beat: sword raised, strike, his words, his menu) and a party's teammates now draw over the
   Moves box and the chat (`z-index: 1` on the dock's figures). His raised sword passes in front of the box. This drops #1329's call "his
   tallest beat may cross the box's foot".
2. **The Moves box fits its room.** It runs from the board's top line down to 12 px over the figures' heads (`board − 152 px × size − 12`; the
   old "twice" term never applied). In a party it gives way: the chat keeps 150 px over the team of 4, and the moves keep at least 120 px.
3. **No box round the God King.** The gold ring was `.gk-unit.open .gk-unit-btn`'s box-shadow, and Dec 7's dark ring was the browser's focus
   outline on his button. Both are gone.
4. **Cut off on the right.** `.gm-main` had `overflow: clip`. The game frame is centered with a max width, so its edge is 177 px inside a
   2560 px window (37 px at 1920, 10 px at 1360), and his size was worked out to the window's edge. The clip now sits on `#app` (the
   window's edges), and `fitSides` measures every clipping box (`clipEdges`). He uses the empty room past the frame.
5. **His menu twice as big.** Everything in it scales by `--gkm` (2). `fitCommandMenu` places it as it opens: whole in the screen, never over
   the board and above his drawing, stepping down (1.75, 1.5, …) only where 2 doesn't fit, with its tail over his head. On a phone or an
   upright tablet the menu opens over the board, and twice the size covered half of it, so it keeps its old size there (the director may
   want to ask Eric).

**Checks** (`e2e/boss-side.spec.ts` guards Eric's Nov 4 rule; nothing in it was changed or removed, one test added):
- New: "the God King whole inside every box that clips him, menu open and sword up". It samples his drawn pixels (canvas alpha) against the
  window and every clipping ancestor at 1920 × 1080, 2560 × 1440 and 1000 × 750 (Boss alone). It also checks that the menu is inside the
  screen and above his drawing, at 2x from 1920 px. Before the fix it failed: `drawn 858,445,992,571, right edge inside div.gm-main (990)`.
- Unit: boss-character, tower-side, battle-desktop all pass; typecheck is clean.

**Stills** (`notes/assets/tower-side-r2/`): `eric-vs-fix-2560.png` (his still beside the fix), plus key-size sheets at all 8 KEY_SIZES. Each
of tower solo, tower party of 4 and Boss alone has two sheets, `*-menu-key-sizes.png` and `*-sword-key-sizes.png`.
The party of 4 is staged on a solo floor (`match.party` patched): the team and the Moves box's height are real, but the party's chat box
isn't drawn there (it's online only), so its 150 px shows empty.

Lane: targeted (shared dock layout). Decision: `docs/decisions/2026-12-08-tower-side-r2.md`. Lesson: "A fix is checked against the
screenshot it answers".

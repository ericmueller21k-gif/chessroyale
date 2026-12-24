# The tutorials' narrator no longer jumps when a sheet or a menu opens

The layout watch, after #1730: as something opened, his new line started in the wrong place and jumped 0.2 to 0.35 s later (about 770 px at the 1 v 1's report sheet). This PR's first version waited for the sheet or menu to stop, and the page flashed bright meanwhile.

**What a player sees, once the tutorials are live:** he talks as soon as you tap, in the place he keeps. The dimming never drops as a sheet, a menu or a boss's card opens. The dimming, the light, his box and his words change in one frame. His box is never seen empty as it fades.

**How:** nothing waits. As a step begins, his place and the light are read with what's opening moved to where it comes to rest, and put back before anything is drawn (`atRest`, `tutorial/light.ts`). The light goes straight to a thing that's opening, and still glides to any other. The waits after opening the king's menu (0.3 s) and the second boss's card (0.4 s) are gone: they outlasted the dimming. `cameIn` and the look back 0.35 s after he began are gone too, and `runner.ts` is as on main, so taps work as they did.

**Still:** [the king's menu, "Roll" and the report sheet, frame by frame, at 1886 x 959 and 390 x 844](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/ac285e4b80beb3cf426a124e5084abdf5bb6b6bb/box-settle-frames.webp). Before: `layout/found/2026-12-24-narrator-late-hop.png` and `2026-12-24-narrator-wait-blinks.png` on `claude/layout-audit`.

**Lane:** targeted.

**Changed check** (guards no rule in `docs/rules/eric.md`): `stillRule` in `e2e/tutorial-box.ts`
- his box "moves at most once while a step is up" → it doesn't move at all, at every step of all five parts;
- new: every frame, his box is never empty while it's seen;
- new: no bright frame before "control", "sheet" and "back" (1 v 1), "play" (Boss Battle), "meter" and "roll" (tower).

On this PR's first version (4cc2659c1) the new checks fail in all three parts I ran there (1 v 1, Boss Battle from "watch", tower). On #1730's code his box moved at "sheet", "play", "roll" and "meter".

**Checked:**
- The walks of all five parts at the three windows (7 passed), the box rule on phone and computer (16), the tutorials' own specs (89), 92 unit tests, typecheck.
- Frame by frame at real speed, those six steps and "resign", at 1886 x 959, 1366 x 768, 900 x 700 and 390 x 844: no bright frame, no empty box, one place from his first word. The six also ran with the processor slowed four times, at 1366 x 768 and 390 x 844, before the light went straight to what opens: the same result.
- At 1886 x 959 his box touches the edge of the king's menu by less than a pixel and covers nothing in it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz

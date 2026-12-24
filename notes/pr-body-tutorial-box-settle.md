# The tutorials' narrator no longer jumps when a sheet or a menu opens

The layout watch, after #1730: as something opens, his new line started in the wrong place and jumped 0.2 to 0.35 s later (about 770 px at the 1 v 1's report sheet, 61 px at the king's menu in the Boss Battle, about 200 px at "Roll" in the tower).

**What a player sees, once the tutorials are live:** his line starts once the sheet or menu has come to rest, and he stays where he starts. That is about 0.25 s later at the report sheet and at the Ranks list, and 0.1 s at the king's menu. It's the same wait on phones, where his place doesn't change.

**How:** `cameIn` (`tutorial/light.ts`) waits until what a step lights is drawn and no animation on it is still running, 0.6 s at most. The look back 0.35 s after he began is gone, as nothing needs it now.

**Still** (after): [the report sheet, the king's menu and "Roll" at 1366 x 768](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/3cd4f8a49b0e0034fb9214b34a1442b275e0468d/box-settle.webp). Before: `layout/found/2026-12-24-narrator-late-hop.png` on `claude/layout-audit`.

**Lane:** light.

**Changed check** (guards no rule in `docs/rules/eric.md`): `stillRule` in `e2e/tutorial-box.ts`, his box "moves at most once while a step is up" → it doesn't move at all, at every step of all five parts, watched for 0.6 s at the three steps. On #1730's code it fails at those three and at a fourth, the tower's "meter".

**Checked:**
- The walks of all five parts at the three windows, the box rule on phone and computer, 89 checks in the tutorials' own specs, 92 unit tests, typecheck.
- At real speed, the four steps at 1366 x 768, 1886 x 959, 900 x 700 and 1024 x 768: one place from his first visible frame to about 0.7 s later.
- The walks, the box rule and the tutorials' specs ran before I moved the change onto today's main (5645d26ee). The rest ran after.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz

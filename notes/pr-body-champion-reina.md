# Champions: Reina, a pawn who promoted

Lane: targeted. Note: `docs/decisions/2026-12-21-champion-reina.md`. A champion who can stand in the God King's place, with her own moves, board
effects, sounds and lines. Only testers can pick her: Settings, Testing, "Champion", or `?champion=reina`.

**She keeps the God King's timing and nothing else of his.** All 14 animations are drawn fresh at his frame times and cues. She enters as a
pawn in a column of light. Her 16 sounds are chimes made in code at his lengths, with no voice. Her 165 lines answer every cue.

**Her own effects** (`reina-fx.tsx`). Play move: her crown rides a line of light to the piece, which wears it for a moment. Strike: the boss
king's file, his rank, then both diagonals, crossing on him. Each line ends with the board. With no charges left, her wand fizzles (`cant`).

**Texts:** her row has `pronoun: "she"` and `proper: true`, so they say "She strikes the boss!" and "Reina has fallen".

**With the God King on, nothing changes:** `champions.test.ts` matches every frame of his to main's, and `champion-fx.test.ts` his bolt and slashes.

**Fixed after looking at real screens:** her head hid a phone's clock while the wand was raised, so she hovers lower. Her lines of light ran past
the board's edge when the king was on the back rank.

**Stills** (`stills/champion-reina`): every mode at every key size, looked at cell by cell; clips of her effects on a phone and a laptop; light
and dark at 1536 × 730; all twelve chromas; the shop's tab and her preview; her lines beside the God King's; the sounds.

**What a player sees change:** the shop's Champions tab shows her beside the others, with a preview, and she's in its odds. Only a tester can play
with her on.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: Storm Wizard and Ninja → and Reina; own effects expected of the Ninja alone →
of all but the Storm Wizard; the strike's marks looked for on the page (a 120 ms bolt could be missed) → recorded as they're drawn.
`champion-tab.spec.ts`: new, the button says "Preview Reina", without "the". **Check added** to `champions.test.ts`, for every champion: beside the
board, no frame is wider than 101 columns (a window 900 × 700 cuts after 102; the Last Stand, on the board, is left out). No check was removed.

**Run locally:** typecheck; `champions`, `champion-fx` and `champion-words` tests; `champion-tab.spec.ts` (2 passed); the champion test, three times each on phone and desktop (18 passed); line fit, 1,448 checks, all fit. Before her board
effects were added: `boss-dock`, `boss-speech` and `king-save-altered` (30 passed) and three `@perf` tests with her on. Her effects on a phone slowed 4x: longest frame 67 ms, the God King's 100 ms.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt3yZjxEGrVzPziHj9

# Champions: Reina, a pawn who promoted

Branch `claude/champion-reina`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-reina.md`. A champion who can stand in the God
King's place, with her own moves, board effects, sounds and lines. Only testers can pick her: Settings, Testing, "Champion", or
`?champion=reina`.

**She keeps the God King's timing and nothing else of his.** All 14 animations are drawn fresh at his frame times and cues. She enters as a
pawn in a column of light. Her 16 sounds are chimes made in code at his lengths, with no voice. Her lines answer every cue.

**Her own effects** (`reina-fx.tsx`, in the champions' slot): for Play move her crown rides a line of light to the piece. Her three hits light the
boss king's file, his rank and both diagonals, crossing on him. With no charges left she shakes the wand and it fizzles (`cant`).

**With the God King on, nothing changes:** `champions.test.ts` matches every frame of his to main's, and `champion-fx.test.ts` his bolt and slashes.

**One fix found by eye:** with the wand raised she floated so high that her head hid a phone's clock. She now hovers just off the ground.

**Where she appears** (`stills/champion-reina`, every key size, each cell checked by eye): battle, strike, Last Stand (banner, blows, fallen),
Santa, two boards, a tower floor, the Hidden Boss's phase 2 (greyed, as the King is), an online raid, a party with bots, Settings. The same
branch has a GIF of each animation, the sounds, the chromas and the lines.

**What a player sees change:** nothing. Only a tester can turn her on.
**For Eric to judge:** the sounds, which were measured but not listened to. Status lines still say "He strikes the boss!"; the God Queen's PR
builds the texts that use her `pronoun: "she"`.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: Storm Wizard and Ninja → and Reina. No check was removed. The
contract tests cover her through the registry, unchanged.

**Run locally so far:** typecheck; `champions.test.ts`, `champion-fx.test.ts`; the `boss-dock` champion test with her on, phone and desktop.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt3yZjxEGrVzPziHj9

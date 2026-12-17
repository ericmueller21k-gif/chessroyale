# Three PR-run flakes fixed at their cause (town item loop, Freeze turn 7, the town table's search)

Branch `claude/flake-fixes-dec17`, one commit per flake plus one docs commit. Targeted lane (two app changes in the town; a test change).

**1. `town-looks.spec.ts` "an item that plays" (phone), `frames drawn standing (5, 0, -1)`: an app cause, on main too (not #1462).**
The loading card's warm-up frame put only the loop frame showing then on the GPU; each other frame went up the first time the clock picked
it, and that frame drew the still alone. Now the street engine queues a dressed pawn's whole loop with its first frame (`warmLoop` in
`town/engine3d.ts`, as `warmRider` does for rides), so all of it goes up under the card. Player-visible: the tube's twist no longer skips
a frame as each one first plays after the town opens.

**2. `boss-powers.spec.ts` Freeze (phone), "FREEZE!" never came: a test cause.** The engines played 5… Bxf2+ 6. Kxf2 Ng4+, so turn 7 began
with only king moves, and the freeze rightly waited, since it never takes the king. The crowd's sixth move is now the engine's best after
which no boss reply leaves only the king to move (`freezeCanCome`, through playBest's new `keep`). **This file guards Eric's rule (the
banner shows your pawn): the guarded checks are unchanged; only the move before them is steered. Per CLAUDE.md, editing a guard test needs
Eric's OK.**

**3. `town-ranked.spec.ts:97` (desktop), empty "Finding an opponent": an app cause, on main too (not #1461).** The search's stage is in
the match's chunk, which loaded only on Ranked's tap. A table's card now loads it as it opens (`town/Town.tsx`), as home's play buttons
do. Player-visible: Ranked at a town table never opens an empty search. Town frames while it loads, at normal speed: median unchanged,
the worst frame about 15-20 ms longer, no long task.

**Repeat counts (local, `--repeat-each 10`, 2 workers, no retries; "load" = four busy loops beside the browsers):**
| Flake | main | fix |
|---|---|---|
| 1 town-looks, under load | 3 of 10 failed (CI's symptom) | 10 of 10 passed, no -1 frame |
| 1 town-looks, normal speed | 5 of 5 passed, 4-8 "-1" frames each | 10 of 10 passed, no -1 frame |
| 2 Freeze, phone | 10 of 10 passed (CI's game replayed: `chooseFreeze` null) | 10 of 10 passed; desktop 3 of 3 |
| 3 town-ranked desktop, under load | 2 of 10 failed (CI's symptom) | 10 of 10 passed; phone 3 of 3 |

**Changed checks (old → new):**
- town-looks "an item that plays": added `still.seen` doesn't contain -1 (no frame drew the still alone). Main fails it every run.
- boss-powers Freeze: `playBest(page)` → `playBest(page, false, freezeCanCome)` before the FREEZE! check. No check changed or removed.

Docs: a story in `docs/history/lessons.md`, a rule in `.claude/LESSONS.md` (what can show next is loaded before it's asked for, whole),
and two lines on `docs/areas/town-square.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuDyM7stNUKQvHPtb2

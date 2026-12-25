Eric's fifty rewritten lines

Eric, Dec 24, asked "Should I put in all 50": "Yea fine to all". 94 of the 96 lines are in, in the words he saw. Every old line beside its new
one: `notes/lists-tight-lines.md` on `claude/director-notes`. A few of them:

| Who | Before | After |
|---|---|---|
| God King, on Grex | Who gave the lizard fireworks? | Who gave the giraffe fireworks? |
| Moo & Moon, greeting | Hi! I'm Moo, best friend. (Moo!) | This is Moo, my best friend! (Moo!) |
| Timber, greeting | Measure twice, checkmate once. | I built this board. Now I'll win on it. |

**Two stay at their old words for now.** Their new lines break `champions.test.ts` (a champion's line stays within a quarter of the God King's
length). Eric sees shorter versions first.
- #35, God King, you lose a piece: "A loss, not the war."
- #2, Storm Wizard, the blizzard: "All ice. Only the king can move."

**Beyond the list**
- The same words changed in their other places, so nobody hears two versions: Moo's greeting on the select stage and in its building, Timber's on
  the select stage. Babur's "Another masterpiece." on the select stage is now "That one came out nicely."
- Order only, for that same check: the God King's hit lines 2 and 3, the Storm Wizard's thaw lines 2 and 4 and opening lines 9 and 10.

**Checks changed (words only, old → new)**
- `sawyer`: "Timber!" → "Watch it split!" (his ultimate). `hopper`: "Bounce! Off you go!" → "Bounce! Shoo, shoo!"; "Chirp wants another go!" →
  "Chirp wants to go again!". `moo-wired`, `speech-icons`: Moo's greeting. `tiger-wired`: "Another masterpiece." → "That one came out nicely." (twice).
- `dungeon-santa-arrival.spec.ts`: "Nobody has ever walked back down…" → "Very few walk back down…"

**What ran:** typecheck; all app and core unit tests (5,741 passed, 4 skipped); on the phone, `boss-bar-same` and `dungeon-santa-arrival`, all
passed. The bosses' and champions' new battle lines were measured in their boxes at 360x640, 440x786 and 1536x730: none cut off or outside.

**Lane:** light. Decision: `docs/decisions/2026-12-24-fifty-lines.md`. The internal handbook names none of these lines.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5FnGj7GahC3tMGEt

**Champions react to the boss's powers and cheer you on**

**What changed:** on your turn, once the boss has said his line, your champion answers his power (frustrated, short, never at you) or cheers you on as you get closer to a win. Sometimes he winces, points or raises his sword without a word. All eight champions, each with their own lines.

- A power's first use and every ultimate are always answered; any other use about half the time, mostly without words.
- Four cheers: ahead, a run of good moves (none in the first ten), the boss's army thin, the win near.
- No line twice in a battle, no two reactions within 6 seconds, never over a warning, a tip or a low clock, and nothing from a fallen champion. The text box never grows.
- Five of the God King's older lines are reworded, as the director approved.
- Code: `champion-reacts.ts`; pace in `KING_SPEECH.react`; a new power without a reaction doesn't compile. Tests can use `?cheer=ahead|streak|thin|nearly`.

**Lines a battle, simulated (85 recorded bot battles), before → after:**

| Battle | Lines | Wordless | Longest quiet |
|---|---|---|---|
| Short (9 to 29 moves) | 7.5 → 8.9 | 0 → 2.1 | 6.3 → 4.6 moves |
| Middling (30 to 45) | 11.8 → 14.3 | 0 → 3.4 | 8.0 → 5.6 moves |
| Long (46 and up) | 18.0 → 20.9 | 0 → 4.9 | 8.4 → 6.4 moves |

**Seen in the game:** Boss Battle, an online raid, the Battle Tower, a dungeon minion's fight, two boards. Clips, key sizes and stills: `stills/champions-react`.

**Lane:** targeted. `net.ts` changes, so the PR runs every e2e spec.

**Tests:** all eight typechecks; 69 app unit test files (1,361 tests) before the two-boards fix, and `champion-reacts`, `champions` and the settings tests after it; `e2e/boss-speech.spec.ts` on phone and computer (21 passed, 3 skipped).

**Changed checks (old → new):**
- `champions.test.ts`, "says the God King's cues, as many lines each": every cue → every cue but the reactions, whose own rules are in `champion-reacts.test.ts` (5 or more lines a kind, 44 characters at most, none twice, a line for every boss).
- Added: `champion-reacts.test.ts` (40), two checks in `e2e/boss-speech.spec.ts`. No guard test edited.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtW9v6kv1qu23AaKjP

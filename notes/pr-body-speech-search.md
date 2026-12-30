Fixes main's red e2e run: since #1927 `hidden-boss-room.spec.ts:138` on the phone ran past its 400 s limit, and `silly-fit.spec.ts` took twice as long.

**Cause.** With a party's teammates by a champion, the search for his words' place ran up to three times a line, and each run laid the box out again at every width and font. On a phone there is rarely such a place, so nearly every line paid for all of it.

**Fix (`packages/app/src/speech-place.ts` only)**
- Each size of the box is laid out once a search (`sizesOf`), whatever is looked for.
- A width with no room even for the box's fewest rows isn't laid out at all (`firstFit`).
- The teammates' own edge is looked at first; what finds no place there isn't tried again with a gap.

**What changes for players:** nothing they see. Their phone does less work while a champion speaks in a battle with teammates.

**Timed, phone, one container, one worker, one test at a time**

| | before #1927 (its search) | main | this PR |
| --- | --- | --- | --- |
| both tests | 4.4 min | 7.2 and 7.3 min | 4.4 min |
| hidden-boss-room:138 | 2.9 min | 4.7 min, twice | 2.9 min |
| silly-fit, goose, "Boss alone" | 1.4 min | 2.5 and 2.6 min | 1.4 min |

**New checks:** `speech-place.test.ts`, two cases: with no place even for the fewest rows, no width is laid out however often it's looked for; a size is laid out once. **Changed checks:** none. No test's time limit was raised.

**Tests:** typecheck and the speech unit tests pass, and the two e2e cases above. Against main, 192 cases (8 sizes, Kick or not, 4 lengths, 3 bosses' floors): every place the same. Layouts a line, the middle case: 325 → 64 on a small phone, 358 → 59 on a phone, 625 → 58 on the upright tablet, 89 → 59 on the laptop; the longest frame, slowed 4 times, 288 → 54 ms on a phone.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs5cFXnn6otrperTNX

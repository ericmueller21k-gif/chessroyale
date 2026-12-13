## Quick lines: 8, one a square in the 1 v 1's start

Eric, Dec 13: "I like the way you put them inside of the chess pieces [squares], so I guess we need to make it 8, so it's all 8, and then it makes more sense." Brief `notes/briefs/eight-lines.md`. Branch `claude/eight-lines`. Targeted lane, effort high. CI runs every e2e spec, since `QUICK_CHAT` changed in `settings.ts`.

**What changed**
- **The cap:** `QUICK_CHAT.maxLines` went from 7 to 8. The server's cap is the same setting (`cleanChatPickList`), so it now takes 8. A stored list of 7 stays 7 until the player adds one, so nothing needs migrating. The profile's count reads "n/8".
- **The 8th default line is "Let's go!"** (`lets-go`, a free greeting said to everyone). It fits any game, and it fits the start best of the free lines that are left. The defaults are now: Good luck!, Have fun!, Let's go!, Nice move!, Wow!, Oops…, GG, Thanks!. The reasons are in the decision note.
- **The start's buttons** fill your third rank, a to h, one per square. `DuelLines` reads `QUICK_CHAT.maxLines` instead of a hard-coded 7 (the review's note B).
- **Where your pawn stands:** during the result it stays where it voted, as before. During the countdown (and during the result too, for a pawn that didn't vote or a Weekly Cup game) it stands on your fourth rank's a square from your side: White's a4, Black's h5 (`duelTalkSpot`). That square is outside every zone (the zones cover files b to g) and clear of the countdown in the middle of the board. It sits right above your first button, so the pawn never covers a button and its bubble still comes from it. The other player's pawn does the same on their side.

**Player-visible changes**
- In the 1 v 1's start, 8 line buttons fill your side's third rank, and your pawn waits on the square above the first one.
- The profile's quick chat allows 8 lines (was 7), and players who never chose their own get "Let's go!" too.

**Stills** (branch `stills/eight-lines`, folder `eight-lines/`; every key size):
- `start-result-light.png`, `start-result-dark.png`: the result. Ann votes Blitz and Bo votes Rapid, so Blitz 5+3 flashes. Ann's "Good luck!" comes from her pawn in Blitz's zone, above the 8 buttons.
- `start-countdown-light.png`, `start-countdown-dark.png`: the countdown's 5. Both pawns are on their fourth rank's a square, with Ann's "Good luck!" and Bo's "Have fun!" in bubbles.
- `picks-light.png`, `picks-dark.png`: the profile's Quick chat and emoji at "8/8" with the 8 default lines.

**Proof:** `npm run typecheck` passes. The unit tests of core chat, global chat, app chat, bot draw offer, and the server's accounts, duel room, lobby, lobby chat and chat report all pass. Local e2e passes for `ranked-1v1.spec` "the start (Eric, Dec 13)…" (phone) and `chat.spec` "quick chat picks in the profile…" (desktop).

**Changed checks (old → new).** Eric asked for 8 himself, so these count changes are his. Two of the files are guard tests, and their guarded checks are unchanged:
- `e2e/chat.spec.ts`, "quick chat picks in the profile…" (guards "Chat never shows over or above the board"; the guarded check is unchanged): the title's "n/7" is now "n/8". The defaults' 7 lines are now 8 (with "Let's go!" third). The counts change from "7/7" to "8/8", from "6/7" to "7/8" after one is taken out, and from "7/7 picked" to "8/8 picked" when full. The phone's saved picks and the computer's picks each gain "lets-go" (the computer keeps 7 of 8).
- `e2e/ranked-1v1.spec.ts`, "the start (Eric, Dec 13)…" (not a rule's guarded check): the 7 lines, b to h, are now 8 lines, a to h (each button in square i, 0 to 7). Bo's grayed buttons go from 7 to 8. Added: in the countdown, Ann's pawn stands on her fourth rank's a square (file 0, row 4 from the top on her screen), with its bottom above the first button.
- `e2e/lobby-chat.spec.ts`: one comment ("7 since Dec 13" → "8"). The count already reads `QUICK_CHAT.defaultLines.length`.
- Unit, `core/test/chat.test.ts`: the cap went from 7 to 8 and the defaults' texts gained "Let's go!". Added: a stored list of 7 stays 7. In the pack test, the God King pack now fills 3 slots instead of 2 (five picks under a cap of 8), so "Call the King!" is added too.
- Unit, `core/test/global-chat.test.ts`: the home page's buttons from the defaults gained "lets-go".

**Eric's rules:** "Chat never shows over or above the board" keeps its Dec 13 exception unchanged. "Tap a vote zone" holds, unchanged. Every key size was checked by eye, light and dark, and the idea holds in each.

**Docs:** `docs/decisions/2026-12-13-eight-lines.md`; `docs/areas/ranked.md` ("the start"); `docs/areas/chat.md` (picks); the internal handbook (`faq-content.ts`, regenerated). The players' Handbook didn't need a change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrevTRWzgrx4UQ9Fuq

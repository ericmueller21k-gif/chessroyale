# Independent review: the winner's champion on a 1 v 1's final board

Read only. Branch `claude/finisher-1v1` at `0f51c55a69eb2b58120e709e58c96167943d8ac5`, compared with `claude/champion-finisher` (already reviewed by the director; not in scope). PR text: `notes/pr-body-finisher-1v1.md`. Build brief: `notes/briefs/champion-finisher-1v1-build.md`. Lane: full (an optional field in the 1 v 1's protocol).

About 45 minutes. Prove a suspected fault by making it happen, in a unit test or a local game; don't report a guess as a fault.

1. **The game itself.** Does anything wait for him: the result, rating, rank points, quests, XP, the rematch offer, the next search, a Weekly Cup's next round? A phone player who does nothing, locks the phone, loses the connection, or gets a rematch offer in those 4 seconds?
2. **The hold on a phone** (`duel-finisher.ts` `useHold`, `boardFree`). Can a player be stuck on the board, lose a tap, or lose words they were typing? `tap` stops every click outside the chat: settings, the leave button, a pop-up, the keyboard's own close?
3. **The files** (`champion-load.ts` `askDuelChampion`, `stale.ts` `afresh(…, false)`). After a deploy, can a failed file reload the page during a game? Does a second import of the same file under another address make two copies of a module that must be one? What does loading two champions and their sounds cost at the start of a game on a phone?
4. **The server** (`locker.ts` `wornInDuel`, `champions-schema.ts`, `ranked.ts`, `event-do.ts`, `test-ladder.ts`). Only an owned champion; a failed read never blocks or changes a pairing; an older app ignores the field, an older server leaves it out. One failed read now drops the look too: same as before? Is anything else about the account sent?
5. **The end page.** A window resized or turned while he plays; reduced motion; stepping back; Play again and Home mid-way; a reload. Anything that moves that didn't before.
6. **Words.** The Handbook's and the locker's new lines read right in American English, and are true in every mode.
7. **The changed checks.** Do they still check what they did?

Anything about telling players and practice players apart, or any fair-play or account weakness: by message to the director only, never on GitHub or in a file.

Report by `send_message` to session_01JuCWRvS8s1R844zXALBNfq: blockers first, each with how you made it happen, then small things, then what you checked and found fine, and what you didn't check. Push nothing. Don't wait on CI.

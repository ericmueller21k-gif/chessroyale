# Build: the champion's finisher in 1 v 1

The mock is on `claude/finisher-1v1-mock` (1c011058; clips on `stills/finisher-1v1`, sent to Eric Dec 28). Keep what the clips show. Its author's list of what a real build needs, by file and line, is under "Findings" below. Branch `claude/finisher-1v1`, started from `claude/champion-finisher` (#1875, waiting on one answer from Eric). Your PR opens only after that one is merged; until then don't merge main or that branch in unless the director says so.

**Decided (director):**
- Phone: on the board before the end page, 4.2 s, a tap anywhere outside the chat goes straight to the page. A tap or typing in the chat never skips and is never lost: with the chat's box in use as the game ends, he doesn't play and the page opens as today.
- Computer: on the end page's board, nothing waits.
- Both players and a town watcher see the winner's champion. Mate, resignation, lost on time: the same. A draw, a called-off game, a bot's or town table's game: nothing.
- The winner's champion, color and primary/secondary come from the server's own read of the account, fixed as the game is made, as an optional field. Never a device's word. Read only the one worn, in the read PLAY already makes if it can join it.
- No champion worn, an older server or a field missing: the God King in the winner's side's armor.
- Practice players (residents) get one the way they get their looks (`bot-looks.ts`): from their own id, the same one every time, about half with the God King and the rest spread over the champions on sale in the common colors.
- A champion's file: asked for at the versus moment, both players'. Not in when the game ends: straight to the page, no wait.
- A reload or a finished game opened again never plays it. Stepping back through the moves ends it and stands the king up.
- Anything thrown: straight to the page.
- Reduced motion as in the mock.
- Sounds: `finisherPlan`'s, at the champion's volume; no double with the game-over sound (say what you found).
- Nothing about the game itself may wait for it: the result, rating, rank points, the rematch offer and the next search go at the same times as today.

**Lane: full** (the protocol). An independent review follows. Tests: one spec for both players at once (win, loss, resignation, tap to skip, chat in use, reload, step back), a unit test for the server's field incl. ownership and an older app, the place on the board for a king on every square, all champions.
**Watch:** `e2e/ranked-1v1.spec.ts` and others that wait for the end page right after a game on a phone: tell the director which wait for it and how you handle them; don't change an old check without saying so.

## Findings (the mock's author)
WHAT THE REAL BUILD NEEDS (Duel.tsx lines are origin/main's; paths under packages/)
1. Champion, color and primary/secondary to the other player: an optional `champion?: ChampionWorn` on DuelPlayerView (chess/src/duel/protocol.ts:21). Fill it on the server in wornBy / duelEntrant (server/src/ranked.ts:105 and 72, called at server/src/index.ts:853) from championsOf(...).on (server/src/champions-schema.ts:31), which already checks ownership. It loads every champion owned, so a read of just the worn one is better. That's one more read on PLAY unless it joins the existing batch. Also the Weekly Cup's own view (server/src/event-do.ts:169), and DuelSide in app/src/duel.ts:61. It's fixed as the game is made, like the look. It adds to the protocol only, so DUEL_PROTOCOL stays 1.
2. Town watcher: gets the same `players`, so no extra server work. Add the layer to DuelWatch's board (Duel.tsx:1033). Its result sits under the board, so nothing waits.
3. No champion worn, or the field missing: the God King, his armor by the winner's color.
4. Bots: a game against a bot (town or stand-in) has its result card over the board (Duel.tsx:590), so nothing plays. The test ladder's bot (server/src/test-ladder.ts:134) would be the God King.
5. NEEDS A DECISION, residents: if they own no champions they'd always be the God King, which could tell a resident from a person; ranked.ts:258 avoids exactly that. I didn't check what they own. Either give some of them champions or accept it.
6. Champion's file not loaded: champion-load.ts:20 has the files, but `load` only serves your own pick and `championOn` only the one worn. It needs "load this id" and "get this champion", asked for both players at the versus moment. Not in when the game ends: no hold, straight to the page.
7. His look: championLook (characters/champions.ts:63) reads this device's choice. It needs a version that takes the color and coloring.
8. Reduced motion: works in the mock. He fades in, hits once, the king is down, he fades out; the page comes 2.3 s after the game ends.
9. Rematch or leaving: on a phone the buttons aren't up until the page, and a tap skips him; on a computer Play again and Home unmount him. I didn't click those two. A reload of a finished game must not play it: the mock only plays if this screen saw the game end.
10. Review arrows: stepping back ends him for good and the king stands up (checked with the left arrow key). Stepping forward again shows the plain position.
11. Draw or called off: nothing plays (by the code, not filmed).
12. Phone chat: the scene has no chat. A tap in the chat box during those 4 s would also skip to the page, so someone typing needs a rule.
13. Sounds: not in the mock. finisherPlan already lists them; playChampion (sound.ts:2704) takes a champion id.
14. A throw while drawing must go straight to the page, as #1875's `safely` does. The mock leaves this out.

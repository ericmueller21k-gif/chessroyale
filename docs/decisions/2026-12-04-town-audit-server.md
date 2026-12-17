# The town audit's server fixes (Dec 4, 2026)

The town audit (`review.md` on branch `review/fable-town`) found three Musts and several Shoulds on the server. This is what changed
and the calls made. Each fix has a unit test that fails on the old code.

Its review changed calls 2, 5, 6, 8 and 11: see [2026-12-04-town-audit-review-fixes.md](2026-12-04-town-audit-review-fixes.md).

## What changed

- **M1, the chat filter read 256 units of a 480-unit message.** `text-filter.ts` reads the whole text. `CHAT_READ` is worked out from
  the settings as the longest message any caller lets through (80 characters, 3 code points each, 2 UTF-16 units each: 480), and a
  text longer than the filter reads is refused unread. Names go the same way with `NAME_READ` (64; a kept name is 16).
- **M2, one account flooded the town's chat with the server's lines.** An account's "challenged" lines are `TOWN_CHAT.challengeGapMs`
  (5 minutes) apart. A result line needs a battle the server counted. Both lines carry the challenger's account in `from`.
- **M3, one account held a place in the Hidden Boss's room for good.** The room keeps its own idle clock and no longer reads the
  device's `idleMs`. While the room is full and someone waits on it, a member who hasn't challenged for `capSec` is put out, and the
  door is locked to them for `HIDDEN_ROOM.shutSec` (15 minutes).
- **S1, `/api/town/here`.** A beat's square must be on the map (core's new `TOWN_MAP`), a seat is kept only on its stool's square, and
  each device is sent the 100 whose beat is newest.
- **S2, `/api/live?town=`.** Where signing in is set up, players' lines went only to a signed-in session. Dropped on Dec 4 when
  main was merged in: Eric's rule from #1228 (Dec 3) is that guests and too-young devices read the town's chat, so they do.
- **S4, body caps.** `body.ts` reads a body in pieces and stops at the cap. The town's routes, both chats and every body read in
  `api.ts` use it.

## The calls

1. **The filter fails closed.** A text longer than it reads is refused, so a future caller with a longer limit can't open the hole
   again. Two old tests fed it 160,000 characters and expected a pass; they now expect a refusal. The worst case at 480 units takes
   about 4 ms.
2. **A result line needs a counted battle** (the brief's "a finish that's not counted posts nothing"). Counted is the solo token's
   rule: the record replays and `BOSS_TOKENS.minutes` (5) passed by the server's clock. So a battle shorter than 5 minutes posts no
   result line, and the chat treats it as a quit: the challenge stays unfinished and the next start posts no line. Players will notice
   this for quick wins and losses. A shorter floor of its own would be one setting if Eric wants those announced.
3. **The start line's wait is 5 minutes**, a line's life in the room, so an account never has two start lines showing. It guards the
   start line on its own, whatever the counted rule becomes.
4. **The line's outcome and move count are still the device's word.** A solo battle is played on the device. The record could supply
   the move count; left as a follow-up.
5. **The room's rule applies only while the room is full and someone waits on it:** a request is open, or someone was turned away at
   the door. Putting out anyone who stands for 5 minutes would lock a lone player out of an empty room, and four friends talking in a
   full room nobody else wants would all be locked out. The 5 minutes start when the wait does, so someone long in the room gets all
   of them once a challenger is waiting. In the worst case the three challengers hear "Sorry, not enough players." once, at the same
   moment the fourth is put out, and reach four on their next request.
6. **The door stays locked for 15 minutes after that.** The app walks a dropped player straight back in, so a put-out without a lock
   changes nothing against a script. The lock reuses "The door is locked." so no new words are needed; a line that says why is a
   follow-up for the director.
7. **Someone in the request is never idle.** Their wait ends at the request's own cap, and they still get "Sorry, not enough
   players." The admin whose test bots fill the room is not put out either.
8. **What M3 doesn't stop:** one account can still hold a place for 5 minutes in every 20, and many accounts can still fill a room of
   four. That needs fair play's tools, not the room's.
9. **The map's size and the tables' squares are copied into core** (`TOWN_MAP`), and the app's `town-world.test.ts` checks them
   against the plan. Where the test switches are on, a beat may be on the doubled test town (twice as wide).
10. **A seat on the wrong square is dropped and the beat is kept**, as an unknown seat already was.
11. **"Newest 100" is the map's order.** Each beat moves its entry to the end, and the view takes the last 100. The cost per view is
    one pass, as before.
12. **In `api.ts` an oversized body reads as `{}`**, which every route already refuses or treats as nothing asked. The cap there is
    256 KB (a solo game's record at its limits is about 130 KB). The town's routes and both chats answer 413.

## Follow-ups (not in this PR)

- The body reads outside `api.ts` (`index.ts`, friends, squads, residents, the 1 v 1 judge) still use `request.json()` or check
  `content-length` alone.
- S1's rest: a beat may jump to any square of the map, and two accounts may claim one stool.
- S12's server half (drop a silent device after 30 to 60 s) changes Eric's away numbers, so it's his call.
- S3 (the town's chat and the chat opt-in) is the director's policy call. N9 (a staging room made per `?townroom=`) is untouched.

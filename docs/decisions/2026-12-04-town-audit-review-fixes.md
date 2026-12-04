# The town audit's server fixes, after their review (Dec 4, 2026)

The independent review of PR #1231 (`review.md` on branch `review/pr-1231`) found 1 Must, 6 Shoulds and 5 Nits in
[the town audit's server fixes](2026-12-04-town-audit-server.md). This is what changed and the calls made. Each fix has a unit test
that fails on the code before it.

## What changed

- **M-1, one scripted account still held a place in the Hidden Boss's room.** Leaving and walking straight back in, or a Challenge
  and a Cancel, each started the 5 minutes again. The room now counts, per account, the time spent out of the request while the room
  is full and someone waits on it. At 5 minutes the account is put out. The count is kept `shutSec` after it last grew.
- **S-1, one refused `enter` put four players out.** A knock at the door now lapses: it counts as a wait for 5 minutes (`capSec`).
- **S-2, the room's rule and its words.** Eric's answer is below. The put-out stays, the door has two new lines in place of "The door
  is locked.", and the wait after a put-out is 5 minutes, down from 15.
- **S-3, a battle under 5 minutes silenced an account's challenge lines for a day.** Every finished battle now reaches the chat's
  room with whether the server counted it. One it didn't count posts no result and ends the challenge.
- **S-4, the Hidden Boss's "are fighting" line had no wait.** It is a "challenged" line of each of its four accounts, so none goes
  out while one of them had such a line in the last 5 minutes (`TOWN_CHAT.challengeGapMs`).
- **S-5, 100 accounts beating faster emptied the town for everyone.** When the town holds more than 100, a device is sent the 100
  nearest its own pawn.
- **S-6, three blocks of letters passed the filter unread.** Negative circled, negative squared and regional-indicator letters are
  read as the Latin letters they show, in chat and in names.
- **N-1 and N-4** are comments: the room's header says the app's away rule is the one that takes an idle player out, and `body.ts`
  names which routes use it.

## Eric's answer on S-2 (Dec 4)

"do whatever makes sense to just make it so people don't abuse anything… if it says it's locked, it says like there's … a team …
currently playing in there… after a certain amount of time we can just boot those people, I guess, if their team hasn't joined up
yet. … I don't think we're ever going to run into this issue."

The rule is in `docs/rules/eric.md`, in the Hidden Boss's room entry. The words are core's `HIDDEN_ROOM_LINES`:

- At the door of a full room: "A team is in the room right now. Try again in a few minutes."
- To someone put out: "Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed
  for someone else. You can come back in 5 minutes."

## The calls

1. **The room's count belongs to the account and adds up.** This replaces "the 5 minutes start when the wait does" in the first
   note's call 5. It starts again only when a request the account was in ends at its cap or in a fight, which a place-holder can't
   reach with three challengers waiting without becoming the fourth. A player who stands by through several short requests uses the
   same 5 minutes, so they have less time than before in that one case.
2. **A knock at the door is a wait for 5 minutes (`capSec`), the director's call.** I had dropped the knock, which let four
   accounts that never challenge hold the room for good, the opposite of Eric's answer. One knock alone never reaches the cap, so
   someone who is turned away and walks off puts nobody out. The door's line says to try again in a few minutes, and trying again
   knocks again: then members who aren't in a request are put out 5 minutes after the first knock. A knock from an account the room
   put out doesn't count, and neither does one once the room has a place free.
3. **The put-out stays** (Eric: "we can just boot those people … if their team hasn't joined up yet"). With M-1 and S-1 fixed it
   happens only to someone who was in a full room, out of the request, for 5 minutes in all while a challenger in the room waited or
   someone at the door kept trying. Its line says "waiting for the room" so that it is true of both.
4. **Someone put out reads one line that says why and when.** The app shows it as it walks them to the landing, and the stairs say
   it again until the wait is over, with the whole minutes left. It uses the note with OK that showed "The door is locked.", so no
   screen changed.
5. **The door never says "locked".** A full room says a team is in it. A room with a place free keeps out only an account it put
   out, and tells that account its own wait.
6. **The wait after a put-out is 5 minutes (`shutSec` 300), down from 15.** The 15 minutes had to stop the walk straight back in and
   the churn the review found. The count on the account stops the churn now, so the wait only has to keep the place free while the
   challengers who waited try again, and one request lasts 5 minutes. A real player put out while waiting for friends is back in 5
   minutes. The cost: one account can hold a place for 5 minutes in every 10, where it was every 20. It is one number in
   `settings.ts` if that ever shows.
7. **No wait list and no second town for now.** Production has one town and Eric expects a full room to be rare. If players are
   turned away often, the next step is a list at the door, or a second room.
8. **A result line still needs a counted battle** (the first note's call 2). Only its second half changed: a battle that isn't
   counted now ends the challenge.
9. **The Hidden Boss's line shares the "challenged" wait** instead of getting a clock of its own, so an account has one such line
   every 5 minutes whichever boss it is. The line still carries no account in `from`, because it is about four.
10. **Nearest is the larger of the columns and the rows apart**, as the app counts near for name tags. An account can still take a
    place in one player's view by standing nearer to them than the player it hides. A guest watching has no pawn and still gets the
    newest beats; where sign-in is set up a guest has no town.
11. **A flag reads as its country's two letters**, which is how a computer without flag emoji shows it. The Falkland Islands' flag
    is refused for it in chat and in names ("FK" is on the list), and so are a few pairs of flags that spell a listed word, such as
    Argentina's beside Sweden's. The director accepted this cost. The letters are folded for the word and link checks only, so a flag straight after a Russian or
    Greek word doesn't make it a mixed-alphabet word.

## Not done

- **S-4's rest:** a wait between fights from the room, which would also bound the lobbies made. It needs words for the player who
  is refused.
- **S-3's other half:** announcing quick wins and losses (a result for any battle whose start line went out).
- **N-2** (a signed-out session reads typed lines for up to 60 seconds, from the presence cache), **N-3** (`/api/live?chat=0` gives the
  global chat's typed lines to a request with no session, as `docs/areas/chat.md` says) and **N-5** ("entered the town" lines reach a
  request with no session, by design): each is the director's call.

# The town audit's server fixes, after their review (Dec 4, 2026)

The independent review of PR #1231 (`review.md` on branch `review/pr-1231`) found 1 Must, 6 Shoulds and 5 Nits in
[the town audit's server fixes](2026-12-04-town-audit-server.md). This is what changed and the calls made. Each fix has a unit test
that fails on the code before it. S-2 (putting someone out and locking the door for 15 minutes adds to Eric's room rule) is with Eric
and works as it did.

## What changed

- **M-1, one scripted account still held a place in the Hidden Boss's room.** Leaving and walking straight back in, or a Challenge
  and a Cancel, each started the 5 minutes again. The room now counts, per account, the time spent out of the request while the room
  is full and a request is open. At 5 minutes the account is put out. The count is kept 15 minutes (`shutSec`) after it last grew.
- **S-1, one refused `enter` put four players out.** Someone turned away at the door no longer counts as waiting.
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

## The calls

1. **The room's count belongs to the account and adds up.** This replaces "the 5 minutes start when the wait does" in the first
   note's call 5. It starts again only when a request the account was in ends at its cap or in a fight, which a place-holder can't
   reach with three challengers waiting without becoming the fourth. A player who stands by through several short requests uses the
   same 5 minutes, so they have less time than before in that one case.
2. **Only an open request is a wait.** The app asks at the door once, so the server can't tell whether the person stayed. A knock
   that lapses after 30 seconds would be kept alive only by a script, which could then put out four players who haven't challenged
   yet. The cost is that four accounts that never challenge can hold the room, as on main before this PR. If that matters, the app
   can keep asking from the landing, and a fresh knock can count then.
3. **A result line still needs a counted battle** (the first note's call 2). Only its second half changed: a battle that isn't
   counted now ends the challenge.
4. **The Hidden Boss's line shares the "challenged" wait** instead of getting a clock of its own, so an account has one such line
   every 5 minutes whichever boss it is. The line still carries no account in `from`, because it is about four.
5. **Nearest is the larger of the columns and the rows apart**, as the app counts near for name tags. An account can still take a
   place in one player's view by standing nearer to them than the player it hides. A guest watching has no pawn and still gets the
   newest beats; where sign-in is set up a guest has no town.
6. **A flag reads as its country's two letters**, which is how a computer without flag emoji shows it. The Falkland Islands' flag is
   refused for it in chat and in names ("FK" is on the list), and so are a few pairs of flags that spell a listed word, such as
   Argentina's beside Sweden's. The letters are folded for the word and link checks only, so a flag straight after a Russian or Greek
   word doesn't make it a mixed-alphabet word.

## Not done

- **S-2** is Eric's.
- **S-4's rest:** a wait between fights from the room, which would also bound the lobbies made. It needs words for the player who
  is refused.
- **S-3's other half:** announcing quick wins and losses (a result for any battle whose start line went out).
- **N-2** (a signed-out session reads typed lines for up to 60 seconds, from the presence cache), **N-3** (`/api/live?chat=0` gives the
  global chat's typed lines to a request with no session, as `docs/areas/chat.md` says) and **N-5** ("entered the town" lines reach a
  request with no session, by design): each is the director's call.

# The review's fixes on #1231: the Hidden Boss's room and its door's words, the challenge lines, who's shown in the town, the filter

The independent review of this PR (`review.md` on `review/pr-1231`, at `128d44bd`) found 1 Must, 6 Shoulds and 5 Nits. This round
fixes M-1 and all six Shoulds at their cause, each with a unit test that fails on the code before it, and two of the nits. S-2 is
done by Eric's answer of Dec 4. The calls are in `docs/decisions/2026-12-04-town-audit-review-fixes.md`.

**Lane:** full, as the PR was. CI runs every spec, because the PR changes `settings.ts`, `body.ts` and `api.ts`.

## Fixed

- **M-1. One scripted account can't hold a place in the Hidden Boss's room.** Leaving and walking straight back in, or a Challenge
  and a Cancel, each started the 5 minutes again (`hidden-room.ts`: `freeSince`, `fullSince`). The three clocks are gone. The room
  counts, per account, the time spent out of the request while the room is full and someone waits on it (`stood`), and puts the
  account out at `capSec`. The count is kept `shutSec` after it last grew, and starts again only when a request the account was in
  ends at its cap or in a fight. `leave` and `cancel` now sweep before they change anything, so no time is lost to a script that
  churns.
- **S-1. A knock at the door lapses** (the director's call, after I had dropped the knock). It counts as a wait for `capSec`
  (5 minutes) after it, from someone the room hasn't put out, and is forgotten once the room has a place free. One knock alone
  never reaches the cap, so someone who is turned away and walks off puts nobody out. Trying again, as the door's line says, knocks
  again, and then members who aren't in a request are put out 5 minutes after the first knock.
- **S-2. The room's rule and its words, by Eric's answer** ("if it says it's locked, it says like there's … a team … currently
  playing in there… after a certain amount of time we can just boot those people, I guess, if their team hasn't joined up yet").
  - The put-out stays.
  - "The door is locked." is gone. The door has two lines (core's `HIDDEN_ROOM_LINES`, shared by the server and the app), shown in
    the note with OK that the old line used. They are under "What a player sees".
  - The wait after a put-out is 5 minutes (`HIDDEN_ROOM.shutSec` 300), down from 15. The count on the account stops the churn now,
    so the wait only has to keep the place free for the challengers' next request, which lasts 5 minutes.
  - `docs/rules/eric.md`'s room entry has the rule and his words. No wait list and no second town for now (call 7).
- **S-3. A battle the server didn't count ends its challenge.** `api.ts` passes every finished battle on with `counted`, and
  `TownChat.challenge` closes the challenge and posts the result only when it was counted.
- **S-4. The "are fighting the Hidden Boss" line waits like a "challenged" line.** `TownChat.fighting` takes the four's accounts and
  posts nothing while one of them had a "challenged" line within `TOWN_CHAT.challengeGapMs` (5 minutes).
- **S-5. Over 100 in the town, a device is sent the 100 nearest its own pawn** (`TownHere.view`), by the larger of the columns and
  the rows apart. A viewer with no pawn (a guest watching) still gets the newest beats.
- **S-6. The filter reads negative circled, negative squared and regional-indicator letters** as the Latin letters they show
  (`text-filter.ts`, `base`), for the word lists, links and staff's words, in chat and in names.
- **N-1** (the room's header says the app's away rule is the one that takes an idle player out) and **N-4** (`body.ts`'s header
  names the routes that use it).

## Not done

- **S-4's rest:** a wait between fights from the room, which would also bound the lobbies made. It needs words for the player who
  is refused. The line still has an empty `from`, because it is about four accounts.
- **S-3's other half:** a result line for quick wins and losses. The 5-minute floor on the result line stays.
- **N-2** (a signed-out session reads typed lines for up to 60 s, from the presence cache), **N-3** (`/api/live?chat=0` gives the
  global chat's typed lines to a request with no session, as `chat.md` says), **N-5** ("entered the town" lines reach a request
  with no session, by design): the director's calls.

## Two costs to know about

- **S-2:** with a 5-minute wait, one account can hold a place for 5 minutes in every 10, where it was every 20. It is one number in
  `settings.ts`.
- **S-6:** the Falkland Islands' flag is refused in chat and in names, because its two letters are a listed word, and so are a few
  pairs of flags that spell one (Argentina's beside Sweden's).

## What a player sees

Eric's new lines, word for word. Each shows in a small note with OK.

- At the door of the Hidden Boss's room when four are in it (it was "The door is locked."):

  > A team is in the room right now. Try again in a few minutes.

- To someone put out of the room, as they're walked to the landing, and again at the stairs until the wait is over (it was "The door
  is locked."):

  > Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed for someone else. You can come back in 5 minutes.

  The number is the whole minutes left, so a later try reads "…in 4 minutes." and the last one "…in 1 minute."

Also:

- In the Hidden Boss's room, the 5 minutes someone may stand by while others wait to fight add up over visits and requests. Leaving
  and coming back, or tapping Challenge and Cancel, no longer gives 5 new minutes. A player whose request ran out ("Sorry, not
  enough players.") or who fought has all 5 again.
- Someone put out can come back after 5 minutes, where it was 15.
- Someone turned away at the door once, who doesn't try again, no longer causes anyone inside to be put out. Someone who tries
  again within 5 minutes does: whoever in the room hasn't tapped Challenge is put out 5 minutes after the first try.
- After a boss battle from the town that lasted under 5 minutes there is still no result line, but the player's next challenge
  shows "Ann challenged Alfil!" again once 5 minutes have passed since their last one. Before, it stayed silent for up to a day.
- "Ann, Bo, Cy and Di are fighting the Hidden Boss." shows at most once in 5 minutes for any of the four.
- With more than 100 players in the town, you see the 100 nearest you. Pawns far away may fade in or out as you walk.
- A message or a name with a listed word or a link written in 🅰-style or flag letters is refused.

## Checks changed, old → new

- `docs/rules/eric.md`, the Hidden Boss's room entry: a 5th "gets 'The door is locked.'" → "is told a team is in it", with the new
  line; the put-out and the 5-minute wait added, with Eric's words of Dec 4. Its tests aren't guards (Nov 14). No guard test changed.
- `server/test/hidden-room.test.ts`
  - Every expectation of "The door is locked." (`DOOR_LOCKED`): at a full door (six places) → "A team is in the room right now. Try
    again in a few minutes." (`ROOM_TAKEN`); for the account put out (three places: "the hold" at the put-out and 1 ms before the
    wait ends, and M-1's simulation) → the put-out's line with its minutes. Two titles say "told a team is in it" for "locked".
  - `HIDDEN_ROOM.shutSec` is 900 → 300. The tests read it from the settings, so their times follow.
  - "four of them lock nobody out for good: once someone is turned away at the door, each is out a cap later" (one knock put four who
    never challenged out 5 minutes later) → "four of them lock nobody out for good: someone turned away who tries again a few minutes
    later…": a knock at 5 s and another at 3 minutes put the four out at 5 minutes and 5 seconds, each reads the put-out's line, and
    the knocker walks in and is left alone.
  - "the town's line names the four": `fighting(text, 0)` → `fighting(["ann"], text, 0)`. The expectation is the same.
- `server/test/town-chat.test.ts`
  - The `won` helper and two finish notes gain `counted: true` (the note's new field). The expectations are the same.
  - "the town audit, M2: an account's start lines…": the loop sent starts only → it also sends each battle's finish as not counted,
    and expects no line and the challenge closed each time. The `won("b50")` finish after the loop is gone (the loop closes each).
  - "a challenge line carries its account…": `fighting(text, T0 + 2).from` is `""` → `fighting(["cy", "di"], text, T0 + 2)` matches
    `{ from: "", sys: "challenge" }`.
  - "a boss challenged from the town" (API): a comment only ("the challenge stays unfinished" → "it still ends the challenge").
- `server/test/town-here.test.ts`: "the 100 shown are those whose beat is newest…" → renamed "a viewer with no pawn (a guest
  watching) is sent the 100 whose beat is newest…". Its assertions are unchanged (its viewer never had a pawn). The block's title
  says "over 100 a device is sent those nearest it".
- `e2e/hidden-boss-room.spec.ts`: "a 5th at his door: "The door is locked."…" → "a 5th at his door is told a team is in the room
  (Eric, Dec 4)…": the note's name was "The door is locked." → "A team is in the room right now. Try again in a few minutes." The
  rest of the test is unchanged.

New tests:

- `hidden-room.test.ts`
  - "the review of #1231, M-1": an hour's simulation with three challengers, a fifth at the door, and a holder that only looks,
    walks out and back every 4 minutes or every second, or taps Challenge and Cancel. Each is out at 5 minutes and 3 seconds, reads
    the put-out's line, and the four fight within 10 seconds.
  - "the count goes on over a visit and over requests" and "the count is forgotten `HIDDEN_ROOM.shutSec` after it last grew".
  - "the review of #1231, S-1: a knock at the door lapses": one knock from someone who never comes back, and three caps later all
    four are still in. "someone in the request is never put out by a knock": three challenge, a fourth stands by, a knocker tries
    every minute, and only the fourth is out.
  - "Eric's answer on the review's S-2": the two lines word for word, neither says "locked", the minutes count down to "1 minute",
    anyone else walks into the free place with no words, and after the wait the door is as anyone's.
- `e2e/hidden-boss-room.spec.ts`, "put out of his room for standing by a request (Eric, Dec 4)": a player in the room, three other
  accounts come in and challenge, and with the test's 6-second cap the player gets the note, is on the landing, and gets the note
  again at the stairs. Both projects, about 20 s each.
- `town-chat.test.ts`: S-3 in the room and through the API (a 3-minute loss, then a start line an hour later), and S-4.
- `town-here.test.ts`: S-5 (60 players beating every 5 s and 100 accounts beating every second: a player's view holds all 59
  others, where it held none), and "an account takes a place in your view only by standing nearer".
- `text-filter.test.ts`: S-6 (a listed word, a link and staff's words in each of the three blocks; flags in ordinary chat and names
  pass; every country's flag passes alone but the Falkland Islands').

## Proof

- `npm run typecheck`: clean.
- `npx vitest run packages/server` on the final code: 138 files, 2,379 tests, all pass. `packages/core` and the app's `recluse-room`,
  `internal-handbook` and `handbook` tests pass too.
- The new tests against the code before each fix: M-1, the count over a visit, S-1, S-3 (API), S-5 (both) and S-6 (three) fail.
- The review's eight proofs (`review-scripts/pr1231-review.test.ts`, copied in and not committed), run before S-2: M-1a, M-1b, S-1,
  S-4, S-5 and S-6 fail, as fixed. "The PR's own script" passes, as it should. S-3's still passes, because it models a room that is
  never told of the finish, which was `api.ts`'s part; the new API test covers it.
- e2e, local `wrangler dev` with the e2e's settings, both projects, with this container's Chromium (build 1243) linked where the
  pinned Playwright 1.56.1 looks for 1194:
  - Before S-2: `hidden-boss-room`, `town-afk`, `boss-challenge` and `town-chat`: 66 passed, 1 skipped (the spec skips its
    privacy-page test on the computer: "one run is enough"), 14.8 minutes.
  - On the final code: `hidden-boss-room`: 6 passed, 3.9 minutes. I looked at its stills of both notes, phone and computer: the text
    wraps inside the note and OK sits under it.
- The review's scripts against a local `wrangler dev` on the final code (the test switches on; the scripts set the room's cap to
  6 s and its wait to 900 s, so their put-out line says 15 minutes; the fifth knocks every round):

  ```
  m3-api look   | eve put out at 6457 ms; her next enter: Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed for someone else. You can come back in 15 minutes.
  m3-api leave  | eve put out at 6415 ms; her next enter: (the same)   (was: still in the room after 30 s)
  m3-api cancel | eve put out at 6464 ms; her next enter: (the same)   (was: still in the room after 30 s)
  m2-hidden     | 10 rounds of 4 enters and 4 challenges in 398 ms: 6 fights made, 1 lines in the town's chat   (was 6 lines)
  ```

  In all three runs the fifth walked in as Eve was put out, and the three challengers stayed.
- Not run here: the rest of what `ci-select` picks for this PR, which is every spec.

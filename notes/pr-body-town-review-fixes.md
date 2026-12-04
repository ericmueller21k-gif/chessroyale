# The review's fixes on #1231: the Hidden Boss's room, the challenge lines, who's shown in the town, the filter

The independent review of this PR (`review.md` on `review/pr-1231`, at `128d44bd`) found 1 Must, 6 Shoulds and 5 Nits. This round
fixes M-1, S-1, S-3, S-4, S-5 and S-6 at their cause, each with a unit test that fails on the code before it, and two of the nits.
The calls are in `docs/decisions/2026-12-04-town-audit-review-fixes.md`. S-2 is held for Eric and works as it did.

**Lane:** full, as the PR was. CI runs every spec, because the PR changes `body.ts` and `api.ts`.

## Fixed

- **M-1. One scripted account can't hold a place in the Hidden Boss's room.** Leaving and walking straight back in, or a Challenge
  and a Cancel, each started the 5 minutes again (`hidden-room.ts`: `freeSince`, `fullSince`). The three clocks are gone. The room
  counts, per account, the time spent out of the request while the room is full and a request is open (`stood`), and puts the
  account out at `capSec`. The count is kept `shutSec` after it last grew, and starts again only when a request the account was in
  ends at its cap or in a fight. `leave` and `cancel` now sweep before they change anything, so no time is lost to a script that
  churns.
- **S-1. A knock at the door is not a wait.** `knockedAt` is gone: only an open request counts. The app asks at the door once, so
  the server can't tell whether the person stayed (call 2 in the note says why a lapsing knock would be worse).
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

- **S-2** (putting someone out and locking the door for 15 minutes adds to Eric's room rule): held for Eric. Its behavior and its
  words are unchanged.
- **S-4's rest:** a wait between fights from the room, which would also bound the lobbies made. It needs words for the player who
  is refused. The line still has an empty `from`, because it is about four accounts.
- **S-3's other half:** a result line for quick wins and losses. The 5-minute floor on the result line stays.
- **N-2** (a signed-out session reads typed lines for up to 60 s, from the presence cache), **N-3** (`/api/live?chat=0` gives the
  global chat's typed lines to a request with no session, as `chat.md` says), **N-5** ("entered the town" lines reach a request
  with no session, by design): the director's calls.
- **What S-1's fix costs:** four accounts that never challenge can hold the room, as on main before this PR. The app asking again
  from the landing would let a fresh knock count.

## What a player sees

- In the Hidden Boss's room, the 5 minutes someone may stand by while others wait to fight add up over visits and requests. Leaving
  and coming back, or tapping Challenge and Cancel, no longer gives 5 new minutes. A player whose request ran out ("Sorry, not
  enough players.") or who fought has all 5 again.
- Someone turned away at the door no longer causes anyone inside to be put out.
- After a boss battle from the town that lasted under 5 minutes there is still no result line, but the player's next challenge
  shows "Ann challenged Alfil!" again once 5 minutes have passed since their last one. Before, it stayed silent for up to a day.
- "Ann, Bo, Cy and Di are fighting the Hidden Boss." shows at most once in 5 minutes for any of the four.
- With more than 100 players in the town, you see the 100 nearest you. Pawns far away may fade in or out as you walk.
- A message or a name with a listed word or a link written in 🅰-style or flag letters is refused. The Falkland Islands' flag is
  refused in chat and in names, because its two letters are a listed word, and so are a few pairs of flags that spell one (Argentina's
  beside Sweden's).

No client file changed.

## Checks changed, old → new

- `server/test/hidden-room.test.ts`
  - "four of them lock nobody out for good: once someone is turned away at the door, each is out a cap later" (one knock put four who
    never challenged out 5 minutes later, and the knocker walked in) → removed. In its place, "the review of #1231, S-1": after one
    knock, and then a knock every 10 s for two caps, all four are still in and the door isn't locked to them.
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
- No guard test of `docs/rules/eric.md` changed, and no e2e spec changed.

New tests:

- `hidden-room.test.ts`: "the review of #1231, M-1" (an hour's simulation: three challengers, a fifth at the door, and a holder that
  only looks, walks out and back every 4 minutes or every second, or taps Challenge and Cancel: each is out at 5 minutes and 3
  seconds, hears "The door is locked.", and the four fight within 10 seconds), "the count goes on over a visit and a request", "the
  count is forgotten `HIDDEN_ROOM.shutSec` after it last grew", and S-1's.
- `town-chat.test.ts`: S-3 in the room and through the API (a 3-minute loss, then a start line an hour later), and S-4.
- `town-here.test.ts`: S-5 (60 players beating every 5 s and 100 accounts beating every second: a player's view holds all 59
  others, where it held none), and "an account takes a place in your view only by standing nearer".
- `text-filter.test.ts`: S-6 (a listed word, a link and staff's words in each of the three blocks; flags in ordinary chat and names
  pass; every country's flag passes alone but the Falkland Islands').

## Proof

- `npm run typecheck`: clean.
- `npx vitest run packages/server`: 138 files, 2,376 tests, all pass. The app's `internal-handbook` and `handbook` tests: 92 pass.
- The new tests against the code before each fix: M-1, the count over a visit, S-1, S-3 (API), S-5 (both) and S-6 (three) fail.
- The review's eight proofs (`review-scripts/pr1231-review.test.ts`, copied in and not committed): M-1a, M-1b, S-1, S-4, S-5 and
  S-6 now fail, as fixed. "The PR's own script" passes, as it should. S-3's still passes, because it models a room that is never
  told of the finish, which was `api.ts`'s part; the new API test covers it.
- e2e, local `wrangler dev` with the e2e's settings, both projects: `hidden-boss-room`, `town-afk`, `boss-challenge` and
  `town-chat`: 66 passed, 1 skipped (the spec skips its privacy-page test on the computer: "one run is enough"), 14.8 minutes. Run with this container's Chromium (build 1243) linked where the
  pinned Playwright 1.56.1 looks for 1194.
- The review's scripts against a local `wrangler dev` (the test switches on, the room's cap shortened to 6 s):

  ```
  m3-api look   | eve put out at 6449 ms; her next enter: The door is locked.
  m3-api leave  | eve put out at 7302 ms; her next enter: The door is locked.   (was: still in the room after 30 s)
  m3-api cancel | eve put out at 6872 ms; her next enter: The door is locked.   (was: still in the room after 30 s)
  m2-hidden     | 10 rounds of 4 enters and 4 challenges in 408 ms: 6 fights made, 1 lines in the town's chat   (was 6 lines)
  m2            | 10 start and finish pairs in 202 ms: 1 line(s)
  ```

  In the `leave` and `cancel` runs the fifth walked in as Eve was put out.
- Not run here: the rest of what `ci-select` picks for this PR, which is every spec.

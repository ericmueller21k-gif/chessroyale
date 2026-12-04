# The town audit's server fixes: the chat filter, the challenge lines, the Hidden Boss's room, `/api/town/here`, body caps

The town audit (`review.md` on `review/fable-town`) found three Musts and several Shoulds on the server. This PR fixes M1, M2, M3, S1,
S2 and S4 at their cause, each with a unit test that fails on main. The calls are in
`docs/decisions/2026-12-04-town-audit-server.md`.

**Lane:** full, by its areas (chat safety, sign-in gating of a read, the protocol's server lines). CI runs every spec: the PR changes
`settings.ts` and `api.ts`.

## What changed

- **M1. The chat filter reads the whole message.** `text-filter.ts` read 256 UTF-16 units of a message that may be 480. `CHAT_READ` is
  now worked out from the settings as the longest message any caller lets through, and a text longer than the filter reads is refused
  unread. Names go the same way (`NAME_READ`, 64). The callers checked: the town's chat (`TownChat.post`), typed chat's one check
  (`typedText`: the global chat and a match's or lobby's typed chat through `typedSay`), and names (`nameRefusal`, `isBlockedText`,
  `seatName`, `cleanName`; a kept name is 16 units).
- **M2. Challenge lines can't flood the town's chat.**
  - An account's "Ann challenged Alfil!" lines are `TOWN_CHAT.challengeGapMs` (5 minutes) apart.
  - A result line needs a battle the server counted (`endSoloBattle`: its record replays and `BOSS_TOKENS.minutes` passed by the
    server's clock). A finish that isn't counted posts nothing, and the chat treats it as a quit.
  - Both lines carry the challenger's account in `from`, as party lines do.
- **M3. The Hidden Boss's room.**
  - The idle clock is the server's: since the member's square last changed, or they were last in the request. A body's `idleMs` is no
    longer read.
  - While the room is full and someone waits on it (a request is open, or someone was turned away at the door), a member who hasn't
    challenged for `capSec` is put out, and the door is locked to them for `HIDDEN_ROOM.shutSec` (15 minutes).
- **S1. `/api/town/here`.** A beat's square must be on the map (core's new `TOWN_MAP`, 54 × 54, checked against the app's plan by
  `town-world.test.ts`), a seat is kept only on its stool's square, and each device is sent the 100 whose beat is newest.
- **S2. `/api/live?town=`.** Where signing in is set up, players' lines go to a signed-in session only. Anyone else gets the "entered
  the town" lines alone. The comment and `chat.md` say the same.
- **S4. Body caps.** New `packages/server/src/body.ts` reads a body in pieces and stops at the cap (`readCapped`, moved from
  `problems.ts`; `readJson`; `jsonBody`). Used by `/api/town/here`, `/api/town/hidden`, `/api/town/chat` and its remove, `/api/chat`,
  and all 29 body reads in `api.ts` (256 KB there, which covers the named claw, report and solo start and finish).

## What a player sees

- A chat message with a link, a slur or a swear word after a long run of emoji is refused like any other.
- A boss battle from the town that lasts under 5 minutes posts no result line in the town's chat. A start line shows at most once
  every 5 minutes per player.
- Muting or blocking a player now hides their challenge lines too. The lines look the same: no name and no menu. Checked in the
  client: `chat-net.ts:127` drops any line whose `from` is muted or blocked, and `TownChat.tsx:156` gives a menu only to party lines.
  No client file changed.
- In the Hidden Boss's room, someone who stands in a full room for 5 minutes without challenging while a challenger waits is put out
  and gets "The door is locked." for 15 minutes. The app shows it with the screen it already has for a locked door.
- A request with no account no longer reads the town's typed chat where signing in is set up. The app never asked for a guest.

## Checks changed, old → new

- `server/test/text-filter.test.ts`
  - "reads at most the start of a long input, fast": `isBlockedText` of 160,000 characters was `false` → `true` (refused unread); a
    64-unit input still reads `false` in under 50 ms. `isBlockedText("x" × 80 + slur)` was `false` ("what's past the start isn't
    read") → `true`.
  - "reads a message fast, whatever comes in": `chatRefusal` of 160,000 characters was null or the contact line → "That message isn't
    allowed."; the same patterns and seven more, cut to 480 units, answer in under 50 ms.
- `server/test/town-chat.test.ts`
  - A challenge line's `from` was `""` → the challenger's account, in the room's test and through the API.
  - "no spam": the start line after a finished challenge was expected 6 ms after the first → after `challengeGapMs`.
  - "a boss challenged from the town" (API): a finish answered `counted: false` posted "Alfil beat Ann in 21 moves." → posts nothing;
    the line needs a counted finish (the test sends a record and moves the battle's start back 5 minutes). A second "Ann challenged
    Alfil!" right after a finished challenge → none inside the wait (3 lines → 2).
  - "a guest reads them too" → a guest, a request with no session and one with a made-up session get the "entered the town" line
    alone where signing in is set up.
- `server/test/hidden-room.test.ts`: "a disconnect … and the town's AFK drop": Bo, in the request, was dropped when his device said
  it had been idle 5 minutes → Bo, not in the request and on one square for 5 minutes, is dropped by the server's clock, and Ann,
  waiting in the request, stays.
- `server/test/town-tables.test.ts`: a beat at (1, 2) kept `seat [3, 0]` → dropped; kept at the stool's square (18, 31).
- `e2e/boss-challenge.spec.ts`: the finished challenge's battle has its start moved back 6 minutes as its finish goes out
  (`backdateSoloBattle`, as `shop.spec.ts`), so the server counts it. Its assertions are unchanged.
- No guard test of `docs/rules/eric.md` changed. The Hidden Boss's room has a rule there (its tests aren't guards since Nov 14): this
  PR adds to it, so the director may want a line there or Eric's word.

New tests: `server/test/body.test.ts`; "the town audit, M1 / M2 / M3 / S1" blocks in `text-filter`, `town-chat`, `hidden-room` and
`town-here` tests; the map's agreement in `app/test/town-world.test.ts`.

## Proof

- `npm run typecheck`: clean.
- `npx vitest run packages/server packages/core` with the app's `town-world` and `internal-handbook` tests: 176 files, 2,980 tests,
  all pass. The new and changed tests run against main's code: 28 fail, and `body.test.ts` can't load (no `body.ts`).
- e2e on a local `wrangler dev` (the e2e's settings; this container's Chromium, a newer build than the project pins, through an
  untracked config):
  - `town-chat`, `hidden-boss-room`, `town-afk` (the town's presence), `town-chat-history`, phone: 36 passed.
  - `boss-challenge`, the Alfil test with the chat's lines, phone: 1 passed.
  - `global-chat` (both projects) and `town-ranked`: 11 passed.
  - `hidden-boss-room` again on the final code, phone: 2 passed.
  - Not run here: the rest of what `ci-select` picks, which is every spec.
- The review's `review-scripts/s1.js` against a local `wrangler dev`:
  - M1: 24 family emoji and " visit example.com now" → 400, "No links or contact details in chat." (was 200).
  - M2: 10 start and finish pairs → one line in the town's chat, carrying the account (was 20 lines); each finish `counted: false`.
  - S1: `{"c":999,"r":999}` → 400, "Not a beat." (was 200).
- Two scripts written for this PR, same driver:
  - M3: five accounts in a test room with the cap shortened to 6 s. The holder looks every second from a new square and never
    challenges; three challenge; a fifth is turned away. At 6 s the holder's look says `in: false` and its next enter says "The door
    is locked."; the three challenge again, the fifth walks in, and the four get their fight.
  - S2, with sign-in set up on the local server: a signed-in session reads the typed line; a request with no session reads none.

## Follow-ups, not in this PR

- **S4's rest:** body reads outside `api.ts` (`index.ts`'s engine and lobby routes, friends, squads, residents, the 1 v 1 judge)
  still call `request.json()` or check `content-length` alone.
- **S1's rest:** a beat may jump to any square of the map, and two accounts may claim one stool.
- **M2's rest:** a result line's outcome and move count are still the device's word; the record could supply the count.
- **M3's rest:** one account can still hold a place for 5 minutes in every 20, and enough accounts can fill a room of four. A line
  that says why the door is locked would need new words.
- **S12** (drop a silent device after 30 to 60 s) changes Eric's away numbers. **S3** is the director's policy call. **N9** (a
  staging chat room per `?townroom=` is never deleted) is untouched.

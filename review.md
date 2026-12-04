# Security review of PR #1231, "Town audit, server" (Dec 4, 2026)

An independent, read-only review of `claude/town-audit-server` at `633209db` against `main` at `629faa96`, as an attacker. No code
changed, and nothing was posted on the PR.

- **Read:** the PR's body, `docs/decisions/2026-12-04-town-audit-server.md`, the audit (`review.md` on `review/fable-town`),
  `CLAUDE.md`, `docs/rules/eric.md`, `docs/areas/chat.md`, and the whole source diff with the code around it.
- **Run:** the PR's own changed unit tests (7 files, 189 tests, all pass), and the proofs below.
- **Proofs:** `review-scripts/` on this branch.
  - `pr1231-review.test.ts`: eight unit tests. Each **passes on the PR's head** and shows a finding, so a fix makes its test fail. Copy
    it to `packages/server/test/` and run `npx vitest run packages/server/test/pr1231-review.test.ts`.
  - `*.mjs`: scripts against two local `npx wrangler dev` servers (`lib.mjs` is the driver, no browser). Server A, port 8791, has the
    e2e's settings (`TEST_SWITCHES:1`, the engine off). Server B, port 8792, has signing in set up (`RESEND_API_KEY`) and no test
    switches. `m1.ts` and `m3.ts` run with `npx tsx` from the repo.

**Counts: 1 Must, 6 Should, 5 Nit.**

| | Finding | Fix in this PR? |
| --- | --- | --- |
| **M-1** | One scripted account still holds a place in the Hidden Boss's room for good, two ways | Yes |
| S-1 | One tap on the stairs puts four real players out and locks them out for 15 minutes | Yes |
| S-2 | The room's new rule adds to one of Eric's standing rules, and its line is untrue for the player it's said to | Eric's word |
| S-3 | A battle under 5 minutes posts no result, and then silences that account's challenge lines for up to a day | Yes |
| S-4 | Four accounts flood the town's chat through the Hidden Boss's line, at about 13 lines a second | Yes or a follow-up |
| S-5 | 100 accounts still empty the town for everyone, now by beating faster | A follow-up |
| S-6 | Three blocks of letters pass the chat filter and the name filter unread (on main too) | A follow-up |

---

## Must

### M-1. One scripted account still holds a place in the Hidden Boss's room, so three real challengers never reach four

The PR's fix puts out the script the audit described: one that only looks. Two small changes to that script get around it, and
either one holds the place for as long as the script runs. The door is never locked to it, a fifth real player never gets in, and
the three challengers hear "Sorry, not enough players." every 5 minutes, as before the PR.

- **Where:** `packages/server/src/hidden-room.ts`.
  - `:403`: someone is put out when `now - Math.max(i.fullSince, waitSince, m.freeSince) >= capMs`. Each of the three clocks can be
    started again by the holder.
  - `:200` and `:204`, with `:391`: a new visit makes a new `Member` with `freeSince: now`, and the room's `fullSince` starts again
    because the room was one short for a moment. Leaving by choice is never `shut`.
  - `:242`: a Challenge sets `freeSince = now`, and a Cancel in the same moment doesn't take that back.
- **Way 1, leave and walk straight back in.** Every 4 minutes the script sends `leave` and then `enter`. The place is free for the
  few milliseconds between two requests.
- **Way 2, Challenge and Cancel.** On each look where fewer than three others are in the request, the script sends `challenge` and
  then `cancel`. It is never the fourth, so no fight starts.
- **Proof, unit** (`pr1231-review.test.ts`, "M3: one scripted account still holds a place…"): three real challengers who tap
  Challenge 3, 5 and 8 seconds after each "Sorry, not enough players.", a fifth who tries the door every 10 seconds, and Eve. The
  test also runs the PR's own script, to show the simulation is fair.

  | Eve's script | After | Eve | Fights | The fifth got in | "Sorry, not enough players." |
  | --- | --- | --- | --- | --- | --- |
  | Looks only (the PR's case) | 5 min | put out | 0 | yes | 3 |
  | Way 1 | 60 min | still in the room | 0 | no | 33 |
  | Way 2 | 60 min | still in the room | 0 | no | 33 |

- **Proof, the local server** (`node m3-api.mjs look|leave|cancel`; five accounts in a test room, the cap shortened to 6 seconds as
  the PR's own script did, the fifth knocking every round):

  ```
  mode: look   | eve put out at 6469 ms; her next enter: The door is locked.
  mode: leave  | after 30 s (cap 6 s): eve in the room: true; the fifth got in: false; fights: 0; "Sorry, not enough players." x12
  mode: cancel | after 30 s (cap 6 s): eve in the room: true; the fifth got in: false; fights: 0; "Sorry, not enough players." x12
  ```

- **Why it's a Must:** it is the audit's M3 with one more line in the script. The PR's body says what's left is "one account can
  still hold a place for 5 minutes in every 20". What's left is every minute of every hour.
- **Fix, at the cause:** the clock belongs to the account and counts time stood by. It isn't a property of one visit that a tap
  starts again.
  - Keep, per room, how long each account has stood by while the room was full and someone waited (add the time between sweeps
    while they're in the room and not in the request). Keep it when they leave, for `shutSec`, so a new visit goes on from where
    the last one stopped.
  - Start it again only when a request they were in ends, at its cap or in a fight: that is the one thing a place-holder can't do
    without becoming the fourth. A Challenge alone doesn't start it again.
  - Don't start `fullSince` again when the account that just left is the one that fills the room again.
  - Add both scripts to `hidden-room.test.ts`.

---

## Should

### S-1. One tap on the stairs puts four real players out of the room and locks them out for 15 minutes

- **Where:** `hidden-room.ts:196` (`i.knockedAt ??= now` when someone is turned away), `:393` (`waitSince` is `knockedAt` when no
  request is open), `:391` and `:407` (it's forgotten only when the room has a place free).
- **What happens:** the room treats one refused `enter` as "someone waits on the room" for as long as the room stays full, whether
  or not that person is still there. Five minutes later every member who isn't in a request is put out and locked out, even though
  they were all walking about and the person at the door left long ago.
- **Proof** (`pr1231-review.test.ts`, "S-1"; also `npx tsx m3.ts`, case 3): four friends stand in the room and none has tapped
  Challenge. Eve sends one `enter` and never comes back. At 5 minutes all four are out and each hears "The door is locked." when
  they walk back in. Fourteen minutes later the room is empty, Ann still hears "The door is locked.", and Eve walks in.
- **Why it matters:** the brief asked whether a real player can be wrongly locked out. One request from any account does it to a
  room of players who haven't challenged yet (waiting for a friend, reading his lines, deciding), and the same account then finds
  the room empty.
- **Fix:** someone waits at the door only while they keep asking. Let `knockedAt` lapse unless a turned-away account has knocked
  again within about 30 seconds, or count only an open request as waiting, which also drops the field. If the door's knock stays,
  the lock should end as soon as the room has a place free.

### S-2. The room's new rule adds to one of Eric's standing rules, and its line is untrue for the player it's said to

- **Where:** `docs/rules/eric.md:177-180` (the Hidden Boss's room: "four at most in the room, a 5th at its door gets 'The door is
  locked.' and stays out; no four in 5 minutes: 'Sorry, not enough players.'"). `hidden-room.ts:192` says the same "The door is
  locked." to someone the room put out.
- **What's new for a player:** being put out of the room while playing, with no word why, and then "The door is locked." for
  15 minutes when the room may have places free or be empty (S-1's proof ends with an empty room that says it's locked). Eric's
  rule has neither.
- The PR's body flags this itself ("the director may want a line there or Eric's word"). `CLAUDE.md` says a change to one of Eric's
  rules needs his OK first, so this should be asked before the merge, not after.
- **Fix:** ask Eric. If he agrees, add the rule to `docs/rules/eric.md` and give the lock its own line that says what happened and
  for how long (new words, by `docs/rules/writing.md`).

### S-3. A battle under 5 minutes posts no result line, and then silences that account's challenge lines for up to a day

- **Where:** `packages/server/src/api.ts:1067` (the finish goes to the room only when `done.counted`),
  `packages/server/src/town-chat.ts:287-288` (a start posts nothing while one is `open`), `TOWN_CHAT.challengeOpenMs` (24 hours).
- **What happens:** the decision note records the first half (call 2: a quick win or loss posts no result). The second half is
  worse. A battle the server didn't count never closes the challenge, so `open` stays for 24 hours and every later start is silent,
  however long the player waits. The lines come back only after a battle that lasts 5 minutes or more.
- **Proof** (`pr1231-review.test.ts`, "S-3: a battle under 5 minutes silences…"): Ann's start posts "Ann challenged Alfil!". She
  loses in 3 minutes. Her next challenge an hour later posts nothing, and one 12 hours after that posts nothing.
- **How likely:** the area page's own example, "Alfil beat Ann in 21 moves.", needs more than 14 seconds a move to reach 5 minutes.
  Quick losses to a boss are the common case for a new player, and they are the players Eric wanted the lines for.
- **Fix:** the flood is already stopped by the start line's wait, so the result doesn't need the 5 minutes. Post a result only for
  the battle whose start line went out (keep `said: true` in `open`), which bounds an account to two lines every 5 minutes whatever
  the battle's length. Whatever the floor becomes, a finished battle that posts no line should still close the challenge
  (`open.delete`), so the next start isn't silent.

### S-4. Four accounts flood the town's chat through the Hidden Boss's line

- **Where:** `packages/server/src/live-hub.ts:457` and `town-chat.ts:340` (`fighting`: a line with no wait and an empty `from`).
- **What happens:** four accounts enter the room and challenge. The fight is made, the line goes out, the four are out of the room,
  and they do it again at once. Nobody can mute, block or report the line, and each round also makes a lobby Durable Object.
- **Proof** (`node m2-hidden.mjs`, server A): 10 rounds of 4 enters and 4 challenges took **455 ms** and put **6 lines** in the
  town's chat (`"from":""`, "Ann, Bo, Cy and Di are fighting the Hidden Boss."). `pr1231-review.test.ts`, "S-4", shows the room's
  side: 50 calls, 50 lines.
- **Why a Should and not a Must:** the audit's M2 was one account, and that is closed (see "What held"). This needs four, but four
  sign-ups buy the same flood M2 was, under the same server voice.
- **Fix:** give each account a wait between fights from the room (the room's `shut` map can hold it), which also bounds the lobbies
  made. In the chat, at most one "fighting" line a room every few minutes.

### S-5. 100 accounts still empty the town for everyone, now by beating faster

- **Where:** `packages/server/src/town-here.ts:159` (`shown.slice(-max)`: the 100 whose beat is newest).
- **What happens:** the audit's S1 was that about 100 accounts could take all 100 places sent to every device. Choosing the newest
  beats moves the attack from "arrive first" to "beat more often than the app's 5 seconds". The 100 scripted accounts are now on
  real squares, so they are drawn, and the real players are not.
- **Proof** (`pr1231-review.test.ts`, "S-5"): 60 real players beating every 5 seconds and 100 scripted accounts beating once a
  second. Over 50 views, a real player's view held **0** of the other 59 real players.
- **What the PR did fix:** a square off the map and a seat off its stool are refused (see "What held").
- **Fix:** choose the 100 nearest the asking device's square. The app draws and names only those near you, and an attacker would
  then have to crowd each player one by one. Any choice that ignores where the viewer stands can be filled by 100 accounts.

### S-6. Three blocks of letters pass the chat filter and the name filter unread (on main too)

- **Where:** `packages/server/src/text-filter.ts:112-116` (`strip`, `base`, `letters`). NFKD turns circled, squared, full-width and
  mathematical letters into a to z. Three blocks have no decomposition, so `letters` drops them and the filter reads nothing:
  negative circled capitals (U+1F150 to U+1F169), negative squared capitals (U+1F170 to U+1F189) and regional indicators (U+1F1E6
  to U+1F1FF).
- **Proof** (`npx tsx m1.ts`; `pr1231-review.test.ts`, "S-6"): a swear word on the list written in any of the three passes
  `chatRefusal`, and passes `nameRefusal` as a name. A link written "visit 🅴🆇🅰🅼🅿🅻🅴.🅲🅾🅼" passes too. The same word in squared letters
  (U+1F130) is refused, which shows the gap is these three blocks.
- **Scope:** not something the PR introduced, and not M1's length problem. It is listed because the brief asks whether any caller
  can still pass text the filter doesn't read, and these are letters every player can read.
- **Fix:** in `base`, map the three ranges to a to z by code point (three `replace` calls), and add the cases to
  `text-filter.test.ts`.

---

## Nit

- **N-1. The room's own idle clock does nothing.** `hidden-room.ts:224` counts idle time from the member's last new square. A
  player who stands on one square is dropped at 300 s (`npx tsx m3.ts`, case 5), but `packages/app/src/town/hidden-net.ts:166-168`
  walks a dropped device straight back in, and a script does the same, so nobody is ever out. It also differs from the app's idea
  of idle (any input, typing in the chat included). Either drop the clock or say in the header that the app's away rule is the one
  that counts.
- **N-2. A session that was signed out keeps reading typed lines for up to 60 seconds.** `signedInReader` reads the session from
  this instance's cache (`CAPACITY.presence.sessionCacheMs`). `node s2.mjs`: Bo's row is deleted from `sessions`, and his next
  `/api/live?town=0` still returns the typed line. Small, and the same cache the rest of presence uses.
- **N-3. `/api/live?chat=0` gives the global chat's typed lines to a request with no session**, with each line's account id and
  name (`api.ts:396-402`; `node s2.mjs`, last line, on server B). `docs/areas/chat.md:72` says guests read the global chat, so this
  is as documented. It is the same shape S2 closed for the town, so the director may want the two to agree.
- **N-4. `body.ts:4` says "Every route that reads a body goes through here; none checks a size itself."** Eleven files still call
  `request.json()` or `request.text()` (`index.ts`, `residents.ts`, `tower.ts`, `friends-api.ts`, `events-api.ts` and the admin
  routes). The PR's body lists them as a follow-up; the comment should say "the town's routes, both chats and `api.ts`".
- **N-5. The "entered the town" lines still carry display names to a request with no session** (`enterOnly`). By design and
  in the comment; noted so the director decides it knowingly.

---

## What held

Tried and found sound:

- **M1, the filter's length.** `CHAT_READ` (480) covers every caller: the town's chat and `typedText` both cap a message at 80
  characters and 240 code points before the filter, and every name caller cuts to 16 units first (`cut16` in `seatName` and
  `checkName`; the other callers pass a stored name). `npx tsx m1.ts`: the audit's 24 family emoji and a link, a link after 67
  emoji, a swear word after 75 letters with two marks each, and marks, variation selectors, zero-width joiners, zero-width spaces
  and lone surrogates between the letters are all refused. Full-width, mathematical, circled and squared letters are refused, and
  so is a link with a full-width dot, an ideographic full stop or a one-dot leader. Timing at the cap: 16 hand-made shapes and
  3,000 random messages, the worst 1.6 ms (80 × U+FDFA, which NFKD makes 1,440 letters).
- **M2, one account.** `node m2.mjs`: 10 start and finish pairs in 153 ms put **one** line in the chat, carrying the account. The
  town's chat room can't be chosen without the test switches, a party line has its own wait (`openGapMs`), and "entered" lines are
  at most one a burst.
- **M3, the look-only script** is put out at the cap and locked out (the first rows of M-1's tables). Someone in a request is never
  put out, and a lone player in a room with a place free is never locked out.
- **S1.** A square off the map and a seat off its stool are refused (unit, and `{"c":999,"r":999}` → 400 locally).
- **S2** (`node s2.mjs`, server B). Typed lines read: no session 0, a guest's session 0, a made-up session 0, a signed-in device
  marked too young 0, signed in 1.
- **S4** (`node s4.mjs`, `node s4raw.mjs`).
  - A chunked 50 MB body with no content-length is answered in about 10 ms on every route tried (`/api/town/here`, `/hidden`,
    `/chat`, `/api/chat`, the solo finish, a report, the claw, `/api/results`). Some answers came back as the dev proxy's own
    "500 Network connection lost", because the Worker answered while the upload was still going. That is `wrangler dev`, not the
    Worker.
  - A content-length smaller than the body: the HTTP layer frames the body by it and the Worker sees only those bytes (200). A
    content-length over the cap with a short body is never handed to the Worker by the dev proxy; on Cloudflare the header check
    answers 413 first.
  - JSON bombs inside the caps (262,000 `[`, 40,000 nested objects, 250 KB of numbers) answer in 5 to 20 ms with the route's usual
    refusal, and the server stays up.
  - Shapes: an array, `null` or a string as the body now reads as `{}` on every `api.ts` route, and each answers its usual 400. Two
    routes that threw a 500 on a `null` body before (`/api/locker/open`, `/api/locker/equip`) now answer 400. A real beat, chat
    line and solo start still work. The largest real body, a solo record at `SOLO_CHECK`'s limits (about 130 KB), is under the
    256 KB cap.

## Not covered

- Cloudflare's own handling of a huge or lying body at the edge (local `wrangler dev` only).
- The app's screens: this was the server's diff, and no client file changed. The PR's e2e claims were not re-run.
- Whether a real ban reaches `/api/live?town=`: a ban ends the session through the Worker's gate, which I didn't reproduce
  faithfully.

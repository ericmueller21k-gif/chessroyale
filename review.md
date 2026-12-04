# Review of PR #1228: one chat for everyone

- **Reviewed:** branch `claude/guest-chat-view` at `413ce1ad`, against `main` at `1d502f6b`. Read-only: nothing changed on the PR.
- **Counts:** 1 Must, 4 Should, 8 Nits.
- **How it was checked:**
  - The whole diff was read, with the code around it on the server.
  - The 207 unit tests of the nine touched chat, town and shop files pass on the head.
  - Attacks were run with hand-made clients against a local `npx wrangler dev` of the head. The two scripts are in `proof/`, with their output in `proof/output.txt`.
  - Two throwaway unit tests back S1 and S2. Their code is quoted in those findings.
- **CI:** `check` and the full e2e were still running on the head when this was written, so this review says nothing about them.

## Must

### M1. In a 1 v 1, a socket that never says hello sends a quick line from a too-young device

The PR's rule is that a guest or a too-young device sends nothing, typed or quick, in the 1 v 1. The rule only holds for a socket that says hello first.

- **Where:**
  - `packages/server/src/duel-do.ts:452` sets the seat's `guest` flag, inside the hello branch that starts at line 408.
  - `duel-do.ts:475` passes every other message to `core.message` without asking whether this socket ever said hello.
  - `packages/server/src/duel-room.ts:618` (`guestSeat`) then finds no flag and lets the quick line through.
- **Proof (live, `proof/duel.mjs`):** two signed-in accounts were paired through `/api/1v1/play`. Kid's socket carried `hc_age=under` and sent `{t:"chat", say:"good-luck"}` with no hello.

  ```
  NO HELLO, young socket sends a quick line -> ann got: [ 'chat(b:good-luck)' ]
  NO HELLO, typed -> kid got: [ 'chatNo(typed:Turn on chat to type.)' ]
  after hello, young socket's quick line -> [ 'chatNo(typed:Chat is read-only.)' ]
  ```

- **Limits:**
  - Only preset lines get through. Typed text is still refused, because `may` is unset too.
  - No guest can reach a 1 v 1, since the queue needs an account. The sender is a signed-in account on a device marked too young, using its own client.
  - The lobby isn't open to this: a lobby socket has no `playerId` until its hello, and the hello always sets the flag (`lobby-do.ts:826`, `841`).
- **Fix:** decide from the socket that sends, which also fixes S1.
  - In `duel-do.ts`, refuse a `chat` message from a socket whose attachment has no `typer` before it reaches the core, with `readerRefusal`'s words. Do the same in `lobby-do.ts`.
  - Or, as the smaller change, drop every non-hello message from a duel socket whose attachment has no `hello`.
  - Add the no-hello case to `duel-room.test.ts` or a Durable Object test.

## Should

### S1. The `guest` flag belongs to the seat and follows the last hello, so two sockets on one seat overwrite each other

- **Where:** `packages/server/src/typed-chat.ts:60-63` (`typedSeat`), called from `lobby-do.ts:826` and `duel-do.ts:452`.
- **Proof (live in a lobby, `proof/atk.mjs`):**
  - Kid's socket with `hc_age=under` was refused everything ("Chat is read-only.").
  - The same account then opened a second socket without the cookie and said hello with the seat's token.
  - The first, too-young socket could then type, and Ann received the line:

  ```
  young socket after a typer socket's hello on the same seat: [ 'chat(p2:from the young socket after the other hello)' ] | ann sees: true
  ```

- **The reverse:** a too-young device's hello on a seat silences the same account's other device, which then reads "Chat is read-only."
- **A side effect:** `lobby-do.ts:843` and `duel-do.ts:470` pass `young: false` when chat is turned on. That clears the seat's `young` mark and leaves `guest`, so a too-young seat is then told "Sign in to chat."
- **Why not a Must:** both sockets are the same account, and the second one is a typer in its own right.
- **Fix:** M1's. Keep `typer` and `young` on the socket's attachment, where they already are, and check them as each chat message arrives.

### S2. In the town with chat off, any account change wipes the server's lines from the log, and they don't come back

Chat is off by default, so this reaches most new accounts.

- **Where:** `packages/app/src/town/chat-net.ts:153`: `onAccountChange(() => { if (!mayReadTownChat()) sink.drop(() => true); })`.
- **Cause:**
  - On main `mayReadTownChat()` was false only with no account or on a too-young device. Since this PR it is false for every account with chat off.
  - The listener fires on every account update: a shop buy, an equip, XP after a game at a town table, a boss token.
  - It drops every server line, including "Ann has entered the town.", challenge lines and party lines.
  - `hear` doesn't change, so `TownChat.tsx` doesn't open the feed again, and `last` stays where it was.
- **Proof:** a throwaway test with the mocks of `packages/app/test/town-chat-net.test.ts` and `who.chat = false`:

  ```ts
  openTownFeed(sink);
  live.rider!.take({ town: { n: 3, lines: [enter, challenge] } });   // 2 lines shown
  for (const fn of who.accountHeard) fn();                           // e.g. coins changed
  expect(lines.length).toBe(2);                                      // fails: 0
  ```

- **Fix:** drop only when reading ends, and only players' lines.
  - Remember the last `mayReadTownChat()` and drop on a change from true to false.
  - Or remove this listener: `TownChat.tsx`'s `[log, hear]` effect already drops and reopens the feed when what the device may read changes.
  - Add the case above to the "chat's opt-in off" unit test.

### S3. A too-young device now reads players' lines in the town, and its Report button is live but can't work

- **Where:**
  - `packages/app/src/town/TownChat.tsx:615`: Report is disabled only on your own line.
  - `packages/server/src/api.ts:993` refuses the report.
  - `packages/server/src/town-chat-api.ts:168` gives a direct post the same words.
  - `packages/app/src/components/ProfileParts.tsx:166`: the report sheet's greyed reason says "Reporting chat is for accounts 13 and older."
- **Proof (live, `proof/atk.mjs`):**

  ```
  kid reports a town line -> 403 Chat with other players is for accounts 13 and older.
  kid -> 403 Chat with other players is for accounts 13 and older.      (POST /api/town/chat)
  ```

- **Why it matters:**
  - Before this PR a too-young device saw only "entered the town" lines, which have no menu, so this button is newly reachable.
  - It breaks "nothing hidden": the button isn't greyed until it applies.
  - The decision note gives the too-young device words that never mention age ("Chat is read-only."). These two lines still state the age rule.
  - The "Turn on chat?" notice now shows to guests and too-young devices too, and tells them "you can report anyone by tapping their name". Neither can report chat.
- **Fix:**
  - Grey Report in the town menu when `!mayTownChat()`.
  - Give `TOWN_CHAT_AGE` and the sheet's reason the same kind of words as "Chat is read-only."
  - Decide in the decision note whether readers may report what they read. A report takes nothing from the child but the tap, and the note already leans on reports covering what they read.

### S4. Eric's guard in `e2e/chat.spec.ts`: one check was weakened and isn't listed

- **Where:** `e2e/chat.spec.ts:218`, and `packages/app/src/components/QuickChat.tsx:191`.
- **What changed:**
  - Old check ("Sending closes the phrases"): `expect(phone.locator(".qchat-tab .qpop")).toHaveCount(0)`.
  - New check: `expect(phone.locator(".qchat-tab .qpop .qtype .qchip")).toHaveCount(0)`.
- **What the app does now:** on a phone the field stays open over the feed's foot after a quick line is sent. The quick buttons call only `setQuick(false)`, never the bar's `onSent`. `ChatPanel`'s own comment still says "a line sent … closes it".
- **Why it matters:** this was true for typers before, but every sender is a typer now, so it is the common case. The PR body says "The guard's own checks are unchanged".
- **Fix:** either
  - pass `onSent` through (`onSent={() => { setQuick(false); onSent?.(); }}`) and put the old assertion back, or
  - list this check old → new in the PR body for Eric.
- **The rest of the guard holds:**
  - the picks in order;
  - the 7 emoji, now checked by name;
  - Team and All;
  - the mute;
  - the tap sizes;
  - the box not overlapping the board;
  - the "GG" observer, the unread count and the board not moving.
- **The town specs:** the edits are setup only (`chatOnFor`, and the guest's `brc.chatOn`). No assertion was removed.

## Nits

- **N1. Reading's opt-in is the app's alone in the global chat and the town.**
  - The server sends players' lines to every poll, whatever `chat_on` says. Live: `off reads town: ["ann town"]` and `off reads global: ["ann hello"]`.
  - The town's lines go to a request with no cookie at all: `no cookie at all reads town: ["ann town"]`. That is from before this PR, at `api.ts:396-411`.
  - Lobbies and the 1 v 1 do filter on the server (`lobby.ts:5305-5311`, `reads` and `off`).
  - The opt-in protects the reader on their own device, so this is fine. `docs/areas/chat.md` should say the town's S3 read side is the app's, and that the server enforces the send side.
- **N2. Changes during an open socket.**
  - `typer` and `young` are fixed when the socket opens (`lobby-do.ts:717-718`, `duel-do.ts:377-381`). Signing out or answering the age question later changes nothing until it reconnects.
  - Chat turned off during a match leaves `may` set, because the server reads `chat_on` again only on `typed: true` (`lobby-do.ts:770`, `duel-do.ts:463`).
  - A signed-in account with chat off can still send quick lines by socket, though the app greys them. The global chat and the town refuse everything from such an account.
  - Fix: on `chatPrefs {typed: false}`, call `chatTyping(…, { may: false })`.
- **N3. `typer` comes from the session, and `young` from the `hc_age` cookie the device holds.**
  - `typer` needs the session's account to have an email or Google id. It is never taken from a message.
  - A hand-made client that leaves `hc_age` out is a typer. This is not from this PR and comes with a device-level age gate.
  - It means the too-young rule binds the app, and a determined client can get past it.
- **N4. Picks saved by an app loaded before the deploy.**
  - `POST /api/shop/chat` with only old ids stores an empty list (`accounts.ts:1703`). Live: `store old emoji picks -> 200 []`.
  - `chatPicksOf` falls back to the defaults only for a stored list that isn't empty, so that player's emoji row stays empty until they pick again.
  - Fix: store `null` when the cleaned list is empty and the sent one wasn't.
- **N5. Words (writing.md).**
  - "Coming back redrawn." (`Shop.tsx:192`) and "Our eight pixel emoji." (`core/chat.ts:104`) are fragments. Neither shows while the Chat packs tab is off.
  - "Turn on chat to read." shows to a guest who already reads the quick lines and the bots' lines.
  - The comment "reads and sends nothing" (`lobby.ts:5369`, `duel-room.ts:617`, `typed-chat.ts:9`) reads as "reads nothing".
- **N6. Dead code left behind.**
  - `enterOnly` (`town-chat.ts:463`).
  - `chatSlice`'s `typed` option (`global-chat-api.ts:51`).
  - `typed: !a.tooYoung` and the `shown` filter after the early return (`global-chat-api.ts:113`, `120`).
  - `typedSay`'s too-young branch (`typed-chat.ts:97`).
  - `mayHearTown`'s comment (`chat-net.ts:87`) still describes Nov 12.
- **N7. `docs/areas/shop.md` doesn't mention retired packs.** It should say they are off sale, owners keep them, and their lines don't resolve.
- **N8. A retired pack's price stays in `QUICK_CHAT.packPrices`** (`settings.ts:4740-4742`). That is fine while the packs are to come back. Say so beside it.

## What held

- **Sending in a lobby (live):** a guest and a too-young device were refused typed and quick lines, before and after `chatPrefs {typed: true}`. The words were "Sign in to chat." and "Chat is read-only."
- **Sending in the global chat (live):**
  - a guest got 401 for `text` and for `say`;
  - a too-young device got 403 "Chat is read-only." for both;
  - an account with chat off got 403.
- **Sending in the town (live):**
  - a guest got 401;
  - a too-young device got 403;
  - an account with chat off got 403 "Turn on chat first."
- **Reading:**
  - A too-young device and a guest read Ann's typed line in the lobby, the global chat and the town.
  - In the lobby they read it only after `typed: true`.
  - A seat with chat off gets nothing (`chatHears`).
- **The town's presence:** `/api/town/here` answers a too-young device `{others: [], tables: []}` before anything is read or recorded (`town-here-api.ts:94`). The split between `mayTownChat` and `mayWatchTown` leaks nothing.
- **The shop (live, with 5,000 coins):**
  - The three paid packs were refused with "That pack is off sale while it's redrawn." before the price check, and the coins didn't change.
  - An owner keeps the pack, and buying it again is a no-op that costs nothing.
  - `buyItem` is the only path that takes coins for an item (`accounts.ts:1741`). The other inventory write is the account merge (`ledger.ts:551`).
  - Retired ids resolve nowhere, on the server (`canSay`) or in the app. Old lines in a log are left out rather than shown raw.

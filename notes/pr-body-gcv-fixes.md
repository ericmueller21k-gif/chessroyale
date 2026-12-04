# PR #1228: the fix round after the review (for the director to fold into the PR body, then remove this file)

The review is on branch `review/pr-1228` (`review.md`). This round fixes its Must and its four Shoulds and takes the small nits.

## Lines for "What players see"

- **A too-young device's Report in the town is greyed, with why.** It reads the town's lines since Dec 3, so a line's menu was newly
  reachable there and its Report was live while the server refused it. Report now shows greyed with "You can't report chat on this
  device." under it, and the app sends nothing. Mute and Profile work as before. The profile's report sheet uses the same words for its
  chat reason (it said "Reporting chat is for accounts 13 and older.").
- **With chat off, the town's box keeps the server's lines.** "Ann has entered the town.", a challenge and a party line used to vanish
  the next time the account changed (coins, an item, XP) and never came back.
- **A quick line sent on a phone closes the field's popover**, as a typed line does.
- **The 1 v 1's end page keeps "GG", "Well played", "Thanks!" and "Rematch?" one tap away** (the director's call, Dec 4), behind the
  field's quick chat button, for a player who may chat. Since this PR they had stopped showing for anyone. A guest sees the greyed
  field and no lines.

## Lines for "Server"

- **Who may send in chat is each socket's own mark, replacing `TypedSeats.guest`** (the review's M1 and S1). A lobby's and a 1 v 1's
  Durable Object mark a socket as it opens (`typer`: a signed-in account on a device not too young; `young`), from the session and the
  age answer and never from a message. A `chat` message from a socket with no `typer` mark is refused before anything is read and before
  the room sees it (`typed-chat.ts` `socketRefusal`), and the answer goes to that socket alone.
  - A socket that never said hello sends nothing. Before, a too-young device's hand-made 1 v 1 client sent a quick line.
  - One account on two devices, one of them too young, sends only from the other. Before, the seat's mark followed the last hello: a
    second socket without the age answer reopened the too-young socket to typing, and a too-young device's hello stopped the other
    device typing.
  - The seat keeps only whether its account's chat is on (`TypedSeats.may`), read from a `typer` socket.
  - Squads relays no chat and a raid is a lobby, so these two objects are every socket that relays chat.
- **A too-young device's refusals never state the age rule.** A report of chat answers "You can't report chat on this device." and a
  town post "Chat is read-only." Both said "Chat with other players is for accounts 13 and older."
  A guest on a too-young device gets those words too: the town's post and the report now check the age answer before the sign-in, as
  the global chat does. It was told "Sign in to chat with other players."
- **Picks that are all retired lines are stored as none chosen** (N4), so an app loaded before the deploy that saves its old emoji
  gets the default row back, never an empty one.
- **Dead code removed** (N6): `enterOnly`, `chatSlice`'s `typed` option, `typedSay`'s too-young branch. The PR body's Server section
  says `enterOnly` "stays in the code, unused"; it is gone now.

## Lines for "Checks changed (old → new)"

- **Eric's guard in `e2e/chat.spec.ts`** ("quick chat picks in the profile: … exactly those lines in a match"), the check "Sending
  closes the phrases" (the review's S4):
  - on main: `.qchat-tab .qpop` gone;
  - at `413ce1a`: weakened to `.qchat-tab .qpop .qtype .qchip` gone (the chips alone), which the PR body didn't list;
  - now: `.qchat-tab .qpop` gone again, as on main. The app closes the popover again when a quick line is sent
    (`QuickChat.tsx`, the quick button's `onSent`).
- **`e2e/ranked-1v1.spec.ts`**, "real screens (Nov 25)…" (red on `413ce1a`'s CI, shard 10, at line 801):
  - its players: two guests → Ann signed in with chat on (`chatTyper`) and Bo a guest with chat on on his device;
  - "the end page: the post-game lines", `.dv-end-col .qgroup-lines:not(.emoji) .qchip` equal to `["GG", "Well played", "Thanks!",
    "Rematch?"]` on the resigner's page → none there until the quick chat button is tapped; then on Ann's end page the button is
    tapped and the same four lines are read from the same selector;
  - new in the same test: Bo's end page shows the field disabled with "Sign in to chat.", its quick chat button disabled and no chips;
  - every layout check is unchanged, on the same page (White's) as before. White is Ann in some games and Bo in others.
  - No other spec reads the post-game chips (`GG`, `Well played`, `Rematch?` were searched across `e2e/`).
- **`packages/app/test/internal-handbook.test.ts`**, "says what typed chat allows…": 'a device that answered the age question "too
  young" keeps the preset lines' → '… reads as a guest does ("Chat is read-only.")'. The handbook's line changed earlier in this PR and
  the check didn't, which is why `unit` was red on `413ce1a`.
- **`packages/server/test/duel-room.test.ts`:**
  - removed "a guest (signed out, not too young) sends nothing, typed or a quick line (Dec 3)";
  - removed the too-young device's send check at the end of "typed chat (Nov 7)…";
  - both moved to `duel-do.test.ts`, since the rule is the socket's now.
- **`packages/server/test/lobby-chat.test.ts`:**
  - "a guest (signed out) or a device too young reads typed lines once chat is on and sends nothing…" → "a seat nobody told the lobby
    about typing for (a guest's, a device too young's) reads typed lines once its chat is on (Dec 3)". The reading checks stay;
  - Cy's too-young send checks left "typed chat (Nov 7)…";
  - the send refusals moved to `lobby-do-chat.test.ts`.
- **`packages/server/test/town-chat.test.ts`:**
  - a too-young device's report: `TOWN_CHAT_AGE` → `CHAT_REPORT_AGE`, "You can't report chat on this device.";
  - a too-young device's post: the same check, and the words are now "Chat is read-only.";
  - removed "a device marked too young reads the "entered" lines alone…", which tested `enterOnly` (unused since Dec 3, removed).
- **New checks:**
  - `duel-do.test.ts`: "who may send in chat is each socket's own (the review of #1228, M1 and S1)…". A too-young socket with no
    hello, after its hello, beside the same account's typer socket, and with its hello last.
  - `lobby-do-chat.test.ts`, three tests: a guest's and a too-young socket send nothing and read; two sockets on one seat, in both
    hello orders; a socket that never said hello.
  - `town-chat-net.test.ts`: an account change with chat off keeps the server's lines; reading ended by an account change drops
    every line and the next poll brings the server's back; a too-young device and a guest report no chat.
  - `accounts.test.ts`: picks that are all retired lines store as none chosen; an empty list stays empty.
  - `e2e/town-chat.spec.ts`, "a tap on a player's name…": a too-young device's menu shows Report greyed with its reason, and Mute
    enabled.
- All three new server tests were run against the old server code first: each failed there.

## Lines for "Not changed"

- A too-young device still can't report a town line. It is now told so before it taps.
- A signed-in account with chat off can still send a quick line over a hand-made socket in a lobby or a 1 v 1 (the review's N2). The
  decision note says why it stays.

## Lines of the current PR body that are now wrong

- **"Server", first bullet, "`TypedSeats.guest`: a seat that isn't signed in, or is on a too-young device, sends nothing…":** the seat
  mark is gone. It is the socket's mark now (the lines for "Server" above replace it).
- **"Server", second bullet, "(`enterOnly` stays in the code, unused)":** `enterOnly` is removed.
- **"Checks changed", Eric's guard, "The guard's own checks are unchanged":** true again now. At `413ce1a` one was weaker (S4, above).
- **"Checks changed", unit tests, server, "`lobby-chat.test.ts` (new: a guest or too-young device sends nothing)" and "`duel-room.test.ts`
  (a new guest check…)":** those checks moved to `lobby-do-chat.test.ts` and `duel-do.test.ts`.
- **"Checks changed", unit tests, app, `town-chat-net.test.ts`:** still right; this round adds three checks to it (above).
- **"Not changed", "A too-young device still can't report a town line.":** still true, and its Report is now greyed with why.

## Proof (local, on the final code)

- **Typecheck:** `npm run typecheck`, every package and `e2e`, clean.
- **Unit:** `npx vitest run packages/server packages/core packages/app/test`: 410 files, 6,267 tests, all pass. The app's suite again
  after the end page's change: 237 files, 3,391 tests, all pass.
- **The review's proof scripts** (`proof/duel.mjs`, `proof/atk.mjs` from `review/pr-1228`) against `npx wrangler dev` of this code:
  - M1, the 1 v 1, no hello: `NO HELLO, young socket sends a quick line -> ann got: [] | kid got: [ 'chatNo(typed:Chat is read-only.)' ]`
    (the review's run: `ann got: [ 'chat(b:good-luck)' ]`). The typed line with no hello and the quick line after hello are refused
    with the same words.
  - S1, the lobby, two sockets on one seat: `young socket after a typer socket's hello on the same seat: [ 'chatNo(typed:Chat is
    read-only.)' ] | ann sees: false` (the review's run: the line went through, `ann sees: true`).
  - S3: `kid reports a town line -> 403 You can't report chat on this device.`; the kid's town post: `403 Chat is read-only.`
  - N4: `store old emoji picks -> 200` with the eight default pixel emoji (the review's run: `[]`).
  - Everything under the review's "What held" reads the same as in its run.
- **e2e, under the e2e lock, phone and computer:**
  - `chat.spec.ts`, `lobby-chat.spec.ts`, `global-chat.spec.ts`: 14 passed, 9 skipped (each project's own).
  - `town-chat.spec.ts`: 35 passed, 1 skipped.
  - `ranked-1v1.spec.ts`, "real screens (Nov 25)…" on the computer: red before this round, now passed three times running (15
    games; sides are a coin flip, so the layout checks ran with Ann and with Bo as White).
  - After the end page's change, the whole of `ranked-1v1.spec.ts`, `chat.spec.ts` and `lobby-chat.spec.ts`: 22 passed, 3 skipped.
  - After the last server change, again: the town's menu test, its chat-off test and the global chat's too-young test, 3 passed.
- `node e2e/ci-select.mjs` picks every spec for this PR (`lobby.ts` and `lobby-do.ts` are shared foundations), which the PR's
  `full-e2e` run covers.

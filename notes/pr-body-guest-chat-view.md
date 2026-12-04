## One chat for everyone: guests and too-young devices read the real chat; no system emoji in chat

Eric, Dec 3: "guests should be seeing the actual chat as well. They don't get some different chat version. They just aren't allowed to
chat." And: "the underage can just read like guests… I don't care if they can see chat." Decision: `docs/decisions/2026-12-03-guest-chat-view.md`.
Stills (before/after, phone and computer): branch `stills/guest-chat-view`.

**Lane:** full (who can send, a server-side refusal, retired shop packs). The director adds `full-e2e` and a review.

### What players see
- Every match's and lobby's chat (50 v 50 online and solo, lobbies, raids, the 1 v 1) shows the typed field for everyone. A guest sees
  it greyed with "Sign in to chat."; a device answered too young sees "Chat is read-only."; with chat off it's "Turn on
  chat to read." (or "to type" when signed in), and a tap turns chat on (the notice once). Team / All is greyed with it. No phrase chips
  or emoji row for anyone who can't send.
- Guests and too-young devices read players' typed lines once chat is on, in matches, lobbies and the global chat.
- Our 8 pixel emoji replace every system emoji in chat: the quick emoji, the bots' emoji, the profile's picks, the scoreboard's floats,
  the chat tab's 😊 and the unread 💬 (drawn icons now). The field's quick chat button now holds the picked emoji as well as the lines.
- The field reads "Message your team" or "Message everyone" with the Team / All switch.

### Server
- `TypedSeats.guest`: a seat that isn't signed in, or is on a too-young device, sends nothing (typed or a quick line) in a lobby, a match or
  the 1 v 1; "Sign in to chat." or "Chat is read-only.". The global chat refuses a too-young device's posts (403) and now
  sends it typed lines.
- Too-young devices read typed lines (the Nov 7 rule that withheld them is replaced, per Eric).

### Stored data and the shop
- **No change to what anyone owns.** The four Unicode emoji packs are `retired` in `core/chat.ts`: their lines resolve nowhere, saved
  picks of them fall back to the defaults, and `buyItem` refuses one ("That pack is off sale while it's redrawn."). Nothing is deleted or
  refunded, and no schema changes. The shop's chat tab stays off (since Nov 8), so nothing new shows there.
- New free pack `emoji-pixel` (`px-*`), now the default emoji picks and the bots' emoji.

### Checks changed (old → new)
- **Guard (eric.md), with Eric's OK ("yes, you can change that test guard"):** `e2e/chat.spec.ts` "quick chat picks in the profile: … exactly
  those lines in a match": its two players were guests sending with the chips → they're signed in with chat on and send the same lines
  from the field's quick chat button; emoji texts → pixel emoji names. The guard's own checks (nothing of "GG" outside the box under the
  board, the unread count, the board never moving) are unchanged. eric.md's guard line notes the change.
- `e2e/lobby-chat.spec.ts` "typed chat (Nov 7)…": "a player without chat on keeps the chips" → a guest gets the greyed field, no chips,
  no typed lines with chat off, then reads Ann's typed line after a tap turns chat on (field disabled, "Sign in to chat."). Title updated.
- `e2e/lobby-chat.spec.ts` "two players in a Default queue…", "Solo's queue…", "a private lobby…": guests sending chips → signed-in
  players (`chatTyper`) sending from the quick button (the private lobby sends a pixel emoji from the picker).
- `e2e/chat-mod.spec.ts`: Bo was a guest sending chips → signed in with chat on; his ban shows in the field's placeholder with its buttons
  greyed (was `.qchatoff` instead of the chips).
- `e2e/panel.spec.ts` "the panel under the board is never empty…": an emoji chip → a typed line from T's field (signed in).
- `e2e/home-layout.spec.ts` "phone: the queue takes the whole screen…": the "Good luck!" chip → the quick button (signed in).
- `e2e/hidden-boss-room.spec.ts`: "chips cut by the chat's bottom" → "the field's row whole in the chat's box".
- `e2e/global-chat.spec.ts` "a device the age gate marked too young keeps the quick chips…" → reads as a guest: Ann's typed line shows,
  the field greyed "Chat is read-only.", the server refuses its text and its preset line (403).
- New helpers in `e2e/helpers.ts`: `chatTyper`, `quickLine`.
- Unit: core `chat.test.ts` (pixel emoji, retired packs, picks fall back), `global-chat.test.ts`; app `chat.test.ts`,
  `typed-match-chat.test.ts` (new `typeLock` check; too-young reads); server `lobby-chat.test.ts` (new: a guest or too-young device sends
  nothing), `duel-room.test.ts` (new guest check; too-young reads), `global-chat.test.ts` (too-young reads, posts refused),
  `accounts.test.ts` (retired pack off sale), `lobby.test.ts`, `lobby-do-chat.test.ts` (sockets marked `typer`). Unicode ids → `px-*`.

### Not changed
- The town square: guests can't enter it (Dec 2); a too-young device there still sees only the bosses' chatter.
- `typedUnseen`'s "Bo doesn't see typed messages, only the quick lines." stays as it was.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtc28jym9uepz7bBK9

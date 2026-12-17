# One chat for everyone (Dec 3, 2026)

Eric, Dec 3, seeing a guest's 50 v 50 chat with the phrase chips, the system emoji row and the Team / All switch: "What's with the
emojis… we've replaced all the emojis with our own anyway… there shouldn't even be these because these are all typed areas… guests
should be seeing the actual chat as well. They don't get some different chat version. They just aren't allowed to chat." Asked about
devices answered "too young", which kept the preset lines: "the underage can just read like guests… there's no legality issue there. I
don't care if they can see chat."

- **Every match and lobby chat shows the typed field** (`ChatPanel`, `MatchChat.typeLock()`). A guest sees it greyed with "Sign in to
  chat." A device answered too young sees "Chat is read-only.", which never asks a child to sign in or change their age.
  Both read players' typed lines once chat is on, as in the global chat. With chat off the field says "Turn on chat to read." ("to type"
  for a signed-in player), and a tap turns chat on (the notice first, once). A guest gets no sign-in tap in a match, because it would
  leave the match. Typers' quick lines and picked emoji sit behind the field's quick chat button.
- **The server refuses anything a guest or a too-young device sends**, typed or a quick line, in a match, a lobby, the 1 v 1 and the
  global chat. Who may send is each socket's own mark (see "After the review" below).
- **Why reading is fine for a too-young device:** reading other players' chat collects nothing from the child, and the child can't send
  anything, so no personal information leaves the device. Moderation (the filter, reports, bans) covers what they read as it covers
  everyone. This replaces the Nov 7 rule that kept typed lines from those devices.
- **No system emoji in chat.** Quick chat's emoji are our 8 pixel emoji (`PIXEL_EMOJI`, free pack `emoji-pixel`, ids `px-*`), drawn
  wherever a line shows, the scoreboard's floats included. They are everyone's default picks and the bots' emoji. The four Unicode packs
  are `retired`: their lines resolve nowhere, saved picks of them fall back to the defaults, and the server refuses a buy. Free Basics is
  gone for good; the director's call keeps the paid three (Chess, Winter, Royal) as products to be redrawn by the item-builder lane. The
  shop's chat tab is off since Nov 8, so nothing shows there. What anyone owns is unchanged in stored data, with nothing deleted or
  refunded.
- **Team / All** stays and reads in the field: "Message your team" or "Message everyone". It's greyed while you can't send.
- **The town square:** guests can't enter it since Dec 2. A too-young device there now reads players' lines as it does everywhere else
  (it saw only the "entered the town" lines from Nov 12), and its field says "Chat is read-only." It still can't send or report, and the
  presence rule (seeing others in the town without being seen) is unchanged. The 1 v 1 needs an account since Dec 2.
- **The town honors chat's opt-in** (the director's call on the town audit's S3, Dec 3): an account that never accepted "Turn on chat?"
  read and sent typed lines in the town while the right column said "Chat is off." Now players' lines show only once chat is on (the
  bosses' and the server's own lines always do), the field says "Turn on chat to type." with a tap that turns it on, and the server
  refuses a post from an account with chat off. `mayTownChat` (presence, the hidden room, reporting) is unchanged.
- The 1 v 1's note to a typer when the other player doesn't read typed lines is now "Bo hasn't turned on typed chat, so they won't see
  this." (it said "only the quick lines", which nobody gets now).

## After the review (Dec 4, the review of #1228)

- **Who may send is each socket's, not the seat's (M1, S1).** The first build kept a `guest` mark on the seat, set by the seat's last
  hello. A 1 v 1 socket that never said hello had no mark, so a too-young device's hand-made client sent a quick line. Two sockets on
  one seat overwrote each other: the same account's hello from a device without the age answer reopened the too-young socket to
  typing, and a too-young device's hello stopped the other device typing. Now a lobby's and a 1 v 1's Durable Object mark each socket
  as it opens (`typer`: a signed-in account on a device not too young; `young`), from the session and the age answer, never from a
  message. Each `chat` message is checked against its own socket (`typed-chat.ts` `socketRefusal`) before anything is read and before
  the room sees it, and the refusal goes to that socket alone. A socket with no `typer` mark sends nothing, so a mark that was never
  set fails closed. The seat's `guest` and `young` marks are gone; the seat keeps only whether its account's chat is on, read from a
  `typer` socket. Squads relays no chat and a raid is a lobby, so these two objects are every socket that relays chat.
- **A reader doesn't report chat (S3; the director's call).** A too-young device reads the town's lines since Dec 3, which made the
  menu's Report reachable there while the server refused it. A report is something the device sends about another player, and a reader
  sends nothing in chat; what it reads is covered by the filter, other players' reports and the moderators, and it can still mute. So
  Report is greyed for it with why under it, "You can't report chat on this device.", and the app sends nothing. The server's refusal
  and the profile's report sheet use the same words, and a too-young device's refused town post now reads "Chat is read-only." The old
  lines stated the age rule ("for accounts 13 and older"), which this note already kept out of a child's chat. A guest on a too-young
  device gets the too-young words as well, on the server and in the app: the age answer is checked before the sign-in, as in the global
  chat.
- **The town's log keeps the server's lines on an account change (S2).** With chat off, every account change (coins, an item, XP)
  emptied the log of "Ann has entered the town." and the challenge and party lines, and nothing brought them back. The feed now drops
  lines only when reading ends, and then asks from the start, so the server's own lines return.
- **A quick line sent closes the phone's field (S4).** Eric's guard "sending closes the phrases" (`e2e/chat.spec.ts`) had been loosened
  to the chips alone. The quick button now closes the field's popover as a typed line does, and the guard checks the popover again.
- **Small ones.** Picks that are all retired lines are stored as none chosen, so the defaults show (N4). Two fragments became
  sentences ("These are our eight pixel emoji.", "This pack is being redrawn."), dead code went (`enterOnly`, `chatSlice`'s `typed`,
  `typedSay`'s too-young branch), and the area pages say that reading's opt-in is the app's in the town and the global chat, and what
  a retired pack is (N1, N5, N6, N7, N8).
- **The 1 v 1 end page's post-game lines (director, Dec 4: kept the post-game lines one tap away; no rule of Eric's covers it).** With
  the typed field for everyone, "GG", "Well played", "Thanks!" and "Rematch?" had stopped showing on the end page for anyone. They are
  now behind the field's quick chat button there, for a player who may chat (`ChatPanel`'s `post`, passed to the field's quick lines). A
  guest sees the greyed field and no lines, as the new rule says.
- **Left as they are.** A signed-in account with chat off can still send a quick line over a hand-made socket in a lobby or a 1 v 1
  (N2): the sender is a signed-in account and the line a preset, and tying the seat's switch to one device's message would let one of
  an account's two devices silence the other. The age mark is the device's cookie (N3), as strong as the age gate itself.

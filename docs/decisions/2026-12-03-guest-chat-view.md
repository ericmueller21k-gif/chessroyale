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
- **The server refuses anything a guest or a too-young device sends**, typed or a quick line (`TypedSeats.guest`, from the socket:
  not signed in, or too young), in a match, a lobby, the 1 v 1 and the global chat.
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

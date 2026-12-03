# One chat for everyone (Dec 3, 2026)

Eric, Dec 3, seeing a guest's 50 v 50 chat with the phrase chips, the system emoji row and the Team / All switch: "What's with the
emojis… we've replaced all the emojis with our own anyway… there shouldn't even be these because these are all typed areas… guests
should be seeing the actual chat as well. They don't get some different chat version. They just aren't allowed to chat." Asked about
devices answered "too young", which kept the preset lines: "the underage can just read like guests… there's no legality issue there. I
don't care if they can see chat."

- **Every match and lobby chat shows the typed field** (`ChatPanel`, `MatchChat.typeLock()`). A guest sees it greyed with "Sign in to
  chat." A device answered too young sees "Chat is read-only on this device.", which never asks a child to sign in or change their age.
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
- The town square and the 1 v 1 need an account since Dec 2, so guests never reach them. A too-young device in the town still sees
  only the bosses' chatter there; that wasn't changed here.

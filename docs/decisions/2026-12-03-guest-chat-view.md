# One chat for everyone (Dec 3, 2026)

Eric, Dec 3, seeing a guest's 50 v 50 chat with the phrase chips, the system emoji row and the Team / All switch: "What's with the
emojis… we've replaced all the emojis with our own anyway… there shouldn't even be these because these are all typed areas… guests
should be seeing the actual chat as well. They don't get some different chat version. They just aren't allowed to chat."

- **Every match and lobby chat shows the typed field** (`ChatPanel`, `MatchChat.typeLock()`). A guest sees it greyed with "Sign in to chat."
  and reads players' typed lines once chat is on (the device's opt-in, as the global chat); with chat off it says "Turn on chat to
  read." A signed-in player with chat off sees "Turn on chat to type.", and a tap on it turns chat on (the notice first,
  once). The quick lines stay one tap away for typers (the field's quick button). A guest in a match has no sign-in tap: it would leave
  the match. The server already sent typed lines to any seat that turned them on and refused a guest's typing; nothing changed there.
- **Only a device answered "too young" keeps the preset chips**, unchanged except for the emoji. Whether it should only read is Eric's
  to say.
- **No system emoji in chat.** Quick chat's emoji are our 8 pixel emoji (`PIXEL_EMOJI`, pack `emoji-pixel`, ids `px-*`, text `:name:`),
  drawn in the feed, the buttons, the profile's picks and the scoreboard's floats. The four Unicode packs (Basics, and Chess, Winter and
  Royal, off sale since Nov 8) are `retired`: their lines no longer resolve, and saved picks of them fall back to the defaults. The chat
  tab's 😊 and the unread 💬 are drawn icons.
- **Team / All** stays and now reads in the field: "Message your team" or "Message everyone". It's greyed while you can't send.
- **The town square and the 1 v 1** need an account since Dec 2 (`GUEST_LINES`), so guests never reach their chats. The global chat
  already worked this way ("Sign in to chat. Guests can read.").

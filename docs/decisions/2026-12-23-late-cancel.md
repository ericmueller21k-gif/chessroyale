# A canceled search's late cancel, and two questions (Dec 23, 2026)

- **The bug, live in 1 v 1:** Cancel, then PLAY again before the first ask was answered. Both searches had one ticket, so the old one's
  cancel ended the new one's game ("You left before the first moves").
- **Each search has its own name,** sent as it begins and with its cancel. A new search from the same tab starts afresh at the end of the
  line, and a cancel for a search that tab has replaced does nothing. A ticket remembers each tab's newest search, so this holds after a reload too. An app from before the deploy names none and works as it did.
- **After a reload, leaving asks first** until the server has said where the game is: it may be running, and leaving loses it.
- **Accepting a friend's invite during Auto chess against a person** asks the side menu's own question, since the invite's box shows there.

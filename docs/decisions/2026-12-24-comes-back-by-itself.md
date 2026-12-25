# A page that didn't load comes back by itself (Dec 24, 2026)

The audit of every screen with a slow, dead or garbled server. After an outage, home and the shop had no account until a reload, the
Events page stayed on "Loading…", and Sign out, a quest's reroll and Settings' switches failed without a word.

- **It asks again by itself** (`ask-again.ts`): 10 s, doubling to a minute, a quarter random so one outage's players don't return at once,
  and only while the page is on screen. Try again stays for anyone who won't wait. Busy servers are asked once, never stood in line for.
- **Every request to our API gives up after 15 s** (`guardGuestRequests`), since PLAY, parties and chats waited for good on a silent server.
- **A tap that wasn't saved says why** (`sayWhy`): one line over the foot of any screen, so nothing moves.
- **A lost connection isn't a wait for players:** the 1 v 1 and Auto chess searches say "Reconnecting…", a Squads party "Connecting…".
- **An answer without what the screen reads is a failure** (`having`): one had broken the whole app, again at every reload.

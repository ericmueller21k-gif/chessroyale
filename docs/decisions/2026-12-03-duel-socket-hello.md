# A 1 v 1 socket's hello once (Dec 3, 2026)

The ranked audit's issue 5: no message limit on a game's socket, and each `hello` cost three D1 reads and a storage write, as often as sent.
- Each socket's rate and size: the online audit's shared limiter (PR #1194, `socket-limits.ts`, `SOCKET_LIMITS`), which already wires
  `DuelGame`. Reused, not copied: this PR doesn't touch that line, so the two merge in either order.
- Added here: a hello again on a socket that said one is answered to that socket alone from the room (`DuelCore.rewelcome`), with no D1
  read, no storage write and nothing sent to the other player. The app and the residents send one hello per socket, so nothing changes
  for them.

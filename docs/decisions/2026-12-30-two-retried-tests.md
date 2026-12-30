# Two tests that passed only on a retry (Dec 30, 2026)

Both retried in #1903's run; neither was its fault.

- **Auto chess opened without its test switches** (`autochess-board.spec.ts`, "nobody starred"). The splash gives up on a silent server after 4 s (`FRONT_DOOR.splashWaitMs`) and opens the page without the sign-in options, so the switches in the address are ignored and a game at its real times begins. `openAutoChess` now gives that timer the request's own limit. With the options held for 7 s, the old way fails and the new one passes.
- **The Hidden Boss's chatter** (`recluse.spec.ts`). It asked for a line every 35 s, while his gap may be up to 36 s, so 140 s could rightly have 3 lines where it asked for 4. It now allows for the jitter: every 41 s. The longest gap allowed is as before.

Lesson: a test that opens an address with switches has to wait until the server has said they count.

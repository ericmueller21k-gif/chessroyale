# The Control Room's guard (Jan 1, 2027)

Eric, Dec 31: "it would have to be very well protected". He wants one private page to run the game from.

- **Its own address**, `control.hunchess.com`, from the first day: a browser keeps addresses apart, so nothing on the game's pages can press a
  button there or use its passkeys.
- **Our own passkeys** rather than Cloudflare's second step: Access's token doesn't say whether one was used, so the Worker couldn't check it.
  Ours also say yes to one exact change, which a sign-in can't.
- **A function for each kind of caller.** What Claude's key may do is code of its own, never a check inside Eric's.
- **It fails shut.** With the settings empty, as merged, the address doesn't exist.
- **A lost phone** is settled in Cloudflare, by a new set-up code, so that account is what everything rests on: Eric turns on its two-step sign-in.
- **No library** for the passkeys: two checks, about 120 lines on the platform's own crypto, tested against a software device and Chromium's.

How it works: `docs/areas/control-room.md`.

# A signed-in player's /town, /shop and /tower links wait for the profile (Dec 6)

Eric opened `/town?report` signed in and was sent home with the sign-up prompt. The page asks for the sign-in options and your profile
at the same time; the options answer first, and until the profile did, `limitedGuest()` read a signed-in player as a guest, so the
guest rule (Dec 2: an address that opens the shop or the town goes home, with the prompt) fired. It now waits for the profile
(`App.tsx`, `guestOut`). Checked by `e2e/landing.spec.ts`, "signed in, an address that opens the town", which fails without the fix.

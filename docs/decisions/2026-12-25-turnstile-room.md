# Turnstile's check takes no room (Dec 25, 2026)

Eric wants the board on the phone's opening screen bigger. Turnstile's row in the sign-up box would have taken it from 228 px back to 154 at
his size, for a box most people never need to touch.

- The check runs unseen (`appearance: "interaction-only"`). Someone Cloudflare asks to tap a box sees it where the main button is, and the
  button comes back once it has passed. Nothing moves, and the message line above always shows.
- It doesn't cover a button that works without it (signing in with a password, a code just typed) until one is refused, and no longer once they type again: passing it allows more
  wrong passwords an hour, and a new code needs it.
- It has the page's own theme.
- If it can't run (an ad blocker, a browser it doesn't know, no answer in `SIGN_IN.checkWaitMs`, 15 s), the box says so. Before, Play stayed greyed with no reason. Google still works.
- The server asks for the same token as before.

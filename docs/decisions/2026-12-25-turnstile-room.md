# Turnstile's check takes no room (Dec 25, 2026)

Eric wants the board on the phone's opening screen bigger. Turnstile's row in the sign-up box would have taken it from 228 px back to 154 at
his size, for a box most people never need to touch.

- The check runs unseen (`appearance: "interaction-only"`). Someone Cloudflare asks to tap a box sees it where the main button is, and the
  button comes back once it has passed. Nothing moves.
- It has the page's own theme.
- If it can't run (an ad blocker, no connection to Cloudflare), the box says so. Before, Play stayed greyed with no reason. Google still works.
- The server asks for the same token as before.

# Streamer mode (Dec 3, 2026)

Eric, Dec 3: yes to renaming Do Not Disturb "Do Not Disturb (Streamer mode)", first in Settings → Friends, and to hiding join codes
until tapped while it's on. The server's `dnd` is unchanged; the hiding is the app's alone (`components/JoinCode.tsx`).
- **Where codes hide:** the lobby's heading and big code, the Squads and Boss Battle party sheets' code and the link under it, and the
  join sheet's "Join lobby" heading. One tap shows that code everywhere it is on screen; another hides it. Copy and share are unchanged.
- **Not hidden:** the code box you type into (you need to see what you type), and the browser's address bar (`/lobby/CODE`), which the
  app can't dot out without changing how rejoining works. A streamer who shows the address bar should know; a follow-up if Eric wants it.
- **Same width:** the dots and the code sit in one grid cell, the unseen one keeping its room, so a tap moves nothing.

## Streamer mode (Eric, Dec 3)

Targeted lane (UI and copy, one small piece of logic: which codes hide and the shared tap).

**What changed**
- Settings → Friends: **Do Not Disturb (Streamer mode)** is now first in its section, and its description says it in plain words. The server's `dnd` is unchanged.
- While it's on, every join code of a private lobby or party shows as dots until tapped (`components/JoinCode.tsx`): the lobby's heading and big code, the Squads and Boss Battle party sheets' code and link, and the join sheet's "Join lobby" heading. One tap shows that code everywhere on screen; another hides it. The dots and the code share one grid cell, so nothing moves. Copy and share still give the real link. Off: as before.
- Not hidden: the code box you type into, and the browser's address bar (`/lobby/CODE`). That's noted in the decision as a possible follow-up.
- Handbook (Fair play): one line for streamers. `docs/areas/hub.md`, `docs/areas/accounts.md`, `docs/decisions/2026-12-03-streamer-mode.md`. `e2e/areas.json`: JoinCode.tsx is in friends.

**Player-visible:** the renamed and moved toggle, and dotted codes while it's on. Stills are in `notes/mockups/streamer-mode/`.

**Checks:** `e2e/friends.spec.ts` "two players…" adds a check (no checks removed or changed). Ann turns on Streamer mode, which is first in FRIENDS. Her lobby's code and heading show dots, one tap shows both, and the code keeps its box. The code is now read from the revealed code, where before it came from the heading. Also a new unit test, `packages/app/test/join-code.test.ts`.

**Proven locally:** typecheck clean, and the new unit test passes. The app's other unit tests pass except `dash-wired` and `stale`, which fail the same way on main in this container. These specs pass on both projects: friends, boss-party, squads, multiplayer, lobby-chat (passed when rerun) and front-door. The exception is front-door:69, which expects no EMAIL section; that section came to main on Dec 2 and isn't from this change.

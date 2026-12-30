# One switch for an admin's tools (Dec 30, 2026)

Eric wants to play exactly as a player does, and every admin tool to go quiet at the public opening. "See the game as a player" in Settings, Testing hides all of them on that device.

The calls:
- With it on, the app reads an admin's account as a player's, so a tool added later is hidden too if it asks `adminTools()`. A test fails on any screen that reads the profile's `admin` itself.
- It turns off the test switches as well, on a test server too, or a practice mode left on would run unseen.
- Turning it on or off loads the page again, because the town and most test switches are read once.
- It hides and never allows: the server checks every admin request as before.
- The Auto chess row in Testing is gone: home's card opens the same screen.
- `ADMIN.toolsShown` stays on until the opening.

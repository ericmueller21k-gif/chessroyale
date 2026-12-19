# The gate's Enter opens the maze, where the maze's page is allowed (Dec 18, 2026)

The token maze is on main (`/dungeon-tokens`, admins and the test switches for now). The gate's card kept Enter greyed with "Coming
soon" until the app gave the town a way in.

**Decided:**

- Enter leaves the town for the maze's page. The maze's Back puts you back in Chess Town where you stood at the gate, as a boss's
  challenge from town does. Opened by its address, Back goes home as before.
- One answer decides both the page and Enter (`App.tsx`, `dungeonAllowed`), so Enter can never open a page that refuses you. Today that
  answer is the test switches' own: admins live, everyone in development. Launch changes that one line.
- Leaving the maze drops the last fight's result. Until now you could not come back in without a reload; now you can, and an old
  result must not settle a new fight.
- Nothing new is drawn or loaded in the town: the change is one handler on a button.

Area pages: `docs/areas/dungeon-gate.md`, `docs/areas/dungeon-tokens.md`.

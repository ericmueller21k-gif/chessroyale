# A component hears its store from the draw (Dec 24, 2026)

A leader alone in a Squads party could see no members and no PLAY: the party's first news came after the window was drawn and before it
listened, as a `useEffect` runs after the paint. It was the fourth bug from this gap (Nov 14 twice, Dec 23), so the cause is fixed everywhere.

- `useRedrawOn` (`hooks.ts`) listens in a layout effect, in the same task as the draw, so nothing from the server lands between them and
  nothing is drawn twice. Hooks that set a value use `useLayoutEffect` themselves.
- A check in `keydown-layout-effect.test.ts` keeps the bare `useEffect` form out.
- Unchanged, as they read the state when they start or already listen from the draw: `useServerStatus`, Auto Chess, tower banter, the Hidden Boss's room, the town page's
  wait for the account, and the layers and hooks of the tutorials and the Welcome Chest. Listeners outside components stay too.

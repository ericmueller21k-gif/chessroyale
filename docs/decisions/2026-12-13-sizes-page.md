# The sizes page and the scenes (Dec 13)

Eric, Dec 13: "an intermediary step that allows us to see every different screen size that we're offering for each different possible thing
on a moment's notice ... with less tokens and usage ... it could be thrown on the website on an admin URL."

**What changed.** `?scene=<id>` opens one screen straight from its address with made-up props: home, the shop, the locker, the boss picker,
your profile, the Handbook, the 1 v 1's vote result and countdown, and every end page (1 v 1 win and loss, boss win and loss, raid, Battle
Tower floor, 50 v 50 ranked and unranked, Squads). One list, `packages/app/src/scenes.ts`. `/sizes` (admins only, linked from Settings →
Testing) shows a scene or any address at all eight key sizes side by side in live frames, light or dark. `scripts/key-sizes.mjs --scene <id>
[--theme]` makes the sheet in one command. KEY_SIZES moved to `packages/app/src/sizes/key-sizes.json`, read by the script and the page.

**Calls made.**
- Two kinds of scene. A page the app already opens by its address (home, the shop…) is a path scene: the scene only takes you there, so it
  isn't gated. A screen behind a game is drawn by its own components (`scene-views.tsx`) and is a test switch like `debug`: for anyone else
  the address opens the app as if it weren't there.
- Made-up data. The end pages get a match view with the fields they read; a boss's view comes from a real match runner
  with a stand-in engine, so his figure and powers read every field they expect. XP and rank are handed over up front (`xp.ts`
  `sceneGame`), so nothing is asked or written. The one request a scene makes is the app's own account load.
- Touch in a frame. A computer's browser can't make an iframe a touch screen, so `?device=touch` rewrites every pointer and hover media
  query (the stylesheets' rules and `matchMedia`) to a touch screen's answers, and `&screen=WxH` gives the device's screen. It has to work
  before the account is known, so it isn't gated by the test switches. It works only in a frame of `/sizes` (or the dev server), and it
  only changes how that frame lays itself out.
- The sideways tablet's frame is the size the browser lays the page out at there (1366 wide, from tablet-across.ts's own rule), scaled
  into a cell the device's own size, so every cell compares at one zoom.
- The countdown scene counts 5 to 1 over and over from when it opens, so each number pops in as it does in the game. A frozen number would
  fade out after its first second.

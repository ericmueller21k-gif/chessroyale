# Build it: every other computer window is fitted to a real screen

Eric said yes (Dec 30). Read `rules-common.md`, CLAUDE.md ("Only the real sizes are built"), that rule in `docs/rules/eric.md`, `briefs/fit-real-sizes.md`
(his words, what must hold), and the proof you start from: branch `claude/fit-real-sizes`, `packages/app/src/fit/`, `start.ts`. Your branch: `claude/fit-screens`.

## What ships

The proof's way (the game in a same-origin frame of exactly a real size, scaled with CSS `zoom`, a transform where that fails), on for everyone, with no switch in the address.

- **A computer window stays exactly as today** at width 1315 to 1920, height 650 to 1080, shape 1.5 to 2.3; or at width 900 to 1023, height 640 to 860. Every
  other computer window is fitted. These limits go in `packages/core/src/settings.ts`.
- To reach 650: the side menu's Settings is cut by 11 px at 1366x650 in a battle today. Tighten the menu at the laptop's size itself.
- **Phones and tablets never get the frame.** They stay as they are (`tablet-across.ts`, `--tz`), so take the touch parts out of `fit/page.ts` and `fit-size.ts`.
- Decided once, as the page opens. In a frame, a resize fits again without a reload. A window that opened as today and is dragged past the limits is fitted at its next load.
- The blank is the page's own quiet ground in each theme. The game stays in the middle.

## What must hold

1. **An ordinary window opens as fast as before.** `start.ts` puts a step before `main.tsx` for everyone: preload it, and measure the first screen before and after
   (10 loads each, 1366x768). If it's slower, find another way.
2. **Everything that leaves or reloads the page**: search the app for `location`, `history`, `window.open`, `reload(`, `beforeunload`, `beforeinstallprompt`,
   `serviceWorker`, `requestFullscreen`, `visualViewport`, `screen.`, `document.title`, `document.referrer`, `hashchange` and `focus`/`blur`, and give each what it needs in a
   frame. Google sign-in and Stripe go through the page's own address. Email links, an update while the game is open, Back and Escape, reload in the middle of a match,
   an invite link, installing the app, sound, and the keyboard all work as today.
3. **Looking away** (`lookaway.ts`): a press on the blank, or on the frame's edge, never counts. Switching tabs counts as today. Test it.
4. **No header is loosened.** `/sizes` and `/admin` are untouched.
5. Your own pawn is crystal clear at every scale; the town's and dungeon's WebGL is sharp and as fast as today (`@perf` at 2560x1300 and 3440x1440).
6. Taps, drags and drops on the board land where they look at every scale.
7. **Small windows:** say the smallest text as shown at 1280x720 and 1280x600 (a small laptop, or a big one at 150%), today and fitted. If fitted is worse to read than
   today, stop and message me with both pictures before going on.

## Tests

- The e2e suite's computer project is 1280x800 and many specs use other sizes, so the test build must not frame a window unless the test asks: one build-time value
  (as `TOWN_DOUBLED` is), not edits across the specs. Keep it out of the real build, and show that with a unit test or the build's output.
- One new spec, `e2e/fit.spec.ts`: a boss battle's moves by click and drag in a frame, Back, reload, resize, a real size with no frame, looking away, the way out to
  Google and Stripe (mocked). Unit tests for the size function and the limits.
- Change no existing check. If one has to change, tell me first.
- **Safari and Firefox:** our container only has Chromium. On your branch, add a temporary workflow (on push, `macos-latest`) that installs Playwright's WebKit and Firefox and runs
  your spec plus pictures of home, a boss battle, the 1 v 1, Chess Town and the shop at 2560x1300, 1280x720 and 1100x900. Take the file out in your last commit. No secrets in it.

## Pictures

To `stills/fit-screens`: today beside fitted, light, whole windows: those five screens at 1280x600, 1280x720, 1100x900, 2560x1300, 3440x1440 and 3840x2000; the WebKit ones;
home and a boss battle in dark at 2560x1300. Look at each yourself. Then the key-sizes sheet of home and a boss battle, which must match main's to the pixel.

## Deliver

Decision note `docs/decisions/2026-12-30-fit-screens.md`; `docs/areas/hub.md` (or the area page that covers sizes) and the rule's "how" line in `docs/rules/eric.md` updated in place
(add how it works; change none of the rule). New files placed in `e2e/areas.json`. PR body: `notes/pr-body-fit-screens.md`; I open the PR (full lane: a fresh reviewer reads it
after you). Then message me: the sha, what you measured, what each browser did, anything that got worse, the pictures' paths.

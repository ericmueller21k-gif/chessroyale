# The Mythic Crate's opening: the second strip starts like the first, no white box over the banner

Eric, Dec 6, opening a Mythic Crate on his iPhone, said the first landing "still uses an old confetti one", that the second strip "goes way too fast ... it actually waits for like 2 seconds before it spins and properly loads ... and it kind of glitches", and that there was "a random white flash of a container" when the TRANSCENDENT banner came up.

Lane: targeted (the crate opening's picture; `settings.ts` changes only comments on `CRATE_OPEN`, no number). The director decides.

## Causes found

Recorded on the preview page (new `look=mythic`), 390 × 844, every frame sampled in the page, in Chromium (full speed and 4× slower CPU) and WebKit.

1. **The "old confetti" is the Shockwave.** The Mythic Crate's first strip lands on Transcendent through the same `CrateStage` as every crate's, so it already gets #1285's Shockwave. Its Transcendent version is the rings (violet, cyan, gold), a jolt, a flash and **rainbow confetti**, as in the mockup Eric picked (`notes/assets/epic-landing/`, B: "the sparks are rainbow confetti that tumble down behind the banner"). Before the Shockwave, a Transcendent landing had no confetti at all. **Not changed.** If what Eric saw had no rings or jolt, his phone had a build from before #1285.
2. **The second strip skipped the first strip's start.** `CrateStage` gives the unseen wait, the `stillMs` still and the pull-back only to a strip with a pull-back, and `pull` defaulted to off for a beam ending (the second strip). So the second strip started 50 ms after it showed, at full speed from its first frame. The cubic ease-out is fastest at the start, and the first frame that moved was already 25 to 109 px in. That start landed on the frames that first paint 60 item drawings and the blur filter: in WebKit one frame took 412 ms. It also cut in from the first strip, which shows again for about 0.3 s as the banner's band leaves, straight to a blurred, spinning strip (the "glitch": `before-webkit-second-strip.png`, 80 → 120 ms). Its ride drawings are chunks loaded on demand. Locally they arrived during the first spin, but nothing waited for them.
3. **The white flash** is the board banner's own `.fb-flash`: `#fff` over the banner's box, 0.55 opacity at about 270 to 440 ms into the banner. On a board it lights the whole board. Here `.fischer-stage` is a 210+ px box in the middle of the dark room, so it showed as a grey-white rectangle (`before-*-banner.png`: Chromium 400 to 600 ms, WebKit 280 to 400 ms).

## The fix

- The second strip takes the pull-back (`pull`), so it gets everything the first has: it waits unseen until it starts, shows at rest, holds `CRATE_OPEN.stillMs` from its first frame shown, pulls back `pullPx` over `pullMs`, then spins `CRATE_OPEN.spinMs`. Its sounds are timed from the same start, so they still land with it.
- It waits for its tiles' ride drawings (`loadRide` for each, at most 10 s from the answer, with "Opening…" shown if it's still waiting after the banner).
- The first strip stays until the second has shown, in the same frame. Without this, the room showed empty for about three frames in between.
- The rider landing was told apart by "a beam with a pull-back". It's now its own `rider` prop.
- `.fb-flash` is off inside the crate opening (`crate-open.css`). The Shockwave has already flashed the whole stage 0.7 s earlier.
- Unchanged: what's rolled, the sounds themselves, the strips' tiles and `spinMs`, and every crate's first strip. Beta's, Winter's and a boss crate's Transcendent second strips get the same start, since they share the code.

## Timings

"Still" is from the strip's first frame shown to its first move. "Spin" is from its first frame past the pull-back to within 0.5 px of rest; both strips are set to 4,000 ms plus a 220 ms settle. The second strip covers 24 tiles to the first's 38 in that time, so it's about 40% slower at the top (about 1.8 vs 2.8 px per ms).

| | First strip: still / spin | Second strip before: still / first move / spin | Second strip after: still / spin |
| --- | --- | --- | --- |
| Chromium, full speed | 413 ms / 3,401 ms | 98 ms / already 25 px in, no pull-back / 3,287 ms | 418 ms / 3,283 ms |
| Chromium, 4× slower CPU | 421 ms / 3,412 ms | 202 ms / already 109 px in / 3,241 ms | 437 ms / 3,280 ms |
| WebKit, 3 runs | 419, 406, 416 ms / 3,371 to 3,396 ms | 521, 195 ms / 7, 14 px in / 3,305, 4,198 ms | 405, 406, 408 ms / 3,272 to 3,285 ms |

The banner's flash, its highest opacity over the frames: before 0.55 (Chromium) and 0.50 (WebKit); after, it doesn't show.

## Pictures (`docs/mythic-open-fix/`)

- `before-chromium.gif`, `after-chromium.gif`, `before-webkit.gif`, `after-webkit.gif`: the Mythic opening at phone size and full speed, from a second before the first strip lands to the second strip's card (12 fps).
- `before-*-banner.png`, `after-*-banner.png`: every frame (25 fps) round the banner's arrival, with times from the banner showing. Before has the white box; after doesn't.
- `before-*-second-strip.png`, `after-*-second-strip.png` (Chromium at 4× slower CPU, and WebKit): every frame from the banner leaving. Before, the first strip cuts to a spinning one. After, the first strip goes to the second at rest, which holds, pulls back and spins. (The video recorder's clock runs slow under load, so the time labels stretch the still. The page's own clock is in the table.)

## Checks

- `npm run typecheck`: passes.
- `packages/app/test/crate-open.test.ts`, `bonus-crate.test.ts`: 17 passed.
- e2e, the specs `node e2e/ci-select.mjs files <changed>` picks, phone and computer: `crate-banner.spec.ts` 12 passed; `boss-character`, `boss-smoke`, `claw`, `front-door`, `home-layout`, `icon-editor`, `lobby-chat`, `profile`, `shop`, `votes`, `welcome-crate`, `xp-rewards`: 158 passed, 36 skipped (tests that run on only one of the two projects), none failed. (Run alone in the container: the shared lock's `flock` isn't allowed here, and nothing else was running.)
- **Checks changed, old → new:** `e2e/crate-banner.spec.ts`, "the Transcendent banner fits its words", gains these checks (nothing removed). The banner's flash box never shows (fails on main: 0.55). A strip is on every frame until the second strip shows. The second strip shows at rest, stays still at least `stillMs` − 20 ms, and its first move is the pull-back.
- Dev only: `crate-open-preview.html?look=mythic` opens the Mythic Crate (always through Transcendent).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

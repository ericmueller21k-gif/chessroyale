## The shockwave on a rider tile and on Transcendent

Eric, Dec 5: "we actually need a bit more of an epic like thing when it does land on a rider, or when it lands on a transcendent case." Of
the three mockups he picked B: "Shockwave is cool." This builds it for both landings, from `claude/epic-landing-mockup`, with the `?epic=`
switch and directions A and C taken out.

### What changed

- `packages/app/src/crate-open/shockwave.tsx` (new): the shockwave's elements and animations. It is mounted only when a strip lands on a
  rider tile or on Transcendent. It uses Web Animations on transform and opacity on the opening's own clock, with no frame loop and no layout.
- `CrateOpenStage.tsx`: it mounts the layer and starts its animations with the rest. A rider's fill now starts at stop + 280 ms (it was
  + 80) so the impact lands first, and the beam's time is unchanged.
- `timeline.ts`: Transcendent's banner comes up at stop + 700 ms (it was + 450), a quarter of a second after the hit. `RIDER_FILL` gains
  `afterMs` and `shockMs`, and `cues(…, rider)` adds the thuds.
- `sounds.ts`: a new `impact` sound, the box's own thud without its drop and 2 dB louder (`ENDING_DB`), still under the ticks. The box's
  landing and the impact share one `thud`.
- `crate-open.css`: the shockwave's styles. The flash reaches 1200 px past the stage, because the mockup's 600 px left a visible edge on a
  1920 px window.
- `scripts/crate-open-frames.ts` (`q=`, `reduced=1`) and `scripts/crate-open-perf.mjs` (`q=`) can now play a rider landing.
- **A flake on main, fixed at its cause** (the director's add-on): `e2e/helpers.ts` `expectOpeningStart` checked "the spin goes one
  way" up to the strip's furthest point. Since Dec 5 (#1277) a boss crate's opening may tease, and a rider landing always does: the strip
  rocks on the rider's edge and may slide back, by design. A `shoot` rocks back and then goes further, so the check failed (PR #1281's
  run, shop.spec.ts:1614, "the spin goes one way at 5343 ms … Expected <= -3702.72, Received -3702.7"). The tease's path now gives
  `plainMs` and `span` (tease.ts), the stage carries `data-tease-at` and `data-tease-x`, `watchOpening` records the strip's own clock,
  and a new crate test switch `?tease=shoot|back|miss` forces a tease (app-only, read as the page opened, only where the crate switches
  apply).
- Docs: `docs/decisions/2026-12-06-epic-landing.md`, `docs/areas/shop.md`, `docs/areas/ops.md` (the `tease` switch).

### What players will see

- **A rider tile:** as the strip locks, the screen jolts, the strip squashes, a flash goes off, three rings blast across the screen and
  sparks fly from the tile in the ride's tier color, violet and white. When the shadow fills in with the ride, a second, smaller shock
  follows. Then the beam comes up and the card forms as before. Two thuds play: one under the lock and one at the fill.
- **Transcendent:** the same hit with violet, cyan and gold rings and rainbow confetti that tumbles behind the banner. The banner comes
  250 ms later than before.
- **Every other landing** (Common to Mythic boxes, and the second strip's beam) is unchanged.
- **Reduced motion:** the screen darkens around the tile and a soft glow shows behind it. Nothing jolts, flashes or flies.

Stills and GIFs (phone size, recorded in real time from a real tap on the preview's Open): `notes/assets/epic-landing/build/` on
`claude/director-notes` (`rider-shockwave.gif`, `trans-shockwave.gif`, and the key-size sheets `key-sizes-rider.png`,
`key-sizes-trans.png` 150 ms after the hit, plus `key-sizes-rider-flash.png` at the flash's peak).

### Lane: targeted

Screens and timing in the crate opening, with no stored data, money or protocol. Specs (`node e2e/ci-select.mjs files …`): the crate ones
are `crate-banner.spec.ts`, `shop.spec.ts`, `claw.spec.ts` and `welcome-crate.spec.ts` (every opening runs through `CrateStage`). The rest
come from the traced shared modules (`sound.ts`, the app's shared pieces): `boss-character`, `boss-smoke`, `front-door`, `home-layout`,
`icon-editor`, `lobby-chat`, `profile`, `votes` and `xp-rewards`.

Run locally: crate-banner, claw and welcome-crate in full (15 passed); after the flake fix, shop.spec's Boingo test and crate-banner's
"choose either crate" (2 passed); shop.spec's crate tests (`--grep "[Cc]rate"`, 28 passed); app unit
tests (all pass from the repo root); `npm run typecheck`.

### Frame times (`scripts/crate-open-perf.mjs`, an emulated iPhone 13 with its CPU slowed 4x)

| Landing | This branch | main |
| --- | --- | --- |
| Rider (Shopping Cart, `tease=back`), 3 runs | median 16.7 ms, p95 33.3–33.4 ms; long frames during the landing: none in 2 runs, three 50 ms frames in 1 | median 16.7 ms, p95 33.3–33.4 ms; none during the landing |
| Transcendent (`fischer=1`) | median 16.7 ms, p95 16.8 ms; none at the hit | median 16.7 ms, p95 16.8 ms |
| Common, Mythic box | median 16.7, p95 16.7–16.8 ms | (unchanged code path) |

The long frames both branches share come at the page's start (before the opening's clock starts) and in the tease's teeter.

### Checks changed (old → new)

- `packages/app/test/crate-open.test.ts`: new test, "the shockwave's thuds". It checks the impact under the lock on Transcendent and on a
  rider, the rider's second thud during the fill, none on any other landing, and `bannerAt` = stop + 700. The loudness test's list of
  endings gains `impact` (each ending under the ticks).
- `e2e/shop.spec.ts`, "boss tokens: an admin…": the page rewrites the two openings' answers (`page.route`; the stored rolls stay the
  server's) so that the first lands on a crate rider, which plays the shockwave (`.cox-shock`, not `.trans`, with running animations),
  and the second lands on a Common box, which doesn't. No test switch lands on a rider, and adding one would touch odds (full lane).
- `e2e/crate-banner.spec.ts`, "the Transcendent banner fits its words": each opening also checks `.cox-shock.trans` and its animations
  as the banner shows.
- `e2e/helpers.ts` `expectOpeningStart`: old: one way (never back by more than 0.5 px) up to the strip's furthest point. New: with no
  tease, the same. With a tease, one way up to its plain spin's end on the strip's clock, then the strip stays on the tease's two tiles
  (±0.5 px) for more than 10 frames. The rest of the Dec 2 check is unchanged. Cause: the tease rocks by design (above).
- `e2e/shop.spec.ts`, "Boingo's Boss Crate bought in his Funhouse": it now opens with `?tease=shoot`, so its frame check meets a tease
  on every run, and it checks that the opening teased. With the old helpers it failed every time ("the spin goes one way at 5193 ms",
  x -3702.39, the same as main's flake); with the fix it passes.
- `packages/app/test/crate-open.test.ts`: new test checking that every tease's path (each way, a box landing and a rider landing) goes one
  way through `plainMs` and then stays within `span`, the assumptions the e2e check relies on.
- No check was removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

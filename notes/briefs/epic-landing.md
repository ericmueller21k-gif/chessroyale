# A bigger moment when a crate lands on a rider or on Transcendent (mockups first)

Model Opus, effort **high** (animation). Branch `claude/epic-landing` from `claude/boss-crate-riders` (PR #1277), or from `main` once
#1277 merges. Mockups first (GIFs at phone size), then build what Eric picks.

## Eric, Dec 5
"we actually need a bit more of an epic like thing when it does land on a rider, or when it lands on a transcendent case. I feel like it
just doesn't do it justice, like how it just kind of has the same animations."

## Read first
`packages/app/src/crate-open/` (timeline.ts, CrateOpenStage.tsx, tease.ts, sounds.ts), `docs/areas/shop.md` (crate opening), #1277's
rider landing (silhouette fill, then the usual beam), and how Transcendent lands now (its banner and second strip). `.claude/LESSONS.md`.

## Mock up (two or three directions, each as a GIF of the rider landing and of the Transcendent landing)
Make both moments clearly bigger than a common drop and different from each other: for example a slow-down and hold on the winning tile,
a screen-wide flash or shockwave, light rays, the strip and screen shaking, the tile lifting toward you, confetti or sparks in the tier's
color, a louder sting (reuse the crate sounds before making new ones). Keep it cheap on a phone: CSS transforms and opacity, one canvas at
most, no per-frame layout (CLAUDE.md, "Simple beats flashy"; check the frame budget with the `@perf` specs once built). Reduced motion gets a
calm version. Push GIFs and a README to `claude/director-notes` under `notes/assets/epic-landing/` and report; the director sends Eric's
pick and you build it (every key size, the crate-open specs, a short decision note).

Commit messages end only with `Claude-Session: <your session URL>`. Don't open a PR.

## Eric's pick (Dec 5, 23:40 UTC)
"Shockwave is cool." Build **B (Shockwave)** for both the rider landing and Transcendent, from branch `claude/epic-landing-mockup`
(`crate-open/epic.tsx`, the B direction): take out the `?epic=` switch and the A and C code, keep reduced motion's calm version, check
the `@perf` specs and every key size.

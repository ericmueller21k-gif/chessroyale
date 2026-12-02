# Crate opening: still "wonky right when the animation starts" on a series crate (Opus, high; item-builder lane)

**Eric, Dec 2 (after #1133 shipped):** opening "these big boy crates" (the Beta Crate Series 001 from the Crates tab, with 8 crates
and 189 keys held) "still is like a little wonky, like right when the animation starts. It's just like it's weird." #1133 fixed the
boss crate opened over a shop room or the claw machine (the room stops drawing under it; `crate-open/cover.ts`), but Eric's case is a
series crate from its own page. Record his exact case frame by frame on an emulated phone with the CPU slowed 4× (the `watchOpening` /
`expectOpeningStart` helpers in `e2e/helpers.ts` from #1133, and `npm run frames:*` tools): tap "▶ Open · uses 1 key" on the Beta
crate's page with a big locker (many crates, keys and items owned), and look at the first second: a jump, a flash, a layout shift
as the page swaps to the opening, the strip's first frame in the wrong place, a stall while the strip's decoys or pictures are built
or decoded, the page under it still drawing, a sound starting late. Compare with a fresh account (few items) to see if the locker's
size matters. Find the cause and fix it at the cause (Eric, Oct 14: simplest fix, least lag). Extend `expectOpeningStart` so the
fixed thing stays fixed. A before/after GIF at real timing and a frame strip for Eric on `stills/crate-open-start`.
Branch `claude/crate-open-start` from origin/main. Typecheck; the crates specs locally (phone). PR body to `notes/pr-body.md`. Don't open
PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.

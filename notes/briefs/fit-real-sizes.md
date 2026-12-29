# A proof: every other window is fitted to one of the 8 real screens

Read `rules-common.md` first, then CLAUDE.md ("Only the real sizes are built"), that rule in `docs/rules/eric.md`, `packages/app/src/tablet-across.ts`,
`media.ts`, `device-class.ts` and `docs/decisions/2026-12-08-tablet-across-laptop.md`.

## What Eric said (Dec 29)

"There's maybe like 8 or so actual screens that we're building … other than that, if they're like, weird ratios, then they're automatically fitted to one
of those other ratios." "If someone's using like a widescreen, then they would just have the same height basically that we already know works, but then they
might just have extra like white space." "People with iPads … would just kind of get a smaller version of the screen, which is better than trying to fit it
perfectly into their weird like square size." "It saves us every time having to build a bunch of different things and break things."

So: a window that isn't one of `KEY_SIZES` shows one of them, laid out exactly as at that size, scaled as one piece, blank around it.

## This job: a proof, not the finished thing

Find the way that costs the least code and can break the least, build it far enough to look at, and send pictures. Behind a switch that is off for everyone
(`?fit=1` on a local build). Nothing merges from this job.

1. **How.** Compare these on a real screen or two, briefly, then pick one:
   - the game inside a same-origin frame of exactly the real size, scaled by a transform: every `@media`, `vw`, `dvh` and `position: fixed` then reads the
     real size with no rule rewritten. Check what a frame breaks: Google sign-in, Stripe's page, Turnstile, email links, Back and the address, the service
     worker and installing, focus and keys, sound, our own frame-blocking headers (say what they are; don't loosen them), memory on a phone;
   - the page scaled as `.tablet-across` is, with a way for media rules and viewport units to read the chosen size;
   - anything simpler you find.
2. **Which size.** One small pure function (window in, real size and scale out), with a unit test: the real size that fills the window best, never cut off,
   never switching back and forth while a window is dragged by a pixel. A window that is a real size is untouched, to the pixel.
3. **Computer windows and tablets first.** Phones: work out on paper what the rule does at 375x667, 393x852, 412x915 and in a phone browser whose bar comes and goes
   (390x664 to 390x844), and say what you'd do. Don't build it.
4. **What must hold:** your own pawn crystal clear at every scale (Eric's standing rule: canvases drawn at the size they're shown, scale included), the
   town's and dungeon's WebGL sharp and as fast as today, letters sharp, taps and drags on the board landing where they look, no text under 8 px as shown
   (say where a scale takes a real size's text lower).

## Pictures (whole windows, light; your best guess for the blank area's color, one quiet color in each theme)

Home, a boss battle, a 1 v 1, Chess Town and the shop at 1100x900, 1366x1024, 1536x864, 2560x1080 and 3440x1440: today beside fitted. About ten sheets in all, pushed to
`stills/fit-real-sizes`. Look at each yourself first.

## Report

By message: the way you picked and why, in a few sentences; what it would touch when built for real, and roughly how much existing size code it lets us delete; what
breaks or gets worse; the phones' answer; the pictures' paths; your branch's sha. No PR body yet.

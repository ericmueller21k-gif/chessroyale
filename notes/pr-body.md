## Crate opening: the first second on a series crate's page

Eric, Dec 2, on the Beta Crate Series 001 (8 crates, 189 keys): "still is like a little wonky, like right when the animation starts."

**What I recorded:** his case frame by frame on an emulated phone at 4× slower, with a big locker (400 items) and a fresh one. The
locker's size made no difference. Before the strip moved, only about 4 frames reached the screen in the first ~650 ms. Four causes:
- The crate page under the layer redrew its odds rows (an item picture each) at the tap and again when the answer brought the locker back.
- The stage forced a layout after each style change and drew its light masks on the first opening (setup stall 149–218 ms at 4×).
- The gold line was drawn bright on the layer's first frames, then dimmed as the strip was set up (a flash).
- The box was measured while its drop's first keyframe held it 340 px up, so the item came **down from above the strip** into the card
  instead of rising out of the box.

**What changed (player-visible):**
- The odds became one memoized `CrateOdds`, and the stage reads its sizes before any animation exists.
- The masks are made in the app's first idle moment, and the line's CSS is its resting glow (0.85).
- Setup stall: 65–96 ms. The strip now moves at about 0.8 s instead of 1 s, with steady frames.
- The line no longer flashes, and the item rises out of its box.
- Stills: branch `stills/crate-open-start` (`crate-open-start.gif` before/after, `crate-open-start-frames.png`).

**Not changed:**
- The Open tap's own handler (216–363 ms at 4×: the layer's 92 tiles drawn in the tap) is the same.
- On WebKit (Eric's iPhone), the strip's motion blur is an SVG filter painted in software over a 4,700 px strip. Headless WebKit can't
  show iOS's compositor, so it's measured but not changed. It's the next suspect if the start still feels off on his phone.

**Lane:** targeted (screens and the opening's animation setup). Specs: `crate-banner`, `shop`, `welcome-crate`, `claw` on the phone
project locally, 40 passed. CI selects 13 specs.

**Checks changed:**
- `expectOpeningStart` (e2e/helpers.ts) gained two checks: the line keeps one brightness from the first frame until the spin, and the item's rise begins inside its box.
- `crate-banner.spec.ts` gained one: the crate's odds aren't touched from the Open tap to the card.
- All three fail on the old build and pass now. No check was removed.

Decision: `docs/decisions/2026-12-02-crate-open-start.md`. Lesson: `docs/history/lessons.md`, `.claude/LESSONS.md`.

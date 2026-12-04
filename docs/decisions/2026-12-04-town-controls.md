# The town's controls: greyed zoom ends, 44 px on a phone, a pinch (Dec 4, 2026)

From the town audit (`review/fable-town`, `review.md`), findings S5, S6 and S7. Stills: branch `stills/town-controls`.

## What changed

- **The zoom pair.** It showed two states on a zoom of five steps: the dark half only said which side of the opening step you were on,
  and a button that could do nothing looked live. Now − is greyed and disabled at the farthest step and + at the closest, and the dark
  half is gone. The screen keeps the step itself (`zoomStep`), which the buttons, the wheel, a pinch and the park's step out all report.
- **Tap size.** On a touch screen (`pointer: coarse`) the arrow keys, the zoom halves and the focus button are 44 px, 4 px apart. The
  layout and the corner are the same. A mouse's stay 27 px.
- **A pinch.** Two fingers step the zoom: one step each time they spread or close by half again (`streetPinchRatio` 1.5), so a pinch
  lands on the same five steps. `town/pinch.ts` is pure and unit-tested. Nothing was added to the frame loop.

## Calls made

- **A building's pair greys the same way.** The audit suggested keeping the dark half inside a building, where the camera has two
  steps. One look everywhere is plainer: in a room one of the pair is always greyed.
- **A computer keeps 27 px.** The audit asked for a finger's size on touch screens; a mouse doesn't need it.
- **The ratio is 1.5**, so an ordinary pinch is one or two steps and the whole range takes a long one.
- **The statue close-up is a size smaller on a phone, and that stands.** The close-up fits above or beside the controls, and the corner
  grew from 87 × 90 to 140 × 142 px. Its quote's letters, old → new: 15 → 15 px at 390 × 844 (the statue about 8% smaller), 12 → 10 px
  at 390 × 664, 12.5 → 10 px at 360 × 740, 10 → 7.5 px at 320 × 568. The controls are used all the time and the statues are two set
  pieces, so the controls win. 40 px controls would not give the size back; a different layout for the corner would, and that is Eric's
  to choose. The director was told before this was built on.
- **A figure just right of and below your pawn can be under an arrow key** on a short phone screen, and at 320 px wide on the closest
  step your own pawn's right side is. The keys are see-through. Left as it is.

## Frame rate

Nothing on the frame loop changed (pointer handlers, markup and CSS only). The town's `@perf` specs on the phone project: five of six
passed on the first run; "Chess Town busy … 55 other players" failed once by 3% on its busy-to-empty ratio (8.0 ms against 7.8) and
passed three times of three when run again (empty 7.3, 7.3, 7.7 ms a frame; busy 8.9, 7.1, 7.4).

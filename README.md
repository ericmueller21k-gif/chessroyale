# Town controls: stills (Dec 4, 2026)

## As built (`claude/town-controls` at `700730d4`)

Eric picked hint option A, the white bubble ("the white's the way to go"). These are the real app, nothing laid over it.

| File | What it shows |
| --- | --- |
| `built-phone-light.png` | A phone, 390 × 844, light: the hint over your pawn on a first visit, the 44 px controls, both zoom halves live. |
| `built-phone-dark.png` | The same in dark. Only the bar differs. |
| `built-computer.png` | A computer, 1440 × 900: "Click where you want to go.", the controls still 27 px. |
| `built-statue-360x740.png` | The statue close-up on a 360 × 740 phone with the 44 px controls: its quote's letters are 10 px (they were 12.5 px with the 27 px controls). |

## The mockup (before Eric's choice)

For the town audit's S5, S6 and S7 (`review/fable-town`, `review.md`). The controls in these stills are the real app, built from
`claude/town-controls` at `030c6934`. **The first-time hint is a mock laid over the page**: it isn't built until Eric picks one.

Each sheet has four panels: hint option A, hint option B, the zoom at its farthest step, the zoom at its closest step.

| File | What it shows |
| --- | --- |
| `phone-390-light.png`, `phone-390-dark.png` | A phone, 390 × 844. |
| `phone-320-light.png`, `phone-320-dark.png` | A small phone, 320 × 568. |
| `computer-1440-light.png`, `computer-1440-dark.png` | A computer, 1440 × 900 (at half size, two panels a row). |
| `controls-close-up.png` | The corner alone: a phone before and after, then each zoom end, on a phone and a computer. |

Light and dark differ only in the bar (a phone) and the side columns (a computer): the world and its controls look the same in both.

## What changed

- **The zoom pair.** The dark half is gone. The minus is greyed and can't be pressed at the farthest of the five steps, and the plus at
  the closest. In between, both are live.
- **Tap size.** On a touch screen every control is 44 px (it was 27 px): the four arrow keys, each zoom half (46 × 44) and the focus
  button, with 4 px between them. The corner keeps its layout and its place, 14 px in from the bottom right. Nothing else moved. A
  mouse's controls stay 27 px.
- **Pinch (no still).** On a phone, spreading two fingers zooms in a step and closing them zooms out a step, so a pinch lands on the
  same five steps as the buttons.

## The hint: two options for Eric

Both say one sentence, "Tap where you want to go." (a computer: "Click where you want to go."), over your pawn. Both show on a first
visit and go the moment you first walk, and never come back on that device. A tap goes through the hint, so it never blocks a walk.

- **Option A:** the bosses' white speech bubble.
- **Option B:** the town cards' dark look, with the gold border.

The mock's type is 13 px. The bosses' own bubble is 12 px.

## Calls made, and one thing to look at

- **Inside a building** the pair greys the same way (a room has two steps, so one half is always greyed) instead of keeping the dark
  half there. The audit suggested keeping the dark half in a room; one look everywhere seemed plainer.
- **A computer keeps 27 px.** The audit asked for 44 px on touch screens only.
- **320 px wide, closest step** (`phone-320-*.png`, last panel): your pawn is large enough there that its right side sits under the
  see-through left arrow key. It doesn't at 390 px, or at any other step.

`scripts/` holds what made these (Playwright against a local `wrangler dev`, then `compose.py`).

The move clock's bar shrinks on the compositor: no layout every frame on the match screens

## What changed

The move clock's bar (`TimerBar` in `components/Countdown.tsx`: the bar over the board and its mirror under it) rendered every frame
(`useFrameNow`) and wrote a new `width: N%` on its two fills. Every match screen therefore laid the page out about 61 times a second,
even at rest. That was the audit's "a boss battle lays the page out 61 times a second" (review/fable-app, issue 4).

Now the shrink is one Web Animations `transform: scaleX(...)` per fill, from the middle, which the compositor runs. It is keyframed
at the clock's corners (its start, the God King's freeze, the full bar's cap and the deadline), so it is the same line in time. The
component renders only when its seconds (the label and the ticks), its color step or its ticking change (`timerNextChange`), on a
timer, at the same moments the old per-frame render changed them. `.timer-fill` gets `width: 100%` in CSS.

Lane: targeted (a shared component on every match screen; `Countdown.tsx` is a shared foundation in `e2e/areas.json`, so the PR runs
every spec).

## Before and after (a phone's budget: 390 x 844, CPU slowed 4x, 10 s windows; `notes/perf-battle.md`)

| Screen | State | Main thread busy | Layouts/s | Paints/s | Script ms/s | Layout ms/s |
|---|---|--:|--:|--:|--:|--:|
| boss alone | rest | 36% → 23% | 65 → 1 | 106 → 3 | 94 → 32 | 14 → 2 |
| boss alone | play | 46% → 36% | 53 → 4 | 110 → 27 | 78 → 33 | 16 → 7 |
| tower floor 1 | rest | 36% → 20% | 83 → 1 | 103 → 3 | 30 → 22 | 20 → 1 |
| tower floor 1 | play | 47% → 35% | 52 → 4 | 108 → 27 | 38 → 32 | 19 → 6 |
| 50 v 50 | rest | 65% → 55% | 50 → 7 | 147 → 56 | 18 → 16 | 25 → 13 |
| 1 v 1 | time-control vote | 28% → 23% | 59 → 0 | 178 → 41 | 11 → 18 | 14 → 0 |
| Squads | mode vote | 62% → 42% | 58 → 58 | 290 → 225 | 18 → 17 | 30 → 17 |

These are live matches measured in separate runs, so a few points of noise come with them. A boss's line on screen changes a window's
script time; it is cause 5 in the notes and is not touched here. The style recalcs a second barely move (about 60 → 60). What is left
is the compositor's animations restyled on each main-thread frame that something else still asks for: the boss's sprite loop (cause 2),
the 1 v 1 vote's own per-frame `now`, and the vote screens (cause 3). Those are the next PRs.

## Quality

- **Timing:** the same. A unit test (`packages/app/test/timer-bar.test.ts`) checks that the animation's length equals the old formula's
  at every moment, across a running clock, one starting later, extra time past the total, a freeze now and a freeze later. It also
  checks that the bar renders again exactly when its seconds, color or ticking change, every millisecond in between checked. In the
  page, a Gingerbread battle sampled over 4 s gives the same line in both builds: a 60 s total, zero at the deadline (main −18 ms,
  this −3 ms), centered, with the same color sequence.
- **Pixels:** the same bar, color and place. The one difference: the bar's two moving ends now land on fractions of a device pixel
  (a soft edge narrower than a third of a CSS pixel at 3x), where the old bar's layout snapped them to whole pixels. Still:
  `notes/assets/perf-battle-1-bar.png` (main above, this below; taken about 100 ms apart, so the lengths differ by a pixel or two).
  If Eric wants hard ends back, it costs the layout every frame.
- Ticks and the seconds label: unchanged (`useTicks` gets the same seconds; the label is the same whole second).

## Tests

- New: `packages/app/test/timer-bar.test.ts` (12 cases).
- Changed: `e2e/perf.spec.ts`, "a long boss battle on a slow phone", which now also checks that the page lays out under 15 times a
  second at rest. It measures over the first whole second with no line's bubble up, because a speech bubble is placed while it shows
  (cause 5, a later PR). Main fails it (61, 60, 62, 61, 61 a second); this passes (1, 1, 1, 1, 1). It is tagged `@perf`, so CI
  leaves it out, as before. No guard of `docs/rules/eric.md` changed.
- Ran locally: the typecheck, `timer-bar.test.ts` and `boss-clock.test.ts`, the perf test above, and `npm run frames:boss` (a move's
  frames as before; the bar is full at the new turn).

## Player-visible changes

None meant: the bar looks and runs the same, and a phone works less during a match.

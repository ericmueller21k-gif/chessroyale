# The move clock's bar shrinks on the compositor (Dec 3, 2026)

Eric, Dec 3: "the Boss 61 times a second thing is big… optimized for performance without suffering on quality." The bar
(`TimerBar`, Countdown.tsx) rendered every frame and wrote a new `width`, so every match screen laid the page out about 61 times a
second at rest. Now its shrink is one Web Animations `scaleX` from the middle, keyframed at the clock's corners (start, freeze, cap,
deadline), and it renders only when its seconds, color or ticking change (`timerNextChange`). Same line in time (unit test
`timer-bar.test.ts`), same colors and ticks. The one call: its two moving ends now land on fractions of a device pixel (a soft edge
under a third of a CSS pixel at 3x) where the old bar snapped to whole pixels. Measured in `notes/perf-battle.md`.

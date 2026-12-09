# A town glide's wait in the specs (Dec 8, 2026)

**Brief:** #1333's run 48114566095, `zebra-home.spec.ts:285` phone failed once at "the bakery comes into view" (null after 5 s), passed on retry.

**Cause (the test's):** the spec glided to the bakery itself and waited the default 5 s. The glide steps at most 0.1 s a frame (`dt` cap,
Town.tsx `frame`), so it takes about 7 frames whatever their length; CI's software-GL phone draws one every 0.4 to 0.8 s (the run's trace).
Slowing frames to 0.68 s locally put the bakery's point at 4.7 s every time; at 1x, 0.7 s. The load bar (e885ab02) didn't change it: the
commit before measures the same. A player is never short a building: at 10 frames a second or more the glide takes its usual time.

**Fix:** the redundant glide and 5 s poll before `tapInTown` (which glides itself, with 20 s) are gone from zebra-home:297 and claw's
`intoFunhouse` (the same pattern); zebra-home:111, which checks the bakery stands there, waits a glide's 20 s as `tapInTown` does.

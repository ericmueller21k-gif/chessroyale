# town.spec pins the sky by day (Nov 30, 2026)

The bloat sweep (H1): town.spec's time per main run followed the clock, not the code. A test that opened `/town` with no `?sky` drew the
UTC clock's sky, so a run between 17:30 and 05:30 UTC drew dusk or night with every light lit, on CI's software WebGL: 2 to 4 times
slower per test (tables full 23 s by day, 84 s at night) while the `?sky=day` tests stayed flat. Call: every bare `/town` in town.spec
asks for `sky=day`. No test there checks the clock's sky. The two tests named in eric.md as guards are left unchanged.

**Lane:** light (one frame of one drawing).

**What a player sees:** every 6 seconds or so Ginger thumps her cane while she stands in the boss bar. For 90 ms of that her whole figure dropped by one of its pixels, so on a phone her feet went 0.8 px past the bar's bottom edge. She no longer drops; the thump and its frost are as before.

**How it was found:** `e2e/boss-bar-same.spec.ts:283` ("nothing of the figure below the bar") failed on main's run of 456f3bf0, at 428 px and then at 390 px on its second try. It reads one moment at rest, and that frame is up about 2% of the time, so it rarely met it.

**Proof:** her lowest pixel, read thousands of times over 25 s at 320, 390 and 428 px: up to 146.8 before (the bar ends at 146.0, and the test allows 0.5), and at most 145.35 now.

`SIDE_REACH` (how far each figure's drawing reaches from its feet) follows: her reach below them is 3 of her pixels, was 4. `battle-desktop.test.ts` holds that table to the drawings.

Checks changed: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

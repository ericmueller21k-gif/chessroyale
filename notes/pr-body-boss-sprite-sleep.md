The boss's figure now sleeps between his pictures, so a tap in a boss battle shows about twice as fast on a phone.
No picture, timing or size changes for a player. Targeted lane. Note: `docs/decisions/2026-12-22-boss-figure-sleeps.md`.

**What changed**
- At rest (idle, thinking) his loop sleeps until the next picture is due. While an entrance, power, wince, run or one-shot plays, the
  every-frame loop stays. A run, a suit change or any render whose due picture differs (Big Boy's side, Hollow's lights) wakes him at once.
- Only the figure that shows is mounted. It follows `COMPUTER_LAYOUT`, the query the CSS uses. The finder's trial used `SIDES`, which
  could leave no boss on screen where the two disagree. Babur's pump measures again after a tablet turns.
- The Hidden Boss's draining heart moves in 96 steps instead of being laid out 60 times a second.

**Before → after** (local, normal CPU speed)

| | main | this branch |
|---|---|---|
| Tap to picture, phone (medians, 6 runs each) | 56 to 96 ms | 32 ms |
| Tap to picture, laptop (3 runs each) | 32 to 48 ms | 16 to 24 ms |
| Heart draining, layouts a second, phone / laptop | 63 / 62 | 23 / 21 |
| `@perf` dropped frames: Moo's cinematic | 35% | 9% |
| Super Freeze / Saw Swap / Grex's candle | 10 / 7 / 11% | 1 / 1 / 1% |
| Big Boy's snack / Santa's reply / last heart slash | 6 / 3 / 3% | 7 / 4 / 5% |

**Checks**
- Changed or removed: none. Added: one in `e2e/boss-character.spec.ts`, a run in place started at rest shows within 100 ms. It passes on
  phone and desktop, and fails with the wake taken out (150 to 199 ms).
- Typecheck, the unit tests I ran and `boss-character.spec.ts` pass with main merged in.
- **`@perf`, the bosses' 11 tests on phone, before the last merge: 9 pass, 2 fail.** Sawyer's and Chandy's fail on main too (Chandy's beam
  drops 17% here and 63% on main; the limit is 15%). Moo's fails on main only.
- The old loop ran beside the new one through 42 battles (21 bosses, phone and desktop): no cue lost, no page error. A few pictures came
  one or two looks late on slow frames. The dungeon's small bosses were not in it.
- `frames:boss`: Ginger (phone) and Boingo (laptop), clean. `frames:powers`: 18 bosses looked at. For Babur, Puddles and Santa the script
  recorded no power, so theirs rest on the 42 battles.
- A tablet turned at rest, mid-entrance and mid-power keeps one figure, and each entrance sound plays once.
- All 8 key sizes match main in place and size (Ginger, after the merge).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRrkwqutCcmQau7G712

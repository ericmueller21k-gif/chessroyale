Title: Flakes Dec 4: a boss battle's column clips below the window; a town card set again keeps its place; four test timings

**Lane: targeted** (a CSS rule, one change in the town's card placing, test timing). The PR's e2e runs the touched areas' specs: formats, the
boss specs that share `.gm-main` (boss-side, desktop-board), town, town-controls, town-chat, town-afk.

## Common cause?
None found. Main's shard times today (788 to 1,328 s) match the clean runs before 17:34, and nothing merged at 15:00 to 17:00 adds load or a
timer to every page (#1242 changed the tower's screens and `ShopRoom`'s keeper tap; #1247 was server only). Each flake had its own cause,
and two of the tests were new today (town-controls:514 from #1234, tower-party:244 from #1242).

## What changed, flake by flake
1. **formats.spec.ts:136 [desktop], the app.** Reproduced at 6x CPU throttle: during the boss's reply, a freeze's cold burst (`.pw-frost`,
   grown to 2.1 squares) on a back-row square reached 1081 px in a 1080 px window, so the page had a scrollbar for those frames. Which boss
   and power came up varied from run to run, so the flake did too. Fix: `.gm-main:has(.screen.game > .boss-dock)` was `overflow-x: clip`
   and is now `overflow: clip` (styles.css). In a battle on a computer the column is the window's height (measured at 1920×1080,
   1280×800, 1366×650 and 1000×600: top 0, height = the window's), so the cut is at the window's edge and nothing you see changes. After the
   fix, the burst reached 1081 px twice under 6x throttle and the page had 0 scroll frames.
   The test's per-frame log now records what reaches past the page when it scrolls, and prints it as the message of the count check.
   **The check itself is unchanged (still `toBe(0)`).**
2. **town.spec.ts "tables full" (was :1194) [phone], the app and the test.** Reproduced at 4x throttle (the same card place as CI, x 158.1 →
   158.2). `setCard` forgot the card's last written place on every call, including the same card set again as its Play greys.
   `placeCard` writes only after a 0.05 px move, so after the camera's last ease the card sat up to 0.05 px from its true place. The re-set
   then wrote it at the true place, which `toFixed(1)` rounded to a 0.1 px hop.
   - App fix (Town.tsx `setCard`): the same card (same kind and index) keeps its place, and its size is still measured again.
   - Test-timing fix: `openBotCard` also waits for the camera to settle after the card opens (`camSettles`, the wait it already had before
     a glide's tap). After the last card's glide, a tap sets the camera following you again, and 4 of 16 runs read the first box during
     that ease.
3. **town-controls.spec.ts:514 [phone], the test.** `__townWalk([22, 27])` with a bot on or headed for 22,27 sends you to the free square
   beside it (world.ts `destFor`, `spotNear`). You stopped at 22,26, and the test waited 60 s for the exact square. The first walk is now
   waited for wherever it ends. From the start square 22,25 a walk toward 22,27 always moves you, because ring 1 round 22,27 never
   includes 22,25. The hint checks are unchanged.
4. **town-chat.spec.ts:1309 [phone], the test.** The chips' own places (`quiet`) were read while the bots walked. A passing name tag
   nudges an edge chip along it by `chipSlideStep` (6 px) a step, so CI compared against a nudged place (18 px = 3 steps). The town is now
   held still (`__townStill`, walks ended) before `quiet` is read, as the test already did before the log checks. The end check stays
   `< 15`. Not reproduced locally before the fix (6 runs).
5. **tower-party.spec.ts:244 [phone]: not fixed, left for its own job.** Reproduced locally in about 2 of 30 runs. Server logs (temporary,
   not committed) show the 🏆 applied (`winFormTrigger` true) and both picks reaching the lobby during `play`, before the clock's end. Yet
   the floor didn't end on both pages within 120 s. The two failing snapshots differ:
   - (a) like CI's: 60 moves left, one page shows "1/2 picked" and its mate "thinking", and no stage check ran after the picks;
   - (b) the move was played without the forced win: 59 moves left, "Your move. 0/2 picked".
   Every floor 3 here was a two-boss floor. It needs a look at the lobby's pick handling and the 🏆 with two bosses (server: xhigh). With
   the pick log in, it passed 20 of 20.
6. town.spec:539 and fairplay.spec:74 (older): not looked at in this job.

7. **town-afk.spec.ts:157 [phone] (round 2), the test's clock.** Ann's page stayed in the town after the clock resumed. What moves her
   home is her own page: the away check (`watchAway`, here-net.ts) finds her hidden for 4 s or more, either on the check timer that
   `fastForward` runs or on the visibilitychange as she comes back, and calls `onAway` (one `replaceState` to `/`). Neither saw 4 s.
   Cause: Playwright's running clock ends each batch of the page's timers at the time the batch began, however long its callbacks ran
   (clockSource `_runTo` ends with `_advanceNow(to)`), so after a long frame the page's `Date.now()` steps back. In a bare page, a 3 s
   timer left `Date.now()` 3 s behind, and a read made in the gap after that timer came out 3 s ahead of the reads after it. In the town
   at 6x throttle, a non-timer sampler measured steps back of up to 0.8 s within seconds. The failing run had a 2.9 s stall as Ann hid
   (the hide's evaluate took 2,904 ms), so her `hiddenAt` was read ahead of the time the pause was later read from. Then
   `pause + 1 s + 5 s - hiddenAt` came to under 4 s, so she wasn't out, and coming back cleared the hidden time. Stepping her clock
   back 3 s just after she hides reproduces CI's failure 3 of 3 (stays on `/town?…townafk=600,600,4`).
   Fix: her clock is paused before she hides instead of after. Her hidden beat is a fetch, not a timer, so it still goes as she hides.
   She is then hidden for exactly the 5 s the test jumps. The app is unchanged: a real phone's wall clock doesn't step back after a busy
   frame. The CI clue in the passing retry (her town took 9 s to load) was the same load, but the load itself wasn't the cause.

## Player-visible changes
- None intended. On a computer, an effect drawn past the window's bottom in a boss battle is cut at the window's edge instead of adding a
  page scrollbar (it was off screen anyway).
- A town card set again (its Play greying as the tables fill) no longer moves 0.1 px.

## Checks changed (old → new)
- formats.spec.ts:136: the count check gets a message listing what reaches past the page. The check is unchanged (`toBe(0)`).
- town.spec.ts `openBotCard`: waits for the camera to settle after the card opens too (no check changed).
- town-controls.spec.ts:514: "walked to 22,27" (the exact square) → "you walked" (left the start square), then settled.
- town-chat.spec.ts:1309: the town held still before the chips' own places are read. The `< 15` check is unchanged.
- town-afk.spec.ts:157: Ann's clock is paused before she hides (it was after, with a 500 ms wait between). The checks are unchanged.
- No guard test in docs/rules/eric.md was edited, and no check was removed or loosened.

## Proof
20 repeats each, local, `--retries 0`: formats:136 desktop 20/20; town "tables full" 20/20; town-controls:514 20/20; town-chat:1309
20/20. Also "tables full"'s flow at 4x CPU throttle: 20/20 with no move (before: 1 of 8 moved, and 4 of 16 with the app fix alone).
Typecheck (app, e2e) clean.
Round 2, town-afk:157 after the fix, `--retries 0`: phone 20/20, desktop 20/20, and phone at 6x CPU throttle 20/20 (a temporary copy, not
committed). Before the fix: 20/20 locally unthrottled, and 3/3 failing when her clock steps back 3 s after she hides.

Decision: docs/decisions/2026-12-04-flakes-dec4-evening.md.

**Director's check of the clip (key sizes):** in a boss battle at 900x700, 1024x768, 1366x768, 1280x600 and 1920x1080, the battle's content ends exactly at the window's bottom (`maxBottom == innerHeight`, no page scroll). At 900 and 1024 wide the rule doesn't apply. Nothing is cut that could be scrolled to before.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR

# Main's red of Dec 11: Moo's words in his breath, and the Stranger's fade checked by the clock

Main's run 48703128667 (on 2d43e70ba) was red only because two tests passed on their retry. Each is fixed at its cause.

## Moo's words above his head: `e2e/boss-side.spec.ts:420` [desktop], 8.09 px against 10 (the game)
- **Cause:** as he lands from his entrance, his line is placed again on whichever idle frame the 100 ms check meets. Moo's idle bobs 2 px
  (6.4 px at his size). If it's placed on the low frame, at the high one the bubble's bottom sits 8.1 px over his head and its tail
  (about 10.5 px long) is in his ears. `stillFits` kept that place because it kept only the *box* 8 px off his head, never the tail.
  A probe that says the line on his low frame got 8.1 px on every breath, matching CI's 8.09. Smudgy's 1 px bob stays above 10 px, which
  is why his Dec 8 flake only showed this rarely.
- **Fix:** `speech-place.ts` `TAIL_TIP` (10 px). A kept line is placed again once his head comes nearer its edge than its tail's tip, so it
  settles at his breath's highest frame. It moves up once, by at most his bob. `speech.tsx` now leaves the bubble's 6 px pop-in dip out
  when it checks whether a kept place still fits, so the pop-in doesn't trigger a new placement.
- **Player-visible:** a boss's or the God King's line no longer has its tail touching the top of his head as he breathes. No new text.

## The Stranger's farewell: `e2e/stranger.spec.ts:270` [phone], fade 0.222 against under 0.2 (the test)
- **Cause:** the test asked the last frame seen before he's gone for an alpha under 0.2. That holds only when frames come often. On CI's
  software GPU they are about 100 ms apart and can stall. The room's timer ends the farewell at its end, so the last frame drawn can come
  155 ms before the end. That frame's alpha is 0.22, and it was drawn correctly for its time.
- **Fix:** his drawn state (`tower-floor-scene.ts`, the test hook) also records `at`, the clock it was drawn at. The test checks every frame's
  fade against that clock. This holds at any frame spacing.

## Changed checks (old → new)
- `e2e/stranger.spec.ts`: `expect(lastSeen.a).toBeLessThan(0.2)` → every frame drawn has `a` = 1 before the fade, then
  (end − at) / outMs (to 0.001), and none is drawn at or past the end ("his fade by its clock").
- `e2e/boss-side.spec.ts`: unchanged (its file guards a rule). Its check now holds because of the game fix.

## Proof (local, 1366 × 768 desktop and the phone project)
- Moo and Smudgy's words test, both projects, `--repeat-each 10`: 40/40 passed.
- A probe that says the line on Moo's low frame: before the fix, 8.1 px on every breath. After the fix, 8.1 px for one 18 ms frame, then 14.1–20.5 px.
- The Stranger's test with frames slowed by a 130 ms busy loop (frames 167 ms apart): the old check failed 1 run in 4 (0.229). The new
  check passed 4/4, and 2/2 at normal speed.
- Typecheck, the speech unit tests, and the guard `e2e/dash.spec.ts` "his words and the God King's stand by their heads" on both projects all passed.

Lane: targeted (a speech placement rule and two e2e checks). Decision: docs/decisions/2026-12-11-main-red-flakes.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRufu4kZ754ZJx1ARFp

Fix the dash.spec.ts:552 flake: a late-shown run's first cue still plays; the pop-off test counts cues heard

## What changed
CI (PR #1597, phone) read 2 of Dash's 3 pop-off smacks. With the CPU slowed, two causes showed:
- **The test** counted smacks by the frames drawn (`data-cue`). A slow tick jumps past a 90 ms click frame, and the figure still
  plays that click late (`skippedFrames`). The figure now also sends each cue it plays as a `bc-cue` event. The pop-off's exact
  counts (3 and 10) read those.
- **The game**: the pop-off's run starts when his thinking screen is first worked out. If a slow frame passes before the figure
  draws it, its first frames were looked up only from the figure's last drawing, so his first smack was never heard. `lookBackFrom`
  (BossCharacter.tsx) now looks up from the run's own start (up to `LATE_CUE_MS`). This covers every boss's run in place, not only Dash's.

No wait was widened and nothing retries.

## Player-visible
On a busy phone, the first smack's click of a moment shown late is now heard (a moment late) instead of lost. There is no new text.

## Changed checks (old → new)
- dash.spec.ts pop-off: `seen.cues["fit3:click"]`/`["fit10:click"]` (frames drawn) → `seen.heard[...]` (cues played, `bc-cue`), same
  numbers. The hang-on test's lower bounds still count frames drawn. No guard test of eric.md was touched.
- New unit check: sprite-cues.test.ts, "a run begun before the last drawing that didn't know of it".

## Tests
- At 4× CPU (6 runs): smacks drawn were 2 of 3 in 4 runs (the CI symptom), heard 3 and 10 in all 6, and all 6 passed.
- At 6× before the game fix: heard 2 of 3 in every run that got that far. After the fix: 3.
- Dash's clock tests at normal CPU, 20× each (phone): 60/60 passed. Unit tests sprite-cues and boss-character, and typecheck: green.

Lane: targeted (BossCharacter.tsx logic; no stored data or protocol).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvwn5hzPiJrnQRTBZx

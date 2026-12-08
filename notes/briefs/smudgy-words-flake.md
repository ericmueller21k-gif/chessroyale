# Flake: Smudgy's entrance words at his head (desktop) (Opus, effort high: speech placement and animation timing)

New branch `claude/smudgy-words-flake` from main. Fix the CAUSE (CLAUDE.md "fix the cause"); never loosen, skip or retry-wrap the check.
- Flaky on #1335's full run 48059762553 (Dec 8, passed on retry), desktop:
  `e2e/boss-side.spec.ts:420` "smudgy's words said through his entrance stand at his head once he's in (Dec 7)", at :455:
  `bottom 435.95 over his head's top 485.65 · Expected: <= 42 · Received: 49.70` (the bubble sat ~8 px too high over his head).
- The check is new (53ed65cf9, tower side panel, docs/decisions/2026-12-08-tower-side-panel.md; speech-place.ts stillFits).
- First decide: game or test? E.g. the test reads his head from whatever frame is drawn 600 ms after "play" while the bubble was placed
  against another frame (a bob, a raised brush), or the bubble's kept place isn't re-asked when his drawing's top moves. If the game
  is wrong (Eric would see the bubble float off his head), fix the game; if the test reads the wrong frame, make it read what the game
  placed against. Say which, with the evidence (run it ~20x locally on desktop under the shared e2e lock: `--repeat-each 20`).
- Same check runs for moo and on phone: keep them passing.
Prove: the spec's two tests x20 on desktop and phone, typecheck, the touched package's unit tests. `node scripts/impact.mjs --diff`.
Decision note ~5 lines. Lesson if the cause is a pattern. PR body in notes/pr-body.md (Lane: targeted). Push, send_message
session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only `Claude-Session: <your session URL>`.

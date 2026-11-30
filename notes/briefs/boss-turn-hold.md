# A boss's turn holds once: solo and online by one rule (Opus, high, about 1.5 hours; boss lane; Eric sees one floor first)

Read `CLAUDE.md`, `.claude/LESSONS.md` (watch any move or animation change frame by frame: `npm run frames:boss`), `docs/areas/bosses.md`
(the step API, the boss's turn timing), `docs/decisions/2026-11-29-boss-steps-solo.md` (job C: `thinkHold`, solo vs online queued),
and the #1086 review's S1 (the director's notes, `notes/STATUS.md`, "Nov 29 23:30"): a step's thinking moved 5 tower floors, and his
move then waited the whole hold again.

**The cause.** A boss's turn can be a step (a bounce, a hop, a Slam, a cast, …) and then his move. Today the hold before his move is
worked out per path: solo plays a step's thinking from its sheet (`thinkHold`, `stepHoldMs`, main's per-step numbers kept as data
by job C), then the move's own hold; online the lobby times it its own way (`bossTurnHoldMs`). So the same turn can wait twice, and
solo and online differ.

**The rule (the director's call, from job C):** one rule in `bossTurnHoldMs`, used by solo and online alike: his turn holds once.
A hold already played this turn (a step's thinking) is not held again before his move. Then remove `thinkHold` / `stepHoldMs` (the
sheets' timing data) as job C's note says. Keep every hold that's a show (a step's animation, a banner, Birdie's ride: anchor them,
#1086 review S2) and the Last Stand's own timing; this is only the thinking pause.

**First, for Eric (before the PR is ready):** measure today, per boss with a turn step, solo and online: the time from the crowd's
move landing to his move landing, with and without a step that turn (the unit or trace runs, not guesses). Then pick the one tower
floor (solo, phone) where the change shows most and record it before and after as two short videos (Playwright `recordVideo`, phone,
the same seed; the town's or the tower's existing frame tools if they fit). Push them to the `stills/boss-turn-hold` branch and put
the measurements table in `notes/pr-body.md`. The director sends Eric the videos; the PR merges only on his OK.

**Prove it:** the typecheck; packages/chess's and server's unit tests; the boss kit and parity (`KIT_PAIR_SHARE` unset, once);
`boss-steps-trace.ts` before and after: only the hold times differ, every position, power event and result identical (say how many
lines change and why); the boss e2e smoke for the bosses whose timing changes, on phone, once. `frames:boss` on the floor you
recorded. No fuzz.

**Lane:** boss lane, high. No guard test in `docs/rules/eric.md` may change; if one would, stop and report. Decision note
`docs/decisions/2026-11-30-boss-turn-hold.md` (under about 150 words); the area page's timing lines.

**Finish.** Push to `claude/boss-turn-hold` at each real step. PR body to `notes/pr-body.md` on your branch (under 40 lines: the
rule, the before → after table, player-visible: the floors whose turns get shorter, changed checks old → new). Don't open the PR or
wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English. Never name the Hidden Boss.

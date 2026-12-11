# The Hidden Boss's transformation theme: start it with room to spare

Effort high (music timing at the fight's biggest moment). Opus. Push WIP at each real step.

## Why
`e2e/recluse.spec.ts:442` (phone) flaked on PR #1369's run (78d7656d): at :592 the music log had `music:start:recluse-phase3:late`
where `music:start:recluse-phase3` was expected (music.ts:557: the theme's intro started partway in because its start time had
passed). #1369's fix-round helper measured branch and main alike: when the music code reaches the theme at the phase change, it is
only 172-196 ms before the intro must start (the theme is decoded ahead; no long task nearby). So any ~180 ms stall on a slow phone,
or on a busy CI runner, starts the intro late. Its notes: the appendix of `notes/pr-body-eager-art-fix.md` on claude/director-notes.
Eric's standing rule: fix the cause; never loosen a test to pass (and on main, a pass only on retry turns the run red).

## Job
Find why the theme is started only ~180 ms before its intro is due (when the phase change is known vs when `maybeStart` /
`recluseMusic` see it: a render, an effect, a timer?), and give it a real margin (aim: a second or more), keeping every timing the
player sees and hears: the drop on the split within a frame, the beaten theme's fade, the cutscene's length (Eric's timing, Nov 13).
Prefer scheduling from when the phase began over changing any cutscene timing. Show the margin before/after (a temporary probe is
fine; don't commit it) and the spec passing locally several times. Keep every check; list changed checks old -> new.

Before you start: `node scripts/impact.mjs <the files you plan to change>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/recluse-music-margin origin/main`. PR body at most 30 lines
to `notes/pr-body-recluse-music-margin.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch); then report to
the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Read
notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only with your Claude-Session line. American English.

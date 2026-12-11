# Containers that still change size: the shift audit's open findings

Effort medium (CSS and layout, one clear cause each). Opus. Push WIP at each real step.

## Why
Eric's standing rule (Oct 18 and 25, docs/rules/eric.md): nothing hidden, nothing shifts. Containers keep their size and place. And
every screen change is looked at in every key size (Dec 4: `node scripts/key-sizes.mjs <out.png> <path>`). PR #1366 (merged Dec 11)
fixed five shifts and mapped the screens' containers in `docs/areas/screen-containers.md`. Its sweep tools are
`notes/tools/shift-sweep.spec.ts` and `shift-sweep-cross.py` on claude/director-notes. These were left open:
1. Squads at 900-1099 px wide: a strip jumps 94 px.
2. 50 v 50: the other team's clock pill grows 32 px.
3. 1 v 1 on a computer: the "Your move" chip's width changes.
4. Squads on a computer: the clocks widen 11 px.
5. The boss dock's status line grows 3 px.
6. The tower's prop room shifts 5 px at 360 px wide.

## Job
For each one: reproduce it with the sweep, find the cause, and fix it so the container keeps one size, with the least CSS and no new
logic (simple beats flashy). If one can't be fixed without a design call, leave it and say why. Rerun the sweep before and after, and
put the numbers in the PR body. Make one key-sizes sheet per screen touched. Update screen-containers.md. Add one focused check to an
existing spec for the worst one or two (not a new spec file). Keep every check; list changed checks old -> new.

Before you start: `node scripts/impact.mjs <the files you plan to change>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: light (CSS and markup; say if anything needs logic). Branch: `git fetch origin main && git checkout -B claude/shift-audit-2
origin/main`. PR body at most 30 lines to `notes/pr-body-shift-audit-2.md` on claude/director-notes (never `.pr-body.md` or `.done` on
your branch). Then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines.
Stills on a `stills/shift-audit-2` branch. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end
only with your Claude-Session line. American English.

# Shift audit 3: the screens the first two audits didn't cover

Effort medium (CSS and small markup; no new logic expected). Opus. Push WIP at each real step.

## Why
Eric's standing rule (Oct 18, 25; Dec 4; Dec 11): nothing hidden, nothing shifts. "things can't get moved around ... text boxes being
glitched around or pixels being off on things. Like that's really what we want to also keep finding." Audits 1 and 2 (#1366, #1372)
covered the match screens and the front door: `docs/areas/screen-containers.md` lists them and what doesn't count as a finding (lists
that fill, words changing inside a box that keeps its size, anything the player opens).

## Job
1. Sweep the screens NOT covered yet, at every key size (`KEY_SIZES` in scripts/key-sizes.mjs), each box sampled every 100 ms as the
   screen does its thing (#1366's way: a throwaway sweep, not in the PR):
   - the end and results screens of each mode (1 v 1, 50 v 50, Squads, boss alone, a raid, a tower floor and a tower run's end),
     including their counters, coins and rank changes filling in;
   - the Battle Tower's own screens between floors, and the God King battle (the dock, banners, his bar);
   - the town's panels over the 3D (shop, locker, crate opening, the board keeper if built), not the 3D itself;
   - profile, settings, sign-in.
2. Fix each real shift (a container that changes size or place on its own and moves something else) with CSS or small markup:
   keep the room, grey what doesn't apply yet. Drop what's not a finding, and say so in one line.
3. Add one focused check per fix to an existing spec where it's cheap; not a new spec file.
4. Map: add the new screens to `docs/areas/screen-containers.md`.

## Rules
- Normal CPU speed only (Eric, Dec 11: skip slow phones). No 4x throttle anywhere.
- Every screen size: the PR carries the key-sizes sheet for each screen you change (`node scripts/key-sizes.mjs <out.png> <path>`), and you
  look at each cell.
- If a fix needs a redesign or a change to an Eric rule, stop and list it as open; this is not a loop.

Before you start: `node scripts/impact.mjs <real paths>`; before pushing, `node scripts/impact.mjs --diff`.
Lane: light/targeted. Branch: `git fetch origin main && git checkout -B claude/shift-audit-3 origin/main`. PR body at most 35 lines to
`notes/pr-body-shift-audit-3.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch). Then report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Stills on `stills/shift-audit-3`.
Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only with your Claude-Session line.
American English.

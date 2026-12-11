# A solo match's first frame: no 0.7-1.3 s task as the board shows

Effort high (the board's first render; a slip shows on every solo match). Opus. Push WIP at each real step.

## Why
#1362's helper measured (Chrome trace, phone, 4x CPU): a solo start's first render (`packages/app/src/board/board-foot.ts`,
`OwnBoard.tsx`, the match screen mounting) is ONE main-thread task of 0.7-1.3 s, on main before and after #1362 (merged Dec 11,
36bedacf; the match's code now loads in pieces, so this task is what's left). On a phone that's a frozen screen as the match appears.
Eric's rule (RULES.md, Nov 27-28, said many times): "Load first, then show: never lag on arrival ... a longer load is fine; lag after
it shows is not." Simple beats flashy (Oct 14): the least code, the fewest ways to break.

## Job
1. Measure first, on main: the same kind of trace (Playwright + CDP, phone emulation, 4x CPU) from tapping into a solo match (vs bots,
   and Boss alone) to its first frames. Name what in the task costs most (building the board's pieces, art or canvases drawn on mount,
   layout thrash from reading sizes after writing them, sounds decoded, the engine worker starting on the main thread...).
2. Fix the cause so no task on the way in is long (aim: none over ~200 ms at 4x CPU) and nothing lags after the match shows: heavy
   one-time work done during the loading step before the screen shows (or split into pieces that let the page paint), never deferred
   into the first seconds of play. Keep every check; list changed checks old -> new.
3. Measure again with the same trace, before/after, in the PR body. Note any sibling (Squads, Crowd, raids) that shares the cause and
   fix it there too if it's the same code; otherwise list it.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages, the lessons, Eric's
rules). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about
how long it saved or cost you.

Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/solo-first-render origin/main`. PR body at most 40 lines,
written to `notes/pr-body-solo-first-render.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch); then report
to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Traces and stills on a
`stills/solo-first-render` branch, never under docs/. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally
run only the tests you write or change plus one solo spec. Commit messages end only with your Claude-Session line. American English.

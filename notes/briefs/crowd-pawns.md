# The vote screen's crowd: no ~200 ms rebuild of 100 dressed pawns at every vote

Effort high (the vote screen's drawing; a slip shows in every Crowd vote, online Crowd, raids and solo votes). Opus. Push WIP at each real step.

## Why
#1367's helper (solo first render, Dec 11) measured at 4x CPU on a phone: the vote screen's ~100 dressed ghost pawns cost about 200 ms
(style + layout) and they are built again at every later vote. `packages/app/src/screens/Vote.tsx`: `VotePawn` is keyed
`${vote.key}:${p.id}` (line ~444) on purpose: each vote draws a pawn anew on its side with a pop, so nobody walks back. So every vote
remounts ~100 `Avatar`s (`components/Items.tsx`) and all their item SVG layers. Eric's rules: "Load first, then show: never lag on
arrival" (RULES.md, Nov 27-28) and "Simple beats flashy" (Oct 14): least code, least lag on a phone, fewest ways to break.

## Job
1. Measure on main (Playwright + CDP, phone emulation, 4x CPU): the first vote's mount and a later vote's turnover, longest task and
   what it spends on. #1367's helper's trace tools are on branch `stills/solo-first-render`: reuse them.
2. Fix the cause, keeping how it looks and moves (the pop, the glide into a zone, the depth order, items that animate: the tube's
   twist, the shine, any other moving item in the crowd). Pick the simplest way that holds. Ideas, your call: keep the per-vote pop
   without remounting the dressed Avatar (key the pop wrapper, not the art; or a reset by class); draw each distinct still look once
   (many pawns share looks) and reuse it; pictures prepared during the queue only for looks with no moving item, moving items stay SVG.
   Aim: no task over ~200 ms at 4x on the first vote, and a later vote's turnover well under that.
3. Measure again, before/after, in the PR body. Online Crowd and raids share this screen: check one of each still works (their spec).
   Look at it in the key sizes (`node scripts/key-sizes.mjs <out.png> <path>`): one sheet, crowd mid-vote. Keep every check; list
   changed checks old -> new.

Before you start: `node scripts/impact.mjs <the files you plan to change>` (give real paths; it calls a wrong path "new") and read what
it names. Before pushing, `node scripts/impact.mjs --diff`. Report what it gave you that you used, and what it missed.

Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/crowd-pawns origin/main`. PR body at most 40 lines, written to
`notes/pr-body-crowd-pawns.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch); then report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Traces and stills on a `stills/crowd-pawns`
branch, never under docs/. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run only the tests you write
or change plus the vote/crowd spec. Commit messages end only with your Claude-Session line. American English.

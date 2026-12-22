# Brief: 50 v 50 and Squads, what jumps, covers and repeats (Dec 21)

Fresh helper, branch `claude/play-fixes-layout` from main. `notes/briefs/rules-common.md` holds. The findings, each with its steps, cause
and lines: `notes/playtest-core-2026-12-21.md`; stills on branch `stills/playtest-core`. Yours: **5, 6, 7, 10, 11, 12**, from 13 the queue
that moves down 28 px, and 14. Another helper has 1, 2, 3, 4, 8, 9 (the connection, the counts, the turn's words): stay out of net.ts,
squads.ts, lobby.ts, SlotIdle.tsx and Crowd.tsx.

Read docs/areas/squads.md, crowd.md, screen-containers.md, .claude/LESSONS.md, docs/rules/eric.md and docs/rules/writing.md first. Lane: targeted.
Eric's rule: containers keep their size and place, and text gets smaller before a box gets bigger.

My calls:
- **5** `width: 100%` on `.gm-frame`; the menu stands still from the match through every cut and end page, at every computer size. Center
  the 50 v 50's end page in what's left.
- **6** Draw the knocked-out card beside the match view, so it's made once and you see the XP and coins count.
- **7** The gap and centering as measured there, and drop the line that says your place again.
- **10** The gear's room for the line too, and Play again and Home under the rewards, as on Squads' end page.
- **11** The 7 px gap in the side column. The buttons keep their size.
- **12** The tips start after the round's card has gone.
- **14** Podium: "lost 0.10 a move" (check the narrowest phone). "No vote? You're with the crowd." only for someone who hasn't voted.
  Squads' end page says your place once. Names in the board tag: narrower sides, and no break inside a word where it fits.
  In the 1 v 1: "Black is choosing", and no "0/1 picked" or "1 vote". The streak's flame clear of the place number. "YOUR POINTS" level with its neighbors.
  Leave "+0.00 · best move" alone.

Each fix gets one check that fails without it, in an existing spec. Before and after at all key sizes (`scripts/key-sizes.mjs`), on branch
`stills/play-fixes-layout`. The layout watch checks your sha before it merges.
Push once at the end, with a PR body (at most 40 lines) at notes/pr-body-play-fixes-layout.md on claude/director-notes, and send me the sha.

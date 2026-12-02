# Layout sweep: every screen at the six sizes, and one board-sizing rule. Opus, high. About 2 h

Eric, Dec 2 evening: "set up like an audit sweep to look at different screen sizes on different pages ... take screenshots at all the
different screen sizes and look and notice if there's anything off with any of the board sizing ... it's not a hard rule for everything
that it's about fitting everything to the size of the page. Again, the example being the main menu [centered, white around it, fine]. But
for the majority of things we do want to set things to fit the size when it makes sense ... if you're not sure, let me know."
Also Eric, earlier: "why aren't you doing it based on the available height ... why does it look so inconsistent?" (the results board had a
leftover 680 px cap; #1167 fixes that one).
Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, the audit (`reports/layout-audit.md`, the tool `npm run stills:layout`,
`e2e/viewports.ts`; on main once #1170 merges, else branch `claude/layout-audit`). Branch `claude/layout-sweep` from origin/main after
#1170/#1172 merge (check `git log origin/main`; if not yet, from `claude/layout-fixes`).
1. **Extend the tool to every screen** it doesn't cover yet: 1 v 1 ranked (queue, game, result), Squads (lobby, game, votes, result),
   every mode's end screen, watching/spectating, the review, the Battle Tower, the town's buildings' cards and rooms, the locker, crates
   page, profile (yours and another's), ladder, quests, settings, Handbook, legal pages, sign-in. Keep it one command, under ~30 min.
2. **Sweep** at the six sizes. Classify each screen: *fills* (has a board or real content: should use the space) or *centered* (little
   to show, like the main menu: centered with room around it is fine). Flag: a board or content capped by a fixed px number instead of
   the space, scrolling or sideways wobble, cut-off things, overlaps, a screen that's centered where it should fill (or the reverse).
3. **One board-sizing rule:** list every place a board's size is set (battle, results/review, watch, 1 v 1, Squads, tower, town rooms,
   previews) and whether it comes from the space it has or a fixed number. Propose the one rule (and where it lives) and fix the obvious
   leftovers (fixed caps from older layouts) in this PR, each with one focused check at the size it failed. Bigger changes: list them.
4. **Unsure list for Eric:** any screen where fill vs centered isn't obvious: one still per size, a one-line question each.
Report `reports/layout-sweep.md`; stills and sheets on `stills/layout-sweep`. Lane: targeted. Push at each real step;
`notes/pr-body.md` (player-visible; checks old → new); four-line report. Don't open a PR or wait on CI. Not yours: upright tablets
(helper on `claude/tablet-portrait`), speech bubbles (helper on bubbles). Commits end only with `Claude-Session: <your session URL>`.
American English.

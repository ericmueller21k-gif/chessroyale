# Layout item 11: the coin heads-up box, centered at every size. Opus, medium. About 40 min

The layout audit's item 11 (`reports/layout-audit.md` on main): the coin pop-up's "Heads up" box sits in the top half on phones, the page
under it still scrolls (112-324 px under the dim), and on the upright tablet it's phone-size in the middle (Eric's tablet rule, Dec 2:
the phone layout scaled up to ~75% of the width, centered, never edge to edge; see `--tz` in styles.css and `media.ts` once #1176 is
on main). Branch `claude/coin-headsup` from origin/main (if #1176 hasn't merged yet, from `claude/layout-sweep`). Center the box in the
window at every size (the lesson "a big panel stands in the middle of its screen"), lock the page's scroll while it's open, scale it on
the upright tablet like the other pop-ups. Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`. One focused check in an existing
spec at 360 × 740 and 1024 × 1366 (centered, no scroll under it). `npm run stills:layout -- <out> -g coins-popup`: one sheet on
`stills/coin-headsup`. Lane: light. Push; `notes/pr-body.md` (player-visible; checks old → new); two-line report. Don't open a PR.
Commits end only with `Claude-Session: <your session URL>`. American English.

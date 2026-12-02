# Tablets held upright get the phone's stacked layout, scaled up (audit items 2, 3, 9). Opus, high. About 2 h

Eric, Dec 2, looking at the audit's tablet still (1024 × 1366, a boss battle: the board 464 px in the top corner, the move list beside
it, the God King floating right, the bottom 55% empty, Dash cut off at the left): "what's this tablet looking thing where it's like there's
so much empty space there? What's the deal with that?" The cause: at 1024 px wide the game takes its computer layout, which is sized for a
short, wide window. Wide desktop stays as it is (Eric: "the wide desktop is fine").
Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md` (containers keep their size and place; nothing hidden), the audit
(`reports/layout-audit.md` on main once #1170 merges, else branch `claude/layout-audit`; stills on `stills/layout-audit`), and the layout
code (the computer media queries in `packages/app/src/styles.css`, `device-class.ts`, the battle frame `bf-frame`).
Do: one rule for "portrait and wide" (e.g. taller than wide and at least ~700 px wide; pick it and record why): such a window takes the
phone's stacked layout, scaled to the width (board at full width less the gutters, the dock, boss and pawn under it, the move list where
the phone puts it), never the computer's side columns. Every screen that had the problem: boss battles (start, powers, God King moments),
results (win, loss: one column, the review board no wider than the column), 50 v 50, Squads' game and votes, the crowd lobby. Check home,
the town, shop and the pages still look right there. Sideways tablets (1366 × 1024) keep the computer layout. Phones and computers unchanged.
Use the audit's tool: `npm run stills:layout` with `STILLS_SIZES=tablet` (and one phone and the laptop to show nothing moved there); a sheet
per touched screen on `stills/tablet-portrait` for Eric. One focused check in an existing spec at 1024 × 1366 (the board's width share
and no empty bottom half in a boss battle). Lane: targeted. Branch `claude/tablet-portrait` from `claude/layout-fixes` (it has the tool and
the fixes; merge origin/main first). Push at each real step; `notes/pr-body.md` (player-visible; checks old → new); four-line report.
Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.

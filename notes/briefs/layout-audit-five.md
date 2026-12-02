# Layout audit at five screens: what doesn't fit, overlaps or wastes space. Read-only-ish (stills tool + report). Opus, high. ~2 h

Eric, Dec 2: "I don't know how many different screen sizes we have, or ratios ... we should be able to just fit everything within 4 to 5
different known like ratios, even probably less ... cause now I have to go to mobile and see how this looks." Today he found: a God King
banner shifting the whole page, a small results board with empty space, speech bubbles over faces, Dash's steal flying off the bottom.
1. Define the five viewports (phone 390 × 844, phone landscape 844 × 390, tablet 1024 × 1366, laptop 1366 × 768, wide desktop 2048 ×
   1152) in one place (e2e helpers or a `scripts/layout-stills.ts`) so every check and still uses them.
2. A stills tool: `npm run stills:layout -- <out>` that opens every main screen at all five (home, town, a solo boss battle at its start
   and mid-power, the God King's play-move banner, results (win and loss), shop and crates, the coin pop-up, a crate opening, the
   Handbook, settings, profile, ladder, a 50 v 50 lobby and match, Squads) and saves one PNG per screen per viewport. Run it on main.
3. A report (`reports/layout-audit.md`) per screen and viewport: overlaps (text over faces, panels over the board), things off screen,
   things that shift, wasted space (a board far smaller than its room), scrollbars. Rank the top 15 by how bad they look, each with the
   still's name and the likely fix. Don't fix them here (other helpers are on the banner, the results board and the bubbles); the director
   will hand them out. Push the stills to `stills/layout-audit` (never docs/), the tool and the report to `claude/layout-audit`.
Commits end only with `Claude-Session: <your session URL>`. Four-line report. American English.

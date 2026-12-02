# Layout fixes from the audit: phones and computers (items 4, 7, 8, 11, 12, 14, 15). Opus, high. About 1.5 h

Eric, Dec 2: everything should fit at 4-5 known sizes. The audit: branch `claude/layout-audit` (PR #1170), `reports/layout-audit.md`,
stills on `stills/layout-audit` (`layout/`, `layout/sheets/`). Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md` (containers keep
their size and place; nothing hidden), `docs/rules/writing.md`. Branch `claude/layout-fixes` from `claude/layout-audit` (merge origin/main
first) so you can use `npm run stills:layout` to see before and after.
Fix, each at its cause:
- **4** results on phones: the 6 px sideways scroll on the small phone (find the 366 px element and let it shrink); tighten the room
  around the boss and pawn above the XP box so the review board starts higher. Don't touch the computer layout (#1167 changes it).
- **7** the dark move-list panel under the board in a boss battle on phones in the light theme: the theme's surface color.
- **8** the crate opening's strip and reveal card: centered vertically in the layer at every size; tiles sized by width with a cap.
- **11** the coin pop-up's heads-up box: centered, and the page under it doesn't scroll while it's open. NOTE #1160 (claude/coin-shop-popup)
  rebuilds the coin screen as a pop-up: check what main has once it merges and fix only what's still wrong; if #1160 isn't merged yet,
  leave 11 and say so.
- **12** the shop on a computer: the Crate Key not alone on a second row half below the fold (five columns where there's room).
- **14** the small phone's home cuts the player's name: test with the longest allowed name at 360 px.
- **15** the 50 v 50 lobby scrolls 57 px on the small phone.
Not yours: 1 (#1168), 5 (#1167), 10 (the bubbles helper), the tablet (2, 3, 9) and the wide desktop's empty room (6, 13): Eric decides.
Lane: light (CSS and markup moves) unless a fix needs logic; then targeted. One focused check per fix added to an existing spec (a box or
scroll measure at the size it failed), not new spec files. Re-run `stills:layout` on the touched screens; one sheet per touched screen
on `stills/layout-fixes` for Eric. Push at each real step; `notes/pr-body.md` (what changed per item, player-visible, checks old → new);
four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.

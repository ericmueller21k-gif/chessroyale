# Fix round: PR #1379 (town shop), two player-visible items. Opus, high (drawing on the board, every mode). Full lane PR, small fix.

Read notes/briefs/rules-common.md first. Work on branch `claude/town-shop` (PR #1379, head 0986b72f): pull it, commit on top, push.
Never force-push or rebase. Review findings: notes/review-town-shop.md. `node scripts/impact.mjs` before, `--diff` before pushing.

1. **The soft gradient border Eric asked for (Dec 12), missing from the PR.** Eric: the boards with a thin border "look just like dashed
   lines ... dotted lines ... make them all their primary colors and their secondary colors ... kind of a gradient ... fairly soft
   gradient ... it doesn't look like there's much of a border even is fine, but there's still kind of one." So every board skin
   (core `boards.ts` BOARD_SKINS) gets a thin border that is a soft gradient between that board's own light and dark colors, no
   pattern, no dashes: on the in-game board when the skin is on (every mode: 1 v 1, 50v50, Squads, the boss battle, solo), on
   `BoardPreview.tsx`, and on the keeper list's swatches (`.bk-swatch`, now a solid #12131a edge). Subtle: barely there, but there.
   One way for all of them (a CSS variable from `boardVars`, e.g. a border-image or a gradient ring), reusing what the board already
   draws around itself; the simplest that works on a phone without lag. Don't touch the three free boards (Classic, Green, Classic
   Gold): this is the bought boards' look. The board's size and place must not change (nothing shifts): the border sits inside the
   space the board already has, or replaces an edge it already draws. Fix boards.ts:3's "no frame" comment; a 5-line decision note.
2. **Mark colors on the new Gold and Paragon boards** (review item 2): main deepens Ctrl's yellow square, the plain arrow's
   yellow-orange and the boss glow on `[data-board-colors="gold"]`, and Shift's green on `"green"` (styles.css:675-682, :19528),
   because the defaults melt into those squares. Give the Gold Board the gold overrides and the Paragon Board the green ones (and
   check Radiant's #e58a6a against the orange arrow). One rule keyed off the skin, not copies per board if avoidable.

Prove it: typecheck, the app's unit tests you touch, `e2e/board-colors.spec.ts` on phone and desktop. One key-sizes sheet of a
match board with the Walnut board on (`node scripts/key-sizes.mjs`), and one close-up still of the border on phone and computer;
push both to `stills/town-shop` (`7-border-*.png`), each cell checked by eye. Add the changed checks to the PR body
(`notes/pr-body-town-shop.md` on claude/director-notes: append under "Changed checks" and mention the border under "What players see").
Then report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message, short. Commit messages end only with your
Claude-Session line. American English. Aim for about an hour.

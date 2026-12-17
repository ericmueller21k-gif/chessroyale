# 50 v 50: the match at every size (playtest findings 3, 7, 9, 10, 11, 15)

Branch `claude/crowd-match-layout`. Stills: branch `claude/crowd-match-layout-stills` (commit 7a172bc), `stills/`: pick and reveal sheets
before and after at every key size, 900 × 700 (vote, pick, reveal), 768 × 1024, and 1920 (vote cards, cut grid).

## What players see
- **900 × 700 (finding 3):** beside the board, the vote box's skeleton fills the slot while you pick, with the status box at its foot. Under it is the
  phone's one box (Black · White · All · Chat), 314 px wide, where two 137 px boxes sat side by side. It shows 11 rows with whole names.
  The board went from 504 to 530 px and stays in place from the vote through the reveal.
- **The side menu (finding 9):** a match's side menu starts at 1024 px, where home's frame does, so 900–1023 has no rail on either screen. The gear is still there.
- **768 × 1024 (finding 7):** the board went from 694 to 594 px, and the vote's board matches. The box under it went from 93 to 193 px, about six scoreboard rows or chat lines.
- **Scoreboard names (finding 10):** the frame's table is 12 px with narrower number columns, so the name column went from 71 to 97 px.
  Only the three 20-letter bot names are still cut ("Queen's Gambit Quinn", "Trompowsky Trina", "Zwischenzug Zak").
- **Vote cards (finding 11):** in the frame they are three rows the column's width (name 16 px, blurb 13 px, count at the right). They were three 95 px columns.
- **Reveal tags (finding 11):** the name grows with the board (9 px on phones, 14 px at 1920), and the "+N" badge grows with it.
  A long name wraps to two lines instead of "Arabi…".
- **Cut page (finding 11):** the pawn grid is up to 640 px on a computer where the height allows (420 before at 1920). The 1366 and 900 sizes are unchanged.
- **Phone top bar (finding 15):** the "Move N" block is a fixed 58 px, so "P1/50" no longer moves (it was 65, 67 or 73 px).

## Checks
- Added in `e2e/crowd.spec.ts`: "a small computer window (900 × 700, Dec 17)…". It checks no side menu, the one box beside the board at least 300 px wide,
  the skeleton rows, at least 8 rows with every name whole, and no scroll.
- Changed or removed: none. No guard in `docs/rules/eric.md` was edited.
- Local: typecheck; app unit tests (3709 passed; two failed only when run from the package folder under load, and pass from the root);
  the new check and "narrow phones: the top bar's numbers…" both passed.

## Lane
Targeted. It touches the 50 v 50 screens, the game frame's side menu (every mode at 900–1023 px with a mouse) and `styles.css`.
Watch: `desktop-board`, `boss-side` at 900 × 700, `crowd`, `votes`, `chat`.
Not done: the frame still cuts names of 20 letters. Giving them room would cost the board or the menu's labels at 1920.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt4eVki5g4dKDCYScY

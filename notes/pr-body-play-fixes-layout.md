Fixes what jumped, covered or repeated in the Dec 21 play-through of 50 v 50 and Squads (findings 5, 6, 7, 10, 11, 13's queue and 14). Finding 12 isn't in it.

**What players see**
- **Side menu:** it stays at the window's left edge through every cut and end page. It used to move in by 50 px at 1280, 93 at 1366 and 294 at 1920. The end page is centered beside it. The 1 v 1 keeps its own frame, where the menu is as far from the board as the panel is (Eric's column rule).
- **Squads, knocked out:** the card is made once, so you see its XP and coins count. The coins sit 12 px under the XP bar, and your place is said once, there and on the end page.
- **50 v 50, resigned or removed:** the line is clear of the gear, and Play again and Home are right under the rewards. On the podium page, Home is under the rewards too.
- **Power-ups:** the five ⚡ are clear of « and » on every computer and sideways tablet. The gap is 4 px: at 7 px they still overlapped by 1 to 5 px.
- **Queue:** the seats no longer move down 28 px when "Unranked: …" appears. The grid is a little smaller on short phones and upright tablets, so the page fits the screen before and after the bots come (it was 25 px too tall at 360 × 640 once they had).
- **Words:** "lost 0.10 a move" on the podium. "No vote: you're with the crowd." shows only to someone who didn't vote. With one player a side left, the top bar shows no place and no "picked" count. The line over the board says "Black is choosing" when that side has one player, and leaves out "1 vote". The status box says "White is choosing. You move next." with no count.
- **"Choosing", never "voting":** the status box used to say "White is voting." under a line that said "White team is choosing". On computers its text is 14 px (was 16), so the line and its count fit two rows.
- **A first game's coach line** ("Tap a piece, then a square. Your team's picks decide.") is whole on computers and sideways tablets, on two rows in the same box.
- **"Watch the bracket"** replaces "Spectate the bracket", on one row at 320 px and up.
- **Small looks:** six-letter names fit a small phone's square, a streak's flame is clear of a two-digit place, and YOUR POINTS is level with the other labels.

**Changed checks (old → new)**
- `crowd.spec.ts`, podium: "0.94 a move" → "lost 0.94 a move", and whole at 320, 390 and 1280 px.
- `squads-reward-line.test.ts`: "1 crate" → "You got 1 crate."; "You got 2 crates." is new.
- `desktop-board.spec.ts` (a computer's 50 v 50) and `crowd-play.spec.ts` (rows never move): they look for "is choosing" where they looked for "is voting".
- `resign.spec.ts` `endPage`, centered: room under Home → room under the page's last line, as words now follow the buttons.

**New checks, in existing specs:** `sizes` (the menu, the coins, the gear, the buttons and their words, Squads' place), `crowd-scoring` (⚡, labels, flame, names, the coach line, 1 v 1), `squads-play` (one card), `matchmaking` (the queue), `lobby-chat` (the queue page fits 320 × 568, 360 × 640 and 768 × 1024), `votes` (the line after you vote). Each fails on the build without the fixes. No check that guards a rule in `docs/rules/eric.md` changed. The 1 v 1 check in `crowd-scoring` was flaky as first written: begun during a reveal, it noted the 50 votes already on the page. It now gives that phase one pick too and notes nothing until it ends; 10 of 10 on the phone with no retries.

**Tested here:** typecheck, 4 unit files, and the changed or new e2e tests. CI runs the full e2e suite, as `game.ts` changes. Its first run failed `lobby-chat`: the kept "Unranked" room made the queue page 23 px too tall. A later run failed `desktop-board` (Eric's column rule) and `ranked-1v1` on one cause: the menu fix also moved the 1 v 1's menu, 102 px. Both fixed. Of the 33 scenes with the side menu, only the 50 v 50's end pages and Squads' page now differ in place from main.

**Still open**
- **12, tips after the round's card:** the guard in `squads-three-boards.spec.ts` expects the first tip before your first move, so it needs Eric's OK.
- Names over six letters can still break on a small phone's square.

Stills: branch `stills/play-fixes-layout`, before and after, six screens at every key size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBTaEUpqnJgpeDTkQ

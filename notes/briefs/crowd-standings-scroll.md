# 50 v 50 on a computer: the standings list that jumps, your row pinned on top, and the end screen's move-by-move. Opus, high. About 2 h

Eric, Dec 2 late, playing 50 v 50 on a wide desktop (~2000 × 1100):
1. **The standings list jumps while you scroll it.** "when I scroll on this 50v50, it constantly is showing the wrong height ... all
   buggy ... for the positions of the players ... random jumps ... there's empty space ... I think it wants to shift back to the top
   constantly every time some new action happens ... it should never change. It should only scroll how you want it to scroll ... It should
   just be completely its own thing." (The list: left of the board, "BLACK TEAM", columns POS / PLAYER / PTS / AVG / ELO / BANK, 50 rows,
   its own scrollbar.) Find why it moves: a re-render that resets scrollTop, rows re-keyed/re-ordered so the browser's scroll anchoring
   shifts, the list's height changing as rows/badges come and go, a scrollIntoView on your row, the container resizing with each move. Fix
   the cause: the list keeps its scroll position exactly as the user leaves it through every update (new picks, scores, re-sorts,
   cuts), never jumps, never shows empty space; rows have a fixed height; nothing scrolls it but the user.
2. **Your row pinned at the top.** "it should show your name above number 1, pinned there at the top. And it still says what place
   you're in. If you happen to be in first, then it would show you twice." So: a pinned row for you above the list (outside its scroll,
   so it's always visible), showing your real place, points and the rest; your row also stays in its real place in the list. Same on a
   phone if the standings list shows there (say what you did). Nothing hidden or shifting (Eric's rules): the pinned row is always there.
3. **The end screen's "Your game, move by move" looks broken** (Eric's screenshot): tapping it opens a panel ("What cost you the most",
   its moves and small board, "Every move (16)") but behind/around it two large boards show cut off at the left and right edges of the
   page (one clipped to a sliver, the other labeled "Worst move"), with empty grey boxes under them. Find what leaks (the end screen's
   boards drawn under an overlay that doesn't cover them, or a layout that breaks when the panel opens) and fix it so the panel shows
   cleanly at every size.
Read CLAUDE.md, `.claude/LESSONS.md` (watch any board/scroll change frame by frame), `docs/rules/eric.md`, the crowd area page. Reproduce
each first (a solo 50 v 50 with bots: `/?debug&pace=quick&mode=crowd`, scroll the list during play on a 1920 × 1080 window; the end
screen's move-by-move). One focused check each in existing specs (the list's scrollTop unchanged across N updates; the pinned row present
with your real place; the move-by-move panel with no board outside it). Stills: before/after for each, desktop and phone, on
`stills/crowd-standings`. Lane: targeted. Branch `claude/crowd-standings` from origin/main. Push at each real step; `notes/pr-body.md`
(player-visible; checks old → new); four-line report. Don't open a PR. Commits end only with `Claude-Session: <your session URL>`.

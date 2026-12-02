# The results screen's replay board is small on a computer. Opus, high (layout). About 1 h

Eric, Dec 2, a screenshot (computer ~2000 × 1100, a solo boss from the town, Defeat): left column (title, the boss and his pawn, the XP
box, the coin strip, quests, Play again, Back to town) fine; on the right "Your game, move by move" with a board only ~530 px square in a
~800 px column, lots of empty space around it. "Why is this board so small ... is it because there's something missing? ... if not, that
board should be noticeably bigger so it doesn't look as ugly." Find why (a max size set for when a chat or another panel sits there in
other modes? a size computed from the old layout?) and say in the PR what, if anything, normally fills that space. Make the replay board
as big as its column and the window's height allow (keeping the arrows, the move line and the caption visible without scrolling), on a
computer at 1280 to 2560 wide; the phone's layout unchanged unless it has the same problem. Nothing shifts as moves step (Eric's rule).
Read `.claude/LESSONS.md`, `docs/rules/eric.md`, the results screen's area page. One focused check in the results screen's existing e2e
spec (the board fills its column within N px at 1920 × 1080). Branch `claude/results-board-bigger` from main. One computer still on
`stills/results-board-bigger`. Push `notes/pr-body.md` (lane: light/targeted; checks changed old → new); four-line report. Don't open a PR.
Commits end only with `Claude-Session: <your session URL>`.

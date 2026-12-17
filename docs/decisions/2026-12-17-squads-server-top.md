# Squads: the engine server picks its own top moves, and lone paying answers get a spot check (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (the outside review's finding 3; PR #601's review, major 2, and delta review, minor 3).

- **Its own top moves.** A verdict on two answers that disagree scored only the devices' moves (at most 8), so two lists that both
  left out the best move got a verdict without it. Now it also asks `botWork.loneExtra` (3) of the server's quick look's moves neither
  listed (`verdictMovesWith`; at most 15, in groups past the container's 8 by `serverJudgeAt`) and keeps its best 8. The quick look is
  material and mates, so a hidden capture or mate shows; a quiet move both hid still doesn't (a full top-moves search costs more).
- **A spot check where something pays.** A same-move token's or a brilliant's verdict settled on one party's word (`how` "one") is
  checked on the engine server as soon as it's settled (its moves and 3 quick-look moves); the verdict waits for it up to
  `botWork.spotWaitMs` (15 s). Its numbers decide, a device `JUDGES.soloBlame` points off is struck, and a device still searching is
  no longer compared. No server, or no answer in time: the answer stands. It counts on the checks' row of the day.

**Left out:** `TOP_CACHE` stays gone; the main lobby's re-check of a host's boards is unchanged.

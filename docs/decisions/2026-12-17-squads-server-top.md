# Squads: the engine server picks its own top moves, and lone paying answers get a spot check (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (the outside review's finding 3; PR #601's review, major 2, and delta review, minor 3).

- **Its own top moves.** A verdict on two answers that disagree asked the engine server to score only the devices' moves (at most 8), so
  two lists that both left out the best move got a verdict without it. Now it also asks `botWork.loneExtra` (3) of the server's quick
  look's moves (`fallbackTop`) neither listed (`verdictMovesWith`), at most 15 moves, searched in groups past the container's 8 by
  `serverJudgeAt` (as the main lobby's judges), and keeps its best 8. The quick look is material and mates, so a hidden capture or mate
  shows; a quiet move both hid still doesn't (a real top-moves search would cost a full search per verdict).
- **A spot check where something pays.** A same-move token's or a brilliant's verdict settled on one party's word (`how` "one") is
  checked on the engine server as soon as it's settled (the answer's moves and 3 quick-look moves), so the answer usually comes during
  the reveal; the verdict waits for it up to `botWork.spotWaitMs` (15 s). Its numbers then decide, a device `JUDGES.soloBlame` points
  or more off gets a strike, and a device still searching is no longer compared. No server, or no answer in time: the answer stands.

**Left out:** `TOP_CACHE` (answers shared between lobbies) stays gone; the main lobby's re-check of a host's boards is unchanged.

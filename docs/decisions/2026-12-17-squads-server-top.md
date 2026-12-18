# Squads: the engine server picks its own top moves, and lone paying answers get a spot check (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (the outside review's finding 3; PR #601's review, major 2; its delta review, minor 3).

- **Its own top moves.** A verdict on two answers that disagree scored only the devices' moves (at most 8), so two lists that both
  left out the best move got a verdict without it. It now asks `botWork.loneExtra` (3) of the server's quick look's moves neither
  listed (`verdictMovesWith`; at most 15) and keeps its best 8. The quick look is material and mates: a quiet move both hid still
  doesn't show.
- **A spot check where something pays.** A same-move token's or a brilliant's verdict settled on one party's word (`how` "one") is
  checked on the engine server once settled; the verdict waits up to `botWork.spotWaitMs` (15 s). Its numbers decide, and a device
  `JUDGES.soloBlame` points off is struck. No server, or no answer in time: the answer stands.

**Left out:** `TOP_CACHE` stays gone; the main lobby's host re-check is unchanged.

## Neon round 1 (Dec 17)

- **One check an answer.** A spot check of bot work a sample (or another verdict) already sent waits on that request or takes its
  numbers (`LiveMatch.checked`): one search, one strike.
- Checks count on Squads' own row (`ENGINE_SERVER.squadsShare`); `fairHoldMs` (18 s) outlasts `spotWaitMs`.
- The 15-move cap already kept the 3 quick-look moves (lists are cut to 12 first); tested.

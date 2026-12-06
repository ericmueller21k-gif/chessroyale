# The Hidden Boss's slow moves in phase 2 (Dec 6): investigate, then fix

You are the `engine` delegate for the HunChess director (repo ericmueller21k-gif/chessroyale): read `.claude/agents/engine.md` for your
lane. Opus, effort **xhigh** (the server, the engine and a boss's strength: the xhigh lane). Nobody can
answer questions while you run: make the calls yourself, write each one down. Don't message the director: it reads your branch.

Read first: CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/engine.md`, `docs/areas/bosses.md` ("The Hidden Boss's phase 2", "Phase 2
online"), `docs/decisions/2026-11-13-recluse-server-only.md`, and `packages/server/src/bosses/recluse.ts` with
`RECLUSE_ONLINE` in `packages/core/src/settings.ts`.

**What Eric saw (Dec 6, 3:13 PM his time, about 21:13Z; his iPhone, on hunchess.com, the Hidden Boss's room fight with three bots, phase
2, his final form):** on his own board the boss's first move took about 20 seconds ("He's thinking…", every clock paused). Then it played
fine, but about 8 moves later it was very slow again. Eric: "we don't want this boss to have these kind of bugs"; and "during the
conversation that happens before this, while the kid is talking, we should be loading whatever we need to, so it's not sitting there."

**The lead:** a try takes at most `searchMs` (15 s), and one never answered is tried again 5 s past that: 20 s in all, what Eric saw. So
the first try was probably lost or timed out (a cold engine server, a container starting, a queue behind other work?), and again later.
Treat this as a lead to prove or drop.

**His strength (Eric, Dec 6, same message thread):** "I don't think it should play over like 3,000 no matter what... anything beyond
like 3,000 level play is just excessive and gonna be impossible for 4 players to beat. I'd almost say around 2,500 to 2,750 strength
should be his average in these matches, because the difficult part comes from the timer and losing hearts. But keep his current
strength in the code as an option, because it may need to revert back if we make him a little easier and then it's too easy. Hopefully
that'll help with the computation, make him think faster." Online in phase 2 he scores every legal move at `groupNodes` and plays the best
(full Stockfish at that depth: likely well above 3000). Solo, `RECLUSE_PHASE2.elo` is 2750. His phase 1 (Maia at 2650) and his child
form (1800 to 2500) are already under 3000: check, and leave them unless they're over.

## The job
1. Find out why. Read the code path from phase 2's start to his first move (the `warm?()` hook at recluse.ts:188/245 already exists:
   what does it warm, and when?). Read the logs we keep (each pause's length and each search's time are logged; `docs/areas/ops.md` says
   where). If you can't reach the live logs from here, say so and reason from the code and a local run: never guess and call it fact.
2. Reproduce what you can locally (the engine server's own tests and a local `wrangler dev` with the engine path, if the docs show how):
   the first search after idle, and a later one.
3. Fix: (a) warm the engine server (and whatever his first search needs) during his fall, the cutscene and the phase change, which take
   many seconds, so his first move is ready as play starts; (b) the cause of the later stall, if you find it (a lost try should be
   noticed sooner than 20 s if the code can know it is lost; a try stuck behind other work should not be). Keep Eric's rule: his moves come
   from the engine server alone, never a device or a quick move (Nov 13).
4. His strength in phase 2 online: aim his play at about 2,500 to 2,750 on average, never above about 3,000, from the engine server
   alone. Pick the simplest way that's measurable (fewer nodes, a move chosen within a loss of the best the way the bots' `botLoss` does,
   or Stockfish's own UCI_Elo if the engine server can set it), and say why. A setting picks it: the new strength the default, today's
   full strength kept as the other value (`RECLUSE_ONLINE.strength: "capped" | "full"` or alike), one line to switch back. Measure it:
   one sim at one setting (his phase 2 moves against Stockfish at known UCI_Elo levels, or the rating curve in
   packages/core/src/rating-curve.ts) and report his estimated strength before and after, and his search time per move before and after.
5. A test for each fix that fails without it.

Branch `claude/recluse-slow-moves` from the latest main. `npm ci` once. Push after every real step. Write
`notes/recluse-slow-moves.md` on your branch: what you found (with evidence), what you fixed, what's left and its lane, and a PR body
(`notes/pr-body-recluse-slow-moves.md`; checks changed old -> new). Area page and a decision note in the same branch if you change how it
works. Commit messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By).
Never print environment variables or keys. Waiting: one foreground `timeout 590 bash -c 'until …; do sleep 30; done'`. Aim for about two
hours. End with a 5-line report.

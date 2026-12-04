PASS 3: the game's rules and the app (from main at ec334540, after the Battle Tower update)

Paste this note first, then one bundle per message, in order. Every file is under 350 KB.

What we'd like from this pass, beyond the server work in passes 1 and 2:
- Correctness first: a rule, score, payout or limit that can come out wrong, and where two places disagree about the same rule.
- What the app sends that the server believes: anything a modified app could claim (a result, a time, a move, a count) that the server
  takes on its word. Name the server line that trusts it, if you saw it in pass 2.
- Lag and memory on a phone: work done every frame or every message that could be done once; allocations in hot loops; timers,
  listeners, sockets or audio nodes that are never released; state that grows for the whole session.
- Simpler code: duplicated logic that could be one function, dead branches, and settings that are never read.
Skip style and naming. Please mark each finding with how sure you are, and say when you didn't see the code a claim depends on.

The bundles:
1. pass3-1-rules-progression (a, b): shared rules for crates, XP, coins, payments, the shop, ranks, the ladder, the Weekly Cup, the
   tower, scoring, votes, quests and streaks (packages/core/src).
2. pass3-2-runner-squads (a, b): the match runner, the Stockfish interface, the solo check, timeout moves and Squads' match rules
   (packages/chess/src). The opening-theory data file is listed, not included.
3. pass3-3-bosses (a, b, c): the boss framework (core boss.ts) and the bosses not read in pass 1.
4. pass3-4-client-net (a, b, c): the app's networking, sign-in, solo play, 1 v 1, Squads, the tower, chat, the main app shell, the
   service worker and the build config.
5. pass3-5-client-perf (a to e): the board, the town's renderer (2D and WebGL), its world and screen, sound and music.
6. pass3-6-settings (a, b): every tunable in one file (the rest of what pass 1 read in part).

Left out on purpose: pixel-art and item-art data (about 9 MB of drawings as code), the stylesheets (we'll measure unused CSS with a tool
instead), tests, docs and anything already in passes 1 and 2.

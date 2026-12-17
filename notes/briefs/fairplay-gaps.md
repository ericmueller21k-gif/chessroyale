# Fair-play trust gaps before launch (Opus, xhigh; full lane)

Read `notes/briefs/tonight-common.md` first. About three hours. Area pages: `docs/areas/fairplay.md`, `docs/areas/engine.md`,
`docs/areas/matchmaking.md`, `docs/areas/squads.md`.

`ROADMAP.md`, "Launch readiness", item 7 lists known trust gaps. **First, audit:** for each bullet below, check on main whether it's
already fixed (code, tests, a later decision file). Then fix the ones still open, in this order, **each on its own branch**
(`claude/fp-<short-name>` from `origin/main`) with its own PR body and review packet; stop at four, or when time runs out:
1. a lone device's word where a reward rides on it (Squads' bots with one human; the main lobby's host under two judges): a server
   sample, or no extra reward;
2. a host whose boards fail `hostBoardOk` (every pick scored the same) is counted: after one or two, another device hosts and fair
   play is told;
3. judges drawn by a device's *measured* speed (its first job timed), not its claim
   (`docs/decisions/2026-11-10-judge-pairing.md`);
4. the matchmaker's reservations per account, not per ticket;
5. Squads' engine server picks its own top moves, and lone answers there get a server spot check.
Leave out the bullets that are Eric's (the test accounts' token path, residents, the engine container's version, chat moderation, legal).
Your report opens with the audit: each bullet, open or done (with the proof), and which you built. ROADMAP.md's item 7 is updated in each
branch for its own bullet. Computing priorities (CLAUDE.md) hold: devices first, the server only where truly needed.

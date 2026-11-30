# Pickmove sweep: specs that play against a boss pick through `pickMove`

Light lane, test only. Twice a test's own move picks let a boss mate it mid-test (recluse, Nov 20; Boingo's pie, #1105). Every spec
that picks its own moves in a game a boss or bot can end now goes through `pickMove` (`e2e/helpers.ts`), the test's own choice as
`prefer`, as #1105 did. No expectation changed; no check loosened, skipped or removed. Player-visible changes: none.

**Changed**
- `alfil.spec.ts` (Slam after a queen's taken): the queen hang goes through `pickMove`; none safe, the engine's move as before.
- `banner-time.spec.ts` (QUEEN DOWN!): hang, then queen out, then e2e4/e7e5, then any quiet move, each tier through `pickMove`.
- `stranger.spec.ts` (Storm's Fire turn): the move off (or onto) the marks through `pickMove`.
- `squads-replay.spec.ts`, `squads-three-boards.spec.ts`: the Relay move (quiet first, else a non-promotion) through `pickMove`; the same order when safe.
- `perf.spec.ts` (@perf, CI leaves it out): the seven boss battles' `move()` helpers (long battle, Grex, Big Boy x2, Sawyer, Chandy, Moo).

**Left, and why**
- dash, boss-side, gardener, king-attack, recluse, bigboy, boss-party, votes, squads-watch/test-tools/mercenary, perf's Grex drag and Ginger: one move, early in the game or on a fixed position; no mate in one is reachable.
- folio, moo, pig, tiger, sawyer, gardener (plants): the picked move is a refused tap (nothing plays) or the engine picks (`engineMove`).
- alfil's queen trade (a capture): `pickMove` ranks captures last, so `prefer` can't keep it first; his queen just went, low risk.
- judges: no boss; Crowd's rounds go on after a mate, and it counts judged reveals.
- For the director: `chooseMove`'s `want` (`boss-battle.ts`) skips the mate guard (its wants today are early knight and pawn moves).

**Checks changed (old → new):** none. Proof: typecheck; each changed test once, `--retries 0`: banner-time QUEEN DOWN!, alfil, stranger
Storm (phone) pass; squads-three-boards 11 passed (1 skipped), squads-replay 4 passed; perf 5 of 7 pass. Chandy's beam budget fails on main
here too (this container's speed); the long battle's boss turn hit p95 50 ms once, then 16.8 ms on a second run (main: 33 ms): noise.

Docs: `docs/decisions/2026-11-30-pickmove-sweep.md`; one line in `.claude/LESSONS.md`.

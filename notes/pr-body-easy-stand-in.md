# A boss meant to be very weak stays weak while Maia isn't there

Eric, Dec 23: the easiest levels have "got to be like stupid easy". They were, once Maia had loaded. Until then, and on a device that can't run it, the boss played Stockfish, and nobody beat floor 1 against it.

**What players see**
- **The easy stand-in:** a boss meant to play at Maia 1000 or under draws loose moves from Stockfish's scores until Maia is there, blunders included. It never gives a queen or rook away for nothing. This covers Very easy, the tower's low floors and the dungeon's minions, and also raids and Crowd bosses at that strength, which is the strength they were set at. An admin's `?brain=stockfish` gets it too.
- **Maia takes over** from the boss's next move once it has loaded, solo and online.
- **Earlier download:** Maia's files are fetched when Boss Battle, the tower's clerk or the dungeon opens. Guests and data-saver connections get them with the battle, as before.
- **Moo & Moon:** on Very easy and floors 1 to 10 the Full Moon plays at Maia 1000. It played the engine's best moves for ten turns.

**Wins** (`reports/easy-stand-in.md`; a simulated player at that rating)
| | Before, no Maia | The stand-in | With Maia |
|---|---|---|---|
| Floor 1, 600 player | 0 of 20 | 16 of 20 | 16 of 20 |
| Floor 1, 800 player | 0 of 20 | 19 of 20 | 17 of 20 |
| Floor 13, 1000 player, three bosses | not measured | 7 of 30 | 9 of 30 |
| Moo on floor 1, 600 player, Full Moon before → now | not measured alone | 2 of 12 → 14 of 20 | 13 of 22 → 22 of 30 |

Very easy on the stand-in, 20 games each: the 600 player beat Big Boy 19 times, Boingo 19 and Ginger 14; the 800 player 17, 20 and 20. **Moo is still short of 8 in 10.** A guess, not tested: his beams, which are unchanged. Every boss alone on floor 1 with Maia is in `reports/easy-bosses.md`: Puddles (14 of 20) is the other one under 8 in 10.

**A slow line** (10 Mbit/s, first visit, emulated phone, from START; iOS Safari not checked): Maia is ready at 30.7 s, or at 22.9 s after 8 s on the boss screen. The battle shows at about 20 s, so the stand-in plays the first move, or none.

**Not done:** above Maia 1000 nothing changes, so floor 14 (1030) without Maia is still much harder than floor 13. The town's bots without Maia still play Stockfish at 1320 or more. Online Santa has his own branch, `claude/santa-server-draw`.

**Lane:** targeted (solo, the lobby, one optional field on `bossRequest`). CI runs every spec, because `settings.ts` changes. Nothing on screen moves or changes size, so there's no key-sizes sheet. **Run here, after merging main:** the full typecheck; 17 unit test files (683 tests), not the whole suite; `e2e/maia.spec.ts` (9 passed, 9 skipped on this machine's Chromium: the phone and computer versions of the takeover both passed).

**Changed checks:** one. chess `several-bosses.test.ts`: two describes that replay recorded games by seed now run with the stand-in off, since its draw plays other games; their checks are the same. **New:** `easy-stand-in.test.ts`, `maia-early.test.ts`, one test in `boss-check.test.ts`, one check in `internal-handbook.test.ts`, two in `e2e/maia.spec.ts` (the model comes late, on a phone and online).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuHmJdwVRQ2Mk8r19W

## A boss never takes a piece his own power held (Eric, Dec 4)

Eric, after a Stranger battle: "you can't just freeze your queen and then take it for free." Brief: `notes/briefs/held-piece-safe.md`.

**What changed**
- **The rule, one for every boss:** a crowd piece that any hold on the board layer kept from moving on the crowd's last turn can't be taken by the bosses' next move. That covers Ginger's Freeze, Super Freeze and Blizzard, Boingo's pie freeze, Moo's stun, Folio's fold, the Stranger's Frostfire and storm ice, and Chandy's rapid fire and beam. If every move he has takes such a piece, he may take one.
- **Where:** `BossState.heldSafe` is set as each crowd move lands (`finishRound`; the funhouse's move on both step paths, `playStep` and `landStep`); `bossAllowed` and `sideBossAllowed` apply it with its own lift. That one filter feeds solo, the Maia brain, Full Moon and best replies, the host's request online (`allowed`), the server's check of each device's answer and `applyBossMove`'s last check.
- **Pawns:** a held pawn may be taken, except when the capture gives check (in the filter) or gains him `BOSS_POWERS.heldPawnSwing` (2.5) pawns or more over his best other move, by his own search's scores (`swingBarred`). It's cheap: it reuses his top-8 search. Online it goes to the host and checker as the boss request's optional `held`; an older app ignores it. **Director's call:** the number (the sim's swings cluster under 2 and over 4 pawns, so 2.5 sits in the gap).
- **Judge and fair play are unchanged.** The judge still scores the crowd as if he could take a held piece, and so does the Stranger's storm fairness check, which now errs on the crowd's side.
- Docs: `docs/areas/bosses.md` (ground rules), the internal handbook, `docs/decisions/2026-12-04-held-piece-safe.md`. The players' Handbook doesn't describe freezes, so it and every screen are unchanged (no key-size sheet needed).

**Sim** (GitHub batch, raid, 320 games per boss per arm, seed 11, no strikes; rows in `reports/boss-sim/raid-held-{before,after}.jsonl`):
| Boss | Games with a held non-pawn taken | Crowd score (wins + half draws) | Avg crowd moves |
|---|---|---|---|
| Stranger | 77 → 0 (queens 32 → 0) | 5.8% → 6.6% (±1.4) | 35.3 → 35.3 |
| Ginger | 199 → 0 (queens 71 → 0) | 0.8% → 2.0% (±0.8) | 37.8 → 39.1 |

Both stay inside the other bosses' range at this setting (about 1% to 32%). Held-pawn captures among his top moves: 2 of 47 over the line were still played in the after run. The sim's own measuring search and his search (120k nodes) disagree there. Every picker path is tested deterministically.

**Review fixes** (the fresh review, `notes/review-held-piece-safe.md`; commits 30efa20f, 7aa593fa, 72788006)
- **Finding 1 (bug), fixed:** when the two devices' answers differ, `bossServerScored` now weighs the held pawns' swing on the engine server's two scores (`swingBarred` with `runner.bossHeldPawns()`, his own move only, no extra engine call). If the better answer is a held-pawn capture barred against the other, the other plays and nobody is struck. Before, the barred capture played and the device that followed the rule could be struck (an older app, a tab left open across the deploy, ignores `held`).
- **Finding 2, fixed:** Big Boy's bounce never throws a held piece. `bounceCandidates` takes the held squares (`heldNow`, the rule's squares now, which `bossAllowed` and `heldPawns` share), and those pieces stay put. With none held, the list is as before.
- **Finding 4, fixed:** `nextBossForm` strips `heldSafe` with the other per-form fields.
- **Findings 7 and 8, fixed** (tests, below).
- **Known, left as nits:** 3 (Folio's Revision keeps the crossed-out turn's held set: it errs on the crowd's side, and a gap needs a piece held only on the turn before); 5 (the screens give no reason when the lift lets him take a held piece); 6 (the Hidden Boss's phase-1 server move applies the hard rule but not the swing, which matters only if phase 1 ever has holds).
- **Fair play:** finding 1 changes who gets a strike. When the two answers differ and the better is a barred held-pawn capture, neither device is struck, even for a throw-sized gap. The director may want this PR in the full lane (`full-e2e`).

**Lane:** boss (xhigh), plus the boss kit; it wants one quick fresh review. **The e2e run is the whole suite:** runner, protocol and lobby are shared foundations.

**Checks (no guard in `docs/rules/eric.md` touched)**
- New: `packages/chess/test/held-safe.test.ts` (18): a held queen attacked isn't taken, once for each hold above in a seeded battle, with `applyBossMove` refusing it too; the pawn rule (check, the taken square, en passant); the only-move lift; the swing for every kind of his move.
  - Changed in review (finding 7), "a held pawn may be taken, unless the capture gives check". Old: `takesHeld(ep, "d4e3", ["e4"])` false, which held whether or not `takenSquare` found e4. New: `takenSquare` read directly (d1, none, and e4 for en passant), and a held pawn taken en passant with check is off (`4k3/8/8/8/3pP3/8/5K2/8 b - e3`) while the landing square e3 isn't held.
- New: the boss kit's invariant 10 (`boss-kit-lib.ts`). In every kit battle, the pieces the kit counts as held equal `heldSafe`, and his move takes none unless every allowed move does. It caught the funhouse's move skipping the record on `playStep` (two-boss floors), now fixed.
- New: `packages/server/test/boss-check.test.ts`, "the held pieces' rule…": a device's answer taking a held piece is junk (a strike), and the other device's move plays.
- New in review (findings 1 and 8): `boss-check.test.ts`, "the held pieces' rule's swing…". The reviewer's board (raid, Ginger, `2k5/8/8/2q1r3/3P4/8/8/7K b`, d4 held, turned around when the crowd plays black): both devices' boss requests carry `held: ["d4"]`; p1 answers `c5a7`, p2 `c5d4`, the engine server scores them 0.1 and 0.95; `c5a7` plays, the pawn stays, nobody is struck. It failed before the fix ("p2's plays", p1 struck "85 points worse").
- New in review (finding 2): `packages/chess/test/bigboy.test.ts`, "never throws a piece held on the crowd's last turn". Pieces the bounce would throw, held: none moves (pure, over the test positions and 12 seeds), the list is unchanged with none held, and in his battle the candidates and the bounce that lands leave a held piece put. It failed on the old wiring (a held rook thrown).
- Changed: `stranger.test.ts`, "his piece on the tile as it burns is spared". Old: his knight took the frozen queen freely (`4k3/8/8/8/8/4n3/6PP/3Q3K b`). New: taking it is his only legal move (`8/8/6pp/7k/5P1p/8/1n5P/3Q3K b`, the lift).

Local runs after the review fixes (72788006): typecheck passes; `held-safe.test.ts` + `bigboy.test.ts` 55/55; `boss-check.test.ts` 11/11; the boss kit 56/56; the bounce's server and app tests 8/8.

Before the review: typecheck passes. The whole unit suite (8,460) passed at 863e998f except 4 two-boss kit cases (invariant 10), which the fix in b4110f52 closes. Since that fix: chess + app 5,308/5,308, and server parity, boss check and Stranger tests 84/84. With the rule switched off, 12 of the new checks fail.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtT7bSFHjMEC97E7Vh

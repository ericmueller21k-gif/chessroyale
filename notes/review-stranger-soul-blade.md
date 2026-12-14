# Review: the Stranger's Soul Blade (PR #1408, `claude/stranger-soul-blade` at b6b6fb7d)

One read-only pass (boss lane, effort high), Dec 14. Diffed against origin/main. I did not run unit tests locally because this
container has no node_modules. CI on b6b6fb7d: `chess (1)` and `chess (2)` are green; `unit` and the 15 e2e shards were still
running when I looked.

## Blockers

None.

## Should fix

1. **The RAGE warning names the wrong ultimate.** `packages/app/src/components/Stranger.tsx:1855`: `STRANGER_UI.ultimate.in` maps only
   `ult === "gravity"`. In a Soul Blade battle, `WARN` (`BossPowers.tsx:146`) therefore falls back to the storm, and the banner reads
   "RAGE! Next turn: the Storm of Two Worlds". The name is wrong, and so is the timing: Soul Blade comes after your move, as Gravity Well does.
   Fix: `in: (boss) => { const u = boss.powers?.stranger?.ult; return u === "gravity" ? { name: "Gravity Well", when: "After your move" } : u === "soulblade" ? { name: "Soul Blade", when: "After your move" } : null; }`.
   One focused check in the existing e2e (`e2e/stranger.spec.ts`, Soul Blade test): `expect(seen.banners.some((b) => /After your move: Soul Blade/.test(b))).toBe(true)`.
   This is the only place that reads `ultimate.in`/`.name`, so nothing else names it.

## Nits

2. **A line breaks docs/rules/writing.md.** `packages/app/src/characters/stranger-lines.ts:41`: "That was a fair trade, for me." ends in a
   tag-on fragment. Suggest "That trade favors me." The set still has 4 lines, so `boss-lines-count.test.ts` holds.
3. **`deadDraw` took `positionOver`'s doc comment.** `packages/chess/src/rules.ts:645`: the new function sits between
   `positionOver`'s JSDoc ("The game is over in this position…") and `positionOver`. Now `deadDraw` has two doc blocks and
   `positionOver` has none. Move `deadDraw` and its doc above that comment.
4. **A space was lost by accident.** `packages/core/src/settings.ts:1599`: the line now reads `bossFloorUltimates:{`. It was otherwise unchanged, so revert it.
5. **A comment is out of place.** `Stranger.tsx:1873-1875`: the `soulblade` entry went in between the Cyclone's comment ("His Cyclone, at the
   start of his turn…") and the `cyclone` entry. Move the Cyclone comment down to its own entry.
6. **`soulLine` can show different lines on different screens.** `Stranger.tsx` (`soulLine`) bumps to the next line when the pick equals
   this device's last one. That state is per device, so a device that saw an earlier Soul Blade can show a different line from
   another screen, and the doc says "the same on every screen". With one Soul Blade per battle a repeat across battles is rare.
   Either keep the bump and fix the comment, or drop the bump.
7. **The dock speaks early (observation).** "Rook traded." shows from the moment's start, so the tear sheet shows it before the
   rook falls. Gravity Well's "Pieces pulled in." does the same. No change needed unless the director wants the dock to wait.
8. **The small window's speech bubble covers part of the board (observation, the brief's item 4).** At 900x700 his bubble sits over
   ranks 6 and 7 during the scene. In the combo cell it still shows "A small price for a sharper blade." while the other computer
   sizes show none. The board is still during the scene, so no input is lost, and it matches how the other scenes' bubbles follow his
   figure. Nothing is over the boss bar's name in any key size. The dock line is whole at 360x640.

## Checked and fine

- **Rules.** `bladeCandidates` returns nothing while his king is in check or while you have no rook. A bishop always comes before a
  knight (a knight only when no bishop pair fits). It skips held pieces and the Cyclone's three. `bladeFen` refuses every case the
  brief lists: either king attacked (his own exposed, or yours open to his capture), no move for him, a dead draw (chess.js insufficient
  material), a promotion move he didn't have before, and any position Stockfish refuses. Castling rights go with a corner rook, and en
  passant is kept. It comes once a battle (`bladeMax`; `ultAt` set; `ultimateRunning`). It waits during Frostfire's strike, and the
  warning waits until both pieces exist. In a Soul Blade battle the storm never comes (`ownUlt` in `stormWanted` and `ultEffect`), and
  `stormHolds` mirrors Gravity Well.
- **Call (1), the server's fallback.** `list[0]` always passed `bladeFen`, so it is always legal. It is also sensible: his least mobile
  minor for your farthest-reaching rook, and the list is the same on the server, the host and in solo. The host can still steer to any
  pair on the list, the same trust as Gravity Well. Even the pair worst for him is still a minor for a rook.
- **The engine pick.** `bladeFrom` scores each position from his side (`expected` is the mover's, and he is to move). A mate for him
  ranks first and a mate against him last.
- **Call (2), `hisLoss`.** Its only users are `strangerTurnMs` and `kits.ts strangerAnim`, both the Stranger's. These are the other
  changes to his board at the crowd's ply:
  - Frostfire and storm burns take only crowd pieces.
  - Gravity Well moves pieces without changing material.
  - When the Cyclone's real piece is taken, the fakes vanish. `hisLoss` now counts only the real piece, which is still 3 or more, so
    the outcome is the same.

  No other power changes. One side note: `boss-beats.ts:237` still reads his absorbed minor as a loss (a "hurt" beat). The Stranger
  has no `hurt` animation and his kit gives hurt lines no chance, so nothing shows or is said.
- **Call (3), `lineLater`.** Only `soulblade` sets it. For every other boss `later` stays empty, so the effect key (`due|`) changes exactly
  when it did before. Its line is keyed `:later`, so the voice says it once. The two lines are 6.3 s apart, so they can't overlap or cut
  each other off. A power tip in place of the first line leaves the later line alone.
- **The halves.** They are the board's own piece element (`pg-piece` plus color and kind) clipped along the tear, so they follow every
  piece set and both themes.
- **Fair play and the judge.** A base goes on the board at the crowd's ply, as Gravity Well's does. It is not a `powerTurn`, and your
  next move is judged on the board after it. The Last Stand resolves inside the crowd's round, before his turn's steps, and is off on
  tower floors anyway.
- **The ult-quiet rule (#1396).** The step has `ultimate: true`, and `HIS_TURN_STEPS` includes `soulblade`.
- **The e2e.** No spec lists `POWER_TEST_SWITCHES`. `packages/core/src/boss.ts` is a shared foundation, so the PR runs the whole suite.
  `KIT_EXTRA_TESTS` has `soulblade`.

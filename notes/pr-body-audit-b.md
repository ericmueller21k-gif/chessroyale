## Audit B: Battle Tower floors with 2-3 bosses

**Lane: boss** (targeted, plus the boss kit; the director's one quick review after). Branch `claude/audit-b-tower-bosses`, from main at
`653857b9`. Every e2e spec runs on the PR, because `packages/chess/src/runner.ts` is a shared foundation.

These are items 22, 23, 24 and part of 25 from the pass-3 audit (`notes/audit-pass3-triage.md`, section B). All four were still real on
main. There's one commit per item, and each has a unit test that fails before the fix and passes after. The calls are in
`docs/decisions/2026-12-06-audit-b.md`.

1. **22, Chub & Chirp's Carrot Patch on a tower floor** (`hopper.ts`, `carrots.ts`). They had no `followMove`. When another boss moved
   onto a carrot, nobody pulled it, and the crowd's next move took it. The crowd also got 2 or 3 race moves for each of theirs. Now another
   boss's move counts as one of the side's race moves, and the carrot it lands on is theirs (`followMove` runs
   `carrotBattle.afterHisMove`). A pull also takes only the puller's own pieces (`standingOn` with a side). So if another boss's power
   puts a piece of the bosses' side on a carrot, the crowd never gets it.
2. **23, Dash's Scramble Rush on a tower floor** (`runner.ts`, `dash.ts`, `base.ts`). The Rush comes at whatever boss's turn change it
   was warned for, but the runner only checked the crowd-turn steps of the boss in focus. So when another boss was next up, the Rush was
   warned, never started, and was used up. Now Dash holds the focus while the Rush, or his extra move after it, is due. This works the way
   Hollow holds it for his second move: `BossStep.holdsFocus`, now checked on every boss, with the boss who just moved checked first. The
   runner also refocuses after a crowd turn's setup and after a step that held the focus ends. I chose this over the triage's suggestion
   (scan every boss's steps) because the screens (solo, net, `DashRush`) read the Rush from the boss in focus.
3. **24, Big Boy's Big Bounce** (`bigboy.ts`). `bounceDue` now reads `warnAt <= crowdMoves`, as every other boss does (it was `===`). Before,
   a bounce whose turn another boss took (Folio's Revision) never came, and his meter never warned again.
4. **25 (part), Hollow's extra move** (`hollow.ts`, `dash.ts`). An empty answer (an engine that failed, or a host that sent "") skipped
   the move, though the screen had said "He moves twice!". Now it works like Dash's (Eric, Nov 8): it always comes while he has a quiet
   move. The engine picks within the cap, and when nothing fits it picks the quiet move closest to no gain. That is Dash's picker, moved to
   `hollow.ts` as `sureExtraMoveFrom` (`dashExtraMoveFrom` is now an alias). An empty answer, or one that isn't a candidate, gets a seeded
   stand-in. He skips only when he has no quiet move at all. The rest of item 25 stays for later, as triaged.

### What players see
- On a tower floor with Chub & Chirp, the other bosses' moves pull carrots for the bosses, and the race moves left count down on every
  boss move.
- On a tower floor with Dash, his warned Scramble Rush always comes, and his figure is the one in focus while it plays.
- On a tower floor with Big Boy, a warned Big Bounce comes a turn late instead of never.
- Against Hollow, a failed Lights out is always followed by his second move when he has a quiet one. Before, it could be skipped after
  "He moves twice!". This also applies outside the tower.

### Checks changed (old → new)
- `packages/chess/test/hollow.test.ts`, "skips it when nothing fits (or for anything but a candidate)…": asserted `"skipped"` for a null
  answer and for a capture → now asserts a seeded quiet candidate, played, the same for both.
- `packages/server/test/boss-powers-lobby.test.ts`, "Lights out held…; and his extra move, asked of a host that can't, is skipped": a
  host answering "" left 4 plies and `"skipped"` → now 5 plies and `"played"`.
- `e2e/hollow.spec.ts` is untouched (a guard file). Its online Lights out check already follows the host's answer, which now is "" only
  when Hollow has no quiet move. One comment there ("with no quiet move within the cap he skips it") is now out of date. Fixing it
  needs Eric's OK, so it's left for the director.
- Added: `several-bosses.test.ts`, Chub & Chirp's Carrot Patch (2 tests) and Dash's Rush at another boss's turn change (1);
  `bigboy.test.ts`, a bounce a turn late (1). No guard test in `docs/rules/eric.md` changed.

### Run
- `npm run typecheck`: clean.
- `vitest` over `packages/chess`, `packages/server` (with the boss kit) and the touched app tests: 230 files, 4517 passed.
- e2e, locally under the lock (both projects): `hollow.spec.ts` Lights out (solo, and online on the desktop project),
  `dash.spec.ts` Scramble Rush, `hopper.spec.ts` Carrot Patch and fifth carrot, `bigboy.spec.ts` Big Bounce: 11 passed, 1 skipped (by
  design). `battle-tower.spec.ts` and `boss-side.spec.ts`: 116 passed, 8 skipped.
- Local note: this container's Playwright wanted headless shell build 1194, and only 1243 is installed. A scratch
  `PLAYWRIGHT_BROWSERS_PATH` that points 1194 at 1243 runs it. Nothing in the repo changed for this.

### Not done
- With Hollow and Dash on one floor, if Hollow's second move and Dash's Rush fall on the same crowd turn, Hollow's move comes first, and
  the Rush is judged on the board after it. That's rare. Today Hollow and Dash are not kept apart on a floor.
- Hollow's verdict still says "He moves twice!" when he has no quiet move at all. Dash's verdict marks that case `"skipped"` itself.

## Quiet around an ultimate: no boss power the turn before, during, or the turn after

Eric, Dec 13: "The turn before they ult, they should not be using anything, and the turn when it ends, they shouldn't use anything...
With the multi-boss floors... it should check: is there an ult on the board? If yes, wait... something we could revert for the
multi-bosses if needed."

### What changed
- **One rule for every boss** in the dispatcher (`quietOf` in `bosses/base.ts`; `ultQuiet`, `sideQuiet` in `boss-powers.ts`), the
  same solo and online, and **one switch**: `BOSS_POWERS.ultQuiet = { on: true, before: 1, after: 1, floorWide: true }`.
- **The window, in crowd turns:** the turn the ultimate is due (its warning out), every turn it comes and its effect runs, and `after`
  turns after it ends. While it holds:
  - the passive doesn't run (prepareTurn); its own timing waits, so it comes at the first turn after;
  - a step that isn't the ultimate's isn't due (the runner's `dueStep`; new `BossStep.ultimate` flag);
  - what his turn sets off waits (`Battle.calm`): Wrangler's drag, Moo's plain beams, Babur's pump and ready balloon, Timber's drop,
    Don Dough's drop, rises and opening comment, Dash's slap, clock fit and pop-off, Chandy's first locks, the Stranger's finisher,
    Sawyer's split and Saw Swap, Folio's Revision, Chub & Chirp's Long legs, Ginger's Super Freeze.
- **At his turn it looks one turn ahead** (`quietAhead`): if his meter will be full as the next turn begins, what his move sets off
  waits, so nothing of his shows beside the warning.
- **Powers under way** hold their count or end on their own. Grex's sparkler holds its stage, Folio's Draft gives a turn more for each
  quiet one, Don Dough's oven timers stop, and Big Boy's tower stands. A freeze, a pie, a cut, the dark and a stun just wear off.
- **"During" means the effect, not the spent meter.** A new optional `ultEffect` hook covers bosses whose `ultimateRunning` holds the
  meter spent for good. The Carrot Patch's race and the Full Moon count as the effect.
- **Floors of several:** with `floorWide`, while any boss's window holds, every boss waits. `prepareSide` works out the floor's window on
  a copy once every ultimate step has run. `floorWide: false` reverts to each boss's own window.
- **Wrangler's Showdown** has no warning, so it waits a turn after a turn his drag showed on.
- **Bookkeeping moved out of passives** so a skipped passive changes nothing else: Ginger's Super Freeze hold, Hollow's dark clearing
  and bulbs, and Wrangler's drag moment. This also closes the same gap under the tower's Hush.
- Decision: `docs/decisions/2026-12-13-ult-quiet.md`. Area pages: `docs/areas/bosses.md` (the meter's paragraph),
  `docs/areas/battle-tower.md`. The players' Handbook (Powers) and the internal handbook each gain a few lines.

### What players see
- No passive, step or move-power banner on the warning's turn, during an ultimate, or the turn after it. Each comes at the first turn
  after instead.
- Ginger's Super Freeze bar stays grey ("waits") through the quiet around his Blizzard, as it already did on the Blizzard's turns.
- A new line in the Handbook under Powers: "A boss uses none of its other powers on the turn it warns you its ultimate is coming, while
  the ultimate lasts or on the turn after it ends. When several bosses share a Battle Tower floor, the others wait at those times too."

### Sheet
The Handbook's new line at every key size: `notes/assets/ult-quiet/key-sizes-handbook.png` on `claude/director-notes`. The rest of
the change is rules: nothing on screen moves, and fewer banners come.

### Lane
Boss lane (boss rules for every boss). `runner.ts` and `settings.ts` are shared foundations, so CI's e2e runs every spec.

### Tests
New:
- `boss-powers.test.ts`, "the quiet around an ultimate" (7 tests): the turn before (and with the switch off), during and after (Boingo),
  tuning `before`/`after`, `ultEffect` for a spent meter, a step waiting while the ultimate's own step still comes, the look-ahead, and a
  floor of several with `floorWide` on and off.
- `boss-powers-lobby.test.ts` (server): online, the warning's turn comes alone and is the same for everyone.

Changed checks (old → new):
- `boss-powers.test.ts` "the test switch brings an ultimate early": `nextPassive` 3 → 2 (the warning's turn is quiet, so the passive
  doesn't try).
- `ginger.test.ts` "the freeze waits until the blizzard is over": no freeze on turns 2–4, freeze counted on turn 5 → no freeze on turns
  2–5, freeze counted on turn 6 (turn 5 is the turn after).
- `sawyer.test.ts` board saw test switch: the cut due on turn 3 comes on turn 4 → it waits through the board saw (turns 3–7) and turn
  8, and comes on turn 9.
- `moo.test.ts` Full Moon: "his 6th move still brings the Moonbeam" → his 6th (inside the Full Moon) brings none; his 15th, the first
  due after it, does.
- `tiger.test.ts` hoops and a ready balloon: the cast, then the balloon's end that same turn outside the hoops → the cast only, no
  balloon placed or ended; its end comes after the hoops are gone.
- `carrots.test.ts` "his Leapfrog hop landing on one pulls it for him": new check that with the quiet on no hop comes during the race;
  the old check now runs with the quiet off.
- `chandy.test.ts` "a new unlock fires on his turn after its upgrade window": runs with the quiet off; new check that with it on, the
  fifth upgrade's unlock waits through his Dodge's warning turn (still due).
- These run with the quiet off because they pull the trigger every turn or expect a passive beside a test-switched ultimate:
  `maia-bosses.test.ts` "Maia plays its normal moves within every power's limits"; `several-bosses.test.ts` "each listed boss behind
  another listed one … never adds a piece"; and, in the server's `boss-powers-lobby.test.ts`, Ginger's freeze and blizzard, Boingo's
  pies and funhouse, Sawyer's cut and board saw, Alfil's landing guard, and Alfil's trigger during the cast.
- Test helpers that swap in a position of our own now count his material from that position. Otherwise the swap reads as a loss that
  fills his meter. No check changed: `tiger.test.ts` onPosition, `stranger.test.ts` onPosition, `hopper.test.ts` from(), and the
  server's Leapfrog `hopper()`.
- No guard test of Eric's standing rules was edited.

Locally: typecheck (all packages), unit tests (chess and core: 2,579 passed; app, server, sim and anticheat: all passed after the
changes above), and `e2e/boss-smoke.spec.ts` (21 passed; its 19 skips are its own).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrmDUCkWAX4kYjqmVk

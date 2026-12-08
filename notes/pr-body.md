# Alfil: two Mammoth Slams and two Tusks casts a battle

**Lane: boss** (boss content: his rules' caps, no new protocol beyond one optional powers field).

Eric, Dec 8: "He used his ult 4 times in the match. It should be capped at 2. It was way too much. And then his pawn fuse ... is 2
attempts max as well ... He tried 3 times, I think ... After he ults twice, it shows the ult meter gets grayed out."

## What changed
- **Mammoth Slam: at most 2 a battle**, in every mode: `maxUltimates.alfil: 2` in settings, wired the same way as Timber's Gnaw
  (`ultimateMax`, `spentMeterShown`, and his `ultimateRunning` holds after his second). After the second Slam's pieces land, his meter stays on
  the bar, empty and greyed ("Rage: no more ultimates this battle"), nothing charges (danger charge and strikes included), and the admins'
  trigger is gone. A Battle Tower floor of three still caps him at 1 (`ultMax`, the lower wins).
- **Tusks: at most 2 casts a battle**, whether or not they fuse: new `tusksCastsMax: 2` beside `tusksMax` (elephants landed, still 1).
  Counted in his powers (`tusksCasts`), so a restored battle keeps it. Gate in `alfilBattle.step`.
- Settings carry Eric's words and the date. The area page (`docs/areas/bosses.md`), the internal handbook (generator + regenerated
  `docs/internal/handbook.md`) and a decision note (`docs/decisions/2026-12-08-alfil-caps.md`) say the new caps.

## Player-visible
- Alfil Slams twice at most; after his second the meter shows empty and greyed for the rest of the battle.
- Alfil marks pawns twice at most a battle.

## Tests
- `packages/chess/test/alfil.test.ts`: new "a battle long enough for three gets two" (the admins' trigger pressed every turn over a
  70-turn battle: exactly 2 Slams, then the trigger refuses and the meter is 0 and paused; checked to fail with the cap at 3); new
  "a third cast never comes" (`tusksCasts` counted on a cast that doesn't fuse; at the cap, no cast); the schedule test also checks casts
  ≤ `tusksCastsMax` and the count matches.
- Ran: alfil, alfil-landing, boss-kit, app alfil unit tests (138 passed); typecheck; `e2e/boss-smoke.spec.ts` for alfil (see below).
- Changed or removed checks: none (only additions).

## Stills
- `notes/assets/alfil-caps/phone-meter-greyed.png`, `notes/assets/alfil-caps/desktop-meter-greyed.png` (on branch `claude/alfil-caps`):
  his meter after his second Slam.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsVj5yyPixcipFQUgo

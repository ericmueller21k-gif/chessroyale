# Brief: every champion's own effects on the board (Eric, Dec 21)

Eric: "they can have their own animations now and their own sounds and everything ... the lightning strike, for example, I think was reused, but say like the magician
might have its own special thing." The rule that stays: "the timings and stuff and the sizes all fit within a certain space ... and same with the lines of text."

**Today** `KingCommand` (components/GodKing.tsx) draws the God King's bolt (Play move) and three bolts and slashes (Strike) for every champion.

## The slot (one helper: branch `claude/champion-fx` from `claude/gallant-hamilton-laoi45`; targeted lane). Push the slot first, alone, and send its sha within the hour.
- A champion's row in `CHAMPIONS` may have `fx`, from his own file `characters/<id>-fx.tsx`, drawn inside the same `kc-fx` layer:
  `move({ t, from, at, u, colors })` for Play move (`t`: ms since `KING_COMMAND.boltAt`; `from`: his tip; `at`: the target square's middle; `u`: board px / 800), and
  `strike({ t, i, from, at, u, colors })` for each of the three hits (`t` since `slashAt[i]`). Without it, the God King's, pixel for pixel as now.
- **Fixed for all:** `KING_COMMAND`'s times (gone when the God King's is), the numbers, the banner, the reach (a hit stays within a square of its target; the flight runs
  only from him to it), and it never hides the piece moved once it lands.
- `colors`: his chroma's, primary or secondary. The shop's God King effects (Holy Light and the rest) stay the God King's own.
- An optional `cant` animation, played in the time of today's shake (`BossDock`). Without it, today's shake.
- One that throws gives way to the God King's for the page (`withChampion`), as his figure does: a battle never breaks. Reduced motion: the hit without the flight.
- The contract test holds every `fx` to the times and the reach. `@perf` on the slow phone with each one: no frame worse than the God King's bolt.
- Then the **Ninja's** own: throwing stars that spin to the square and stick, then three real cuts. And his `cant`.

## Each champion's helper, once the slot is on the base
His own `move`, `strike` and `cant`, in his character, with his own sounds on the same cues. Ideas, yours to better:
- Baboon: hurls a banana that splats, then pounds the square three times. Goose: a honk that rolls out in rings, then three pecks and flying feathers.
- Bunny: painted eggs that burst in color on the square. Reina: queen lines of light down the file, the rank, the diagonal, crossing on the king.
- Storm Wizard: his own storm (below). God Queen: after Eric picks her look.
A clip of each on a real board, phone and laptop, to his stills branch, for Eric.

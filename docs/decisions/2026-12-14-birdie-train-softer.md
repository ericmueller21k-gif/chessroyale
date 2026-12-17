# Birdie's train: less often, sometimes an empty line, never a piece that can't leave the line (Dec 14, 2026)

Eric, Dec 13: "I think Birdie does his normal move too much, and it's like actually it's like a bit too strong. I think what it should
do is also target rows where you don't even have any pieces sometimes. ... Like one time it targeted my queen, and if I moved my queen,
it put me in check. So I literally had to sacrifice my queen, and it was bad."

## What changed

- **Less often:** `BOSS_POWERS.birdie.trainEvery` 5 → 7 crowd turns from one warning to the next (the first still at the end of his
  reply to your first move). Armored Birdie keeps `armoredTrainEvery` 3 (Eric, Nov 23: "every 3 to 4 turns" once armored); the sim below
  gave no reason to move it.
- **Sometimes an empty line:** at `emptyLineChance` (1/3, the seed's roll for the turn: `emptyRoll`) the warning goes on a rank or file
  with none of your pieces (`emptyLines`; his own may stand there and step aside, as ever), the seed's pick among them. None is empty: a
  line with your piece, as before. It's warned and rides the same way (the same crossing, the same hold for the ride), and hits
  nothing: no sign, the dock says one of his `BIRDIE_CLEAR_LINES` ("Track's clear!", "All clear! Coo!", "Just passing!", the seed's
  `pick`, the same through your turn and as it's warned), and his ride's "Nothing hit!". The warning, its events and the ride carry
  `empty` (`square` and `piece` ""), so nothing reads a square from it.
- **A real escape only:** a piece is a target only if it has an allowed move that takes it off the line (`trainLines`). A move along the
  line still saves it (the target is the square, Nov 24), but the whole line is lit, so a piece whose only moves stay on it read as
  trapped.

## The calls

- **Eric's queen.** A pinned piece can't have been it: `smashLegalNow` already refuses the last shield of your king (a pinned piece's
  smash would leave your king attacked), and for the same reason no piece but your king can be warned while you're in check. A pinned
  piece's moves along its pin all leave the train's line too (the pin's line holds your king, so it can't be the train's line, which
  holds one piece of yours). What the rules did allow, and the unit test reproduces, is a queen hemmed in so its only moves run up its
  own lit file. That's now never a target. A piece whose escapes all hang it is still a target (the brief's call: an engine look per
  candidate costs too much for a passive; the judge already scores saving it), and with the train every 7th turn and a third of those
  empty, a real threat now comes about every 10 turns instead of every 5.
- **A pawn on its own file** can only push along it, so it's no longer warned on its file (only on its rank, or when it can capture off
  the file). That's the same rule, and it cuts his pawn warnings, his most common target.
- **An empty line hits nothing, even a piece of yours moved onto it.** The train has only ever hit the warned piece (Nov 24: "another
  piece of yours on the warned square is never smashed"), so an empty line has none to hit. Nothing of yours can be hit, so it isn't a
  power turn (fair play counts it, the God King's Last Stand can come) and the judge is unchanged (`trainSquare` null).
- **His cadence counts an empty ride as a ride** (`next` moves on `trainEvery`): Eric's "about 1 in 3 rides" is of the rides he has.
- **The test switches:** `?power=train` always warns your piece (its point is the train's hit, and the e2e checks it); a new
  `?power=emptyline` (POWER_TEST_SWITCHES) warns an empty line every turn from your second, for admins and the e2e.
- **His power tip** ("See the yellow sign? Move that piece.") comes only on a warning on your piece (`trigger.empty: false`).

## Checks

- Unit (`chess/test/birdie.test.ts`): the hemmed queen, the pinned queen and a piece while you're in check never targeted; the allowed
  moves decide it; empty lines and the roll; an empty ride in a battle (warned, not a power turn, the judge unchanged, a piece moved onto
  it never hit, no base, the same hold); an empty ride counts for the cadence; the new numbers. App (`app/test/birdie.test.ts`): the board
  during an empty ride, the dock's words, no tip.
- E2E (`e2e/birdie.spec.ts`): a new "Birdie's empty line" test; the fall test reads an empty line's words after his fall and has more
  time for the 7-turn cadence.

## Sim

One run, run A's command and seeds (reports/birdie-sim.md, "Run D"): 32 battles. The crowd's score stays at its floor (0.02: these bots
lose to him either way), but his train takes far less. It smashes 0.44 pieces per 10 crowd moves (1.39 in run A), wins by the train 10
times (15), and battles run 28.5 crowd moves (19.5). His fall comes in 16 battles (4), and after it Armored Birdie's every-3rd-turn train
smashes about as much as before his fall (0.50 per 10 crowd moves, 0.42 before), so `armoredTrainEvery` stays 3. Queens are warned more
often per move than in run A (13 per 1,000 crowd moves, was 9; 5 smashed in 32 battles, was 2): with file-bound pawns out, his pick
lands on bigger pieces more. Each had a legal move off the line. If Eric still meets a queen with no good escape, the follow-up is a safe
square for the escape, which this change leaves out on purpose.

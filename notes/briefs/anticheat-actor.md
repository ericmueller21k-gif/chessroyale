# The actor: a cheater who plays a strong person (Eric, Jan 1 2027, ~00:15Z)

**Eric, shortened:** "This is the biggest concern … an engine sitting there and you're like, how would an international master play this game?
A strong memorized opening, a slight blunder here, a couple more strong moves, another slight blunder … Even if we measured the time on the
moves, I could stagger their time … you can't compare it to other people at that rank … We might need to actually spend some resources to
think about this … we need some defense against this to be able to answer that in our anti-cheat FAQ. Keep it out of the tutorial."

Rules: `rules-common.md`; `notes/anticheat/README.md` (what's been tried; don't repeat the dead ones). Our own simulated players and public
game records only. Detection and defense: nothing that helps somebody cheat, no tool, no step-by-step. Nothing live: log-only first, honest
players flagged no more often than today. At most 4 processes on your machine; GitHub runners only when the director says so. Every number
with how many players and games stand behind it; choose on one half, read on the other. Your page in `notes/anticheat/`, by message if you
can't push it.

**The start line, to be honest about:** moves copied exactly from a strong person's habits carry no evidence, whoever checks them. So either the
copy is wrong somewhere (A), or something other than moves must speak (B).

## Helper A: where the act goes wrong (page `actor.md`)
Simulate the actor at true strengths 1200, 1600 and 2000, acting 2200 and 2400: prepared opening, engine moves, staged small mistakes, staged
times. Versions: mistakes picked from the engine's list by size; spread at random; placed in hard positions; picked by a human-like engine;
and the four from Eric's 2200 question (any move within a set loss; the 4th to 10th choice; a real 2200's loss; a human-like engine at 2200).
Honest rows: real strong players, prepared ones, fast improvers, uneven ones. Read after 10, 25, 50 and 100 games.
1. **Mistakes no person makes.** A staged mistake has the right size but no reason. How likely is each mistake under the human-like engine at
   their level? A person's mistakes are its likely ones.
2. **The pattern of mistakes:** where they fall (hard or easy moments), what comes right after one, whether they come when the game is safe.
3. **Times against difficulty.** One game says little (shuffled times passed a 1-in-100 bar in 46 of 337 games), but that may add up over 30 to 50
   games. Measure it added up; a staged time has to fit every move. Random, copied and "longer when the engine is unsure" times.
4. **All of it together over many games,** and the smallest number of games each version needs. Say which version stays invisible.

## Helper B: what moves can't tell (page `beyond-moves.md`)
1. **The same person elsewhere on HunChess.** We have what other sites don't: 50 v 50, Squads, fast 1 v 1, search puzzles, bosses, all under one
   account. Somebody acting 2400 in slow games is themselves with seconds on the clock. How far do honest people's strengths differ
   between speeds and kinds (public records of the same people; a large gap was 7 in 1,000 for rapid over blitz, so a prompt to look, never
   proof)? What if the gap has to hold over many games in both?
2. **The examiner.** In the pool a player already meets our own programs. Could such an opponent, playing at its normal strength, steer toward
   positions where a person and an engine user answer differently, and learn in 5 games what 30 ordinary ones would say? Simulate it: games
   needed with and without. It must stay a fair, normal game for an honest player.
3. **A look at the top.** The places worth faking are few: top ranks, Cup prizes. Design, without building: what a top place or a prize could ask
   for that an honest player passes in minutes and an actor can't (for example a few very fast games on the spot). What players see, what it costs,
   how somebody with a disability or a bad line passes, how often an honest strong player would fail.
4. **What the act earns.** If everything else misses, how far does such an account get, and what already bounds it?

Together: a short, true answer to "What if somebody cheats carefully?" for a public FAQ. It promises only what was measured, and doesn't say
which signals are read. First findings to the director after about 60 minutes, then as they come.

## Helper C: the decoy move (Eric, Jan 1 2027, ~00:20Z; page `decoy.md`)
**Eric, shortened:** "On occasion a move is shown to you that's not actually the move the other person played, but it's the most obvious blunder
ever, and we see how quickly you respond … If you're locked in you just know right away … if you're cheating, you're still gonna input that
move into the computer … It could be a toggle in 1 v 1; if even one person has it enabled it applies to both … after that move it would
reverse the play and say 'anti-cheat move played, continuing from the real position' … It doesn't have to be that exact thing, but try to
think of something clever like that that could really mess with somebody who has an engine line pulled up, or is inputting the move somewhere."

1. **Measure first, on public games with clocks.** When an opponent really hangs a queen, rook or mate in one, how long do honest people take, by rating,
   speed, time left and how busy the board is, against their own usual time? How many of 1,000 honest people would look slow after 1, 3, 5 and
   10 such moments (lag, a distraction, suspicion of a trap)? Do accounts Lichess has marked take longer? Marks by message only, random numbers.
2. **Four versions, side by side:**
   a. **Eric's:** a decoy in a real game, then the real move. His version has a second reading: after the reversal, whoever copies moves to
      another board has to take theirs back too, so the next real move may be slow as well.
   b. **A practice bot really plays the blunder** in the pool: no fake, nothing to reverse, an ordinary game. Share with helper B's examiner.
   c. **The real thing for free:** blunders and plain recaptures that happen in every game anyway, added up. No change to the game.
   d. **Outside the game:** both players get the same obvious position for a few seconds before the clocks start.
   Any better one you think of.
3. **Who each one misses, plainly:** somebody who takes the queen without asking the engine; a program that reads the page and answers at once;
   a cheater who never turns the toggle on and who meets few people with it on.
4. **If (a) is built:** which moment, how often, what each player sees, clocks (nobody may lose a second by it), premoves, drag in progress, the other
   player waiting, a bad line, move sounds, screen readers, Focus mode, both sides getting the same number. How much does it throw off an honest player's next moves?
   The explaining line must be true. It's a screen players see: a proposal and a mockup for Eric, never built without his yes.
One slow answer is never proof: it only adds to the other evidence. Recommend one version to start with, with its numbers.

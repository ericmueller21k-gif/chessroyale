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

### Helper C, Eric's second word (Jan 1 2027, ~00:26Z)
He likes the REAL blunders best: time how fast reported and watched players punish them, against what's normal. (The moves, scores and times of a 1 v 1 game are stored already, so
say what it would cost to read for everybody, not only them.) The fake move he now finds "too complicated": it goes last. He wants to aim at people who pass moves along by hand; a program that
reads the page is out of this part.

## Helper D: a 1 v 1 with extra cheat checks, turned on by choice (Eric, Jan 1 2027, ~00:26Z; page `opt-in.md`)
**Eric, shortened:** "For the next several moves you have only a few seconds each, and it happens randomly, for both players … say at a certain rank, 2000 or above … it would prove to us:
if they're manually cheating they're just not going to be able to input those moves quick enough … it's really hard to cheat in one-minute games for this exact reason, so we're forcing the
game to be faster for a few turns … we expect players to play a little worse when they move quicker, but not considerably worse … cheaters don't actually know what's going on during the game,
they're gonna be lost. … It's opt-in. When you queue for 1 v 1 you can activate this anti-cheat thing, and it explains the different things that may occur during the game, and that we know you're
gonna make a mistake. … I think we should try to experiment and build something like this. … Have a helper come up with any other ideas that manipulate the game a bit."

1. **The rush of fast moves, designed.** How many moves, how many seconds each, how often, when in the game (a calm position, so it doesn't decide the game by itself), how both players are told and how long before
   (a long warning lets somebody prepare), what happens if the seconds run out, what the big clock does, premoves, a bad line, draw offers, Focus mode, the same number for both sides.
2. **Who it applies to.** Director's pick: both players turned it on, and the line pairs them with each other. Somebody who uses an engine then either stays out, which already makes those games cleaner, or gets checked.
   Look at what it does to waiting when few people are online, and at Eric's other version (one player's switch counts for both).
3. **Other ideas in the same spirit,** at least six, each with what it asks of an honest player and what it shows. One to start from: a quick question that changes nothing on the board, clocks stopped ("tap the piece that's
   under attack"); somebody who only passes moves along isn't following the game.
4. **Show it:** the switch where you look for a 1 v 1, its short explanation, the moment it starts, the fast moves, the end of it, on a phone and the whole computer page; one clip. Plain words
   (docs/rules/writing.md): true, short, friendly, nothing that calls anybody a cheater. Stills to the director first.
5. **Then a try-out Eric can play himself** against a practice bot, admins only, off for everybody else, never touching rank. Say what it needs from the 1 v 1 code before you start it.
Numbers come from helper B: how much an honest player's moves get worse with 2, 3 and 5 seconds, against their own slower moves, by rating, and how many such moments tell a 1400 from a 2200.
One bad rush is never proof.

### Helper D, Eric's stronger version: play back the last moves (Jan 1 2027, ~00:30Z)
**Eric, shortened:** "Someone who's locked into the game … it should move the game back a random number of moves … between 3 and 5 … and make you play both sides in order, what was played, to get to the
live version, and you have a short amount of time to do it. … Honest players are going to know right away: 'yeah, I played bishop e4' … the other guy's going to have to keep clicking, moving back … maybe we release it
saying that it's experimental … maybe you could take my idea and make it a little stronger. … I feel like both people have it on."

Both clocks stop; the board goes back 3 to 5 moves; each player plays the real moves again for both sides, alone, quickly; then the game goes on from where it was. The game itself isn't changed.
- **What must be hidden while it runs:** the move list, last-move marks, captured pieces, the chat's moves, anything that gives the answer. What happens on a wrong move (shown and played for you?), when time runs out, with takebacks by drag, promotions, castling.
- **The stronger version to weigh:** the playback leads straight into one or two fast moves in the live game. Somebody who stepped another board back has to bring it forward again first.
- **Who it misses, plainly:** somebody who cheats but pays attention; somebody copying by hand has made every move once too, so memory alone may not tell them apart: the time may.
- **Honest people who'd fail:** beginners, a distraction, moves played fast or by premove. How much is fair at each rating can't be read from public games: it needs real people's tries. So the try-out should record (on the device, for Eric and testers) right or
  wrong and the time per move.
- Side by side with the fast moves and the quick question: which one is the least bother for an honest player and the hardest for somebody copying moves? Draw the best one or two, this one surely.
- The mode is called experimental on the switch.

## Eric's third version, about 00:31Z: JUMP AROUND (scrambled moves)
His words, shortened: "The other one it does is it plays a move that your opponent played. This might actually be a good strong one too. So it randomly picks a move. It has to be after it's a certain move deep. Let's say it's like 15 to 20 moves at least. So it'll go back to even as far as like the second or third move in the game … it'll play their move, and then … asks you to play your move, and you have to do it like very quickly, and then it goes on to another random. So say it might be like move 3, move 9, move 15, or it could be even 2 in a row … now he's gonna have to move even to other different spots in the game, and then it's gonna be scrambled. And so we don't even have to go in sequential order. We could do like move 8 and then step back to move 2." (He first thought of flipping the board, then dropped it: "they could just flip their screen too".) "maybe it does one of these two": he wants both versions, so either may come up.
Director's notes, all to be tested, none proven:
- Each player answers only their own moves, both at the same time, so nobody waits for the other.
- An honest player needn't remember: it was their own idea, so looking at the position again should often bring the same move. How often, by rating, is the number that decides this one.
- Moves everybody plays (the first few, a recapture, the only good move) tell nothing. Pick spots where there was a real choice; an early one may stay in as a warm-up that isn't counted.
- A second good move isn't wrong: record the move and the time, judge nothing on one answer.
- Somebody with the game in an engine's window can click straight to a move, so the time per spot is what may tell.

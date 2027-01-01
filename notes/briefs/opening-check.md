# The opening check: do strong players know their openings by heart, and do weaker ones not?

**Eric's idea (Jan 1, 01:30Z).** "For games above, let's just call it 2200 and onward, how often do players know the first X opening lines? … during the middle of the game … randomly give them opening positions, and we can say what that opening name is … London system, play both sides from here for the next 3 moves … there may be 1 or 2 correct okay moves, so we just know what those are … this is to catch the players who are just really good cheaters but really bad chess players … I think the data can prove it if we do it … 20 openings … it can be any number … I'm just giving you rough numbers; come up with what makes the most sense."
Where it would sit: the extra checks in 1 v 1 (`../anticheat/opt-in.md`; the other two are "jump around" and "play it back"). The clocks stop, a known opening position appears with its name, you play the next moves for both sides, and the game goes on. Nobody loses anything by failing; it adds evidence.

Read `rules-common.md`, `anticheat-surge.md`, `../anticheat/opt-in.md`. Real games: database.lichess.org (rated standard, with clocks); take a slice, not a month. Our own set of known positions: `packages/chess/data/theory-masters.txt.gz`, `packages/chess/src/theory-data.ts`, `packages/chess/data/openings.json`. Real names never in a file or a log. Work on your own cores; GitHub's machines are full. Results as they come: a first answer by 02:15Z, all you have at 02:40Z, paused at 02:57Z.

**The shared position set (O1 makes it in the first 15 minutes and sends it to O2 and O3):** about 40 popular openings, one position each at a depth where the game is still well known, with its common name and, for each of the next 4 to 6 half-moves, the moves that count as known (played in at least about 10% of strong games, from a period apart from the one you test on). Leave out positions where the right move is plain to anybody (a recapture, a hanging piece, only one sensible move).

## O1: the honest side
On people rated 2200 and up, and apart 2000 to 2199, rapid and blitz:
1. In those positions, how often is the move played one of the known 1, 2 or 3? By depth, by opening, and for 2, 3 and 4 half-moves in a row.
2. **The question that decides it: openings a person does NOT usually play.** The check can't ask only for somebody's favorites. Split each person's games into openings they play often, now and then, and nearly never, and give the rate for each. (People who reach a position chose to go there; say how much that flatters the number.)
3. Their thinking time on those moves, from the clocks: how many seconds does a person who knows it need?
4. How many of the 40 does a 2200 know? So how should the check choose: any popular opening, or openings seen in the player's own past games? Say what each does to honest people.
5. The share of honest people who'd fail 3 positions of 3 moves, by the pass mark you suggest. Choose on one half of the people, count once on the other.

## O2: the cheater's side
1. The same positions and questions for real people at 1000, 1200, 1400, 1600, 1800 and 2000. The gap to 2200 is the whole value of the check. Players this strong by engine only would be one of these.
2. How many positions and moves until 20 to 1 between a real 2200 and a real 1400, 1600, 1800. What a cheater who studied 10 or 20 lines gains.
3. Time to copy: how long it takes to set a middle-of-the-board position on a second board by hand or to play the moves that lead to it (number of pieces moved from the start, taps needed; use what the bench's brief measured or assume and say so), against the seconds O1 finds honest people need. What time limit separates them. Typing the opening's name into a site is the quick way: how long is that? Would leaving the name out, or showing it a second later, help more than it hurts?
4. What it can't catch, plainly: a program that reads the screen by itself, a real 1900 who knows the lines. General terms only on the public page, no recipe.

## O3: how it plays
On the try-out that exists (branch claude/opt-in-checks, /bench "Try an extra check", helper D session_01JuCWRsiHdbev4QCanXKR6n: ask them before changing shared files).
1. Add the third check to the try-out: the position appears with its name, you play the next moves for both sides, 3 positions. A move that isn't known: the right one is played for you, and you go on. Use O1's set. Times and answers in the same table.
2. Eric's rule for who gets it: "at lower ranks both players have to have it, but once you hit a certain ELO … as long as one player has it enabled, it becomes active for the game." 2200 is about our Radiant (ladder 2400 points). Write one page: the rule, what the other player is told and when (they must know before the game starts, and it must be the same for both), what happens to someone who backs out of the pairing, and the waits. Use the waits table in opt-in.md. Say plainly what's good and bad for an honest player who never turned it on.
3. Three or four names for the whole thing, plain and short. Not Vanguard. Check none is a known anti-cheat's name.
4. Stills on phone (390x844) and computer (1366x768), light and dark. Nothing merges; I show Eric.

## Added by Eric (01:36Z): the player's OWN openings are the strongest version
"If you can't remember your own moves from earlier in the game, that's an immediate red flag. This one should be an additional layer … a strong way to even prove this is if we have data from these own players that they've played these opening lines and they've played the correct line several times … you already know this opening line, you proved it from 10 games, and now all of a sudden you don't know it. Massive red flag."
So the order of weight is: your own moves from this same game first (that is "jump around" and "play it back"), then **openings you've played right many times in your own games**, then a popular opening you may never have played.
- **O1, first of all:** for each strong person, take lines they've played right 3, 5 and 10 times or more. When the same position comes up again, how often do they play one of their own earlier moves, or a known one? How fast? By how many times seen and how deep. How many such positions does a person have after 10, 25 and 50 games: enough to ask from? This is the honest side of the red flag, so give the share of honest people who'd miss 1, 2 and 3 of 3.
- **O2:** people change openings, learn a better move, or play a line by order of moves and don't know the position cold. How often does an honest person leave their own line? That's what we'd wrongly flag.
- **O3:** the check picks a position from the player's own past games when it has one, else a popular one, and the table says which it was. On the bench, with no past games, use the popular set.

## The tutorial step (Eric, 01:34Z), after the numbers prove it
"We measured however many games at high Elo and found how well players know the openings … to this accuracy … we also know if you know these openings because we're looking at your games. So it should be very easy for you to play those openings from both sides at any given moment … enough to just scare people … and gives confidence … build that into the tutorial in a nice, clean way that shows clearly what to expect, with the numbers backing it … we don't want an honest player to be like, I'm high ranked but I don't know these openings. We actually know you know these openings, because you've proved you know them."
- **O1:** so the two numbers a player will read must be real and simple: how many games of players rated 2200 and up we looked at, and how often they played a known move in an opening they'd played before. Give both with the exact way they were counted.
- **The honest player's promise:** only ask openings they've shown they know in their own games. So say how many games it takes before somebody has enough of them, and what we ask until then.
- Lines to draw later, one sentence a box, numbers filled in only from O1's final count, never a made-up one: "We looked at [games] games by strong players." / "In openings they'd played before, they found a known move [share] of the time." / "We only ask you about openings from your own games." / "You play the next moves for both sides, then your game goes on."
- Built by the climbing tutorial's helper, on the same look, once the numbers are in and Eric likes the check itself.

## First real numbers (O1, 01:46Z; Lichess, Nov 1 to 8, 2026, 548,877 games, 33,433 players rated 2200+; branch claude/opening-check-honest 5a005f6f3)
- In a line played right 3 or more times (from move 4 on), they play one of their own earlier moves or a known one 98.4% of the time (119,634 moves). At 2000 to 2199: 96.9 to 98.7%.
- Three own lines, one move each (3,214 tries): none missed 93.0%, one 6.6%, two 0.34%, all three 0.06%. One miss means nothing; two of three is the mark. Not a promise: in these games they walked into the position; cold will be harder.
- **Only the color they played counts.** For the other side the same people drop to 89%.
- A popular opening they never played: 81.1% known moves (1800s 66%, 1400s 57%). A fallback with a very soft mark, never weighed like an own line.
- Enough lines for three questions: 42% of 2200s after 50 games, 80% after 75, 94% after 100. At least one line: 89% after 50.
- Time: half within 1 s, 95 in 100 within 3 s in blitz and 6 s in rapid.

## Eric, Jan 1, ~01:57Z: use the other side's moves too
"we could still use that data. It just means that it's a slight difference. So we should expect players maybe a little bit less … most of the time they still know what the other side was. So that's actually in our advantage to use those."
Decided: both sides are played, each weighed with its own expected rate (own color 98.4%, other side 89%, popular never played about 81%). Two misses of three stays the mark for own-color moves; the other side adds up softly and never reaches a mark alone in one check. This replaces "only count the color they played".
How the 89% was measured: positions the player had only met with the other color (the opponent made the move, 3 or more times), and later had to play themselves. A pass is any known move, or any move an opponent had played there.

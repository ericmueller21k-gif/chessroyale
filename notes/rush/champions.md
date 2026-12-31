# Rush: champions in place of cards (Eric, Dec 31, ~06:55Z)

**Eric's words, shortened.** "cut the cards down … just having champions as the cards." "They always walk out a few steps, then walk around a bit in the
area, on your side." "another bar that builds … champion ready." "champions that go from 1 cost up to 8 … better champions take longer for their
bar to build, but then also take more of the normal bar." "when you play them they have their own bar, like in the real game … when it builds up, it executes.
But it should start at 75% … then it keeps building back. So you're going to need to go out and attack it." "They all should have a normal passive … much
weaker." "up to 2 champions out at a time … each has to be unique." "10 cards … you see 5 at a time … when you use one, it adds another … you can have
duplicates." "use all the bosses." "make sure all of their stuff doesn't break when it's used together." Big Boy's wall "was kind of cool". "I'll let you
decide the strength."

This replaces cards, passives, upgrades, packs and the old heroes. Their code is put away, not thrown out: one switch, `RUSH.cards.on: false`.

## The rules
- **Deck:** you pick 10 champion cards, the same one as often as you like. Shuffled at the start; you see 5; playing one draws the next; a used card is gone.
- **Two bars.** The wind meter (0 to 10) pays for pieces, as now. The **champion bar** (0 to 8) fills by itself. A card of cost N lights when the champion bar has N and the
  meter has N; playing it takes N from both. So cheap ones come early and often, and an 8 means saving on both.
- **Playing one:** a tap. He drops in on your edge at the arrow's file, walks out two squares and then wanders there: your first three ranks, about a file and a half to each side. He never
  crosses, never scores, never runs out of wind and stays until he's beaten. Two out at most a side, never two of the same (that card is grey meanwhile). Both sides may have the same one.
- **He's in the way, and he can be beaten.** Their pieces bump into him, stop and hit him, using their wind up as against any piece. Your own walk through him. He can't be pushed or
  turned; a freeze or a slow works on him at half length. Life by cost. Beating him gives no points, only peace.
- **His passive** goes off by itself every few seconds, small. **His ult** has a bar over his head: it starts at 75%, fills (about 12 to 20 s for a whole one), goes off by itself, starts again from 0. If it
  has nothing to do (no piece it can reach), it waits, full.
- Levels 2 and 3 stay for the pieces only.
- The computer picks from ready-made decks, plays by the same rules, defends against yours and sends pieces at them.

## The 22 (cost, passive, ult): a start, change what doesn't play well
| | Champion | Passive | Ult |
|---|---|---|---|
| 1 | Dash | Clock Slap: takes a little wind from the nearest piece | Time Scramble: your pieces walk half again as fast for 4 s |
| 1 | Chub & Chirp | Leapfrog: hops onto the nearest piece and knocks it back a square | Carrot Patch: 3 carrots; a piece of yours that walks over one is wound full |
| 2 | Ginger | A snowball freezes one piece for 1 s | Blizzard: every piece of theirs in your half frozen for 3 s |
| 2 | Smudgy | A splat slows one piece | Repaint: their piece nearest your edge becomes yours |
| 3 | Grex | A sparkler burns one piece a little | Roman Candles: 5 shots up the files, each bursting on the first piece it meets |
| 3 | Boingo | A pie sticks one piece for 1 s | Funhouse: every piece of theirs in three files is turned round |
| 3 | Timber | Bites the piece next to him | The Dam: logs across three files that must be broken |
| 3 | Puddles | Plants a seed that grabs the first piece to step on it | Watering: his seeds bloom into three pawns of yours |
| 4 | Bramble | A bubble lifts one piece and sets it down two squares back | Honeycomb: six sticky cells that hold what walks in |
| 4 | Sawyer | Cuts the piece next to him | Board Saw: a cut across a rank for 4 s that hurts whatever crosses it |
| 4 | Wrangler | Lasso: drags one piece back two squares | Showdown: a draw with their strongest piece in your half; it's nearly always beaten |
| 4 | Moo & Moon | A moonbeam stuns one piece | Full Moon: five beams, one after another |
| 5 | Babur | A balloon: pops, or lands as a pawn or a knight of yours | Hoops: two burning rings; what's inside is held and burns |
| 5 | Don Dough | A lump of dough that rises into a pawn, unless it's squashed | Gold Plate: your best piece out there can't be hurt or turned for 6 s |
| 5 | Hollow | Drains wind from one piece | Lights Out: every piece of theirs loses a third of its wind |
| 5 | Folio | An ink mark: that piece takes double damage | Crease: a fold across the board nothing of theirs crosses for 4 s |
| 6 | Big Boy | A candy block in front of the piece nearest your edge | The Candy Wall: all eight files, until it's broken or 6 s are up |
| 6 | Chandy | Shoots a piece every second, softly; puts a shield in front of one about to cross | Rapid Fire: a dozen shots at whatever is nearest your edge |
| 6 | Birdie | Pecks a piece back a square | The Train: runs up the busiest file and smashes what's on it |
| 7 | Alfil | Tusks: shoves back what touches him | Mammoth Slam: every piece of theirs in your half thrown back two squares and stunned |
| 7 | Santa | A present for one of yours: wind, a shield or speed | Sleigh Ride: sets down three pieces of yours in the middle of the board |
| 8 | The Stranger | Frostfire: freezes a piece, then burns it | The Storm of Two Worlds: a storm of fire and ice that roams the board for 7 s, freezing and burning what it passes over |
The Hidden Boss and the shop's champions stay out for now. Clear beats faithful: one look must tell what happened.

## So that nothing breaks together
- Every passive and ult is made of a **few shared parts** the rules know (a shot, a field on the ground with a life, a wall with a life, a status, a push, a turn, wind given or taken, a piece sent). A champion is
  one small file of data, never code of its own in the rules.
- One order of things for clashes, written down once: gold plate and shields before damage; a frozen piece can't be turned until it thaws; a piece in a bubble or in the air can't be hit; repaint clears
  what's on a piece; at most one of the same status on a piece, the longer one; fields don't stack.
- A test plays **every pair against every pair** (22 x 21 / 2 = 231 pairs, seeded opponents) for a whole battle: nothing stuck for good, no piece in two places or off the board, no number that isn't one, step under
  1 ms with 60 pieces, two sides' effects told apart by color.
- At most two ults are drawn big at once; the board must stay readable at 360 x 640.

## Who builds what
- **Rush 9 (claude/rush-pieces):** pieces only, balanced with cards and heroes OFF. That's the first thing Eric plays.
- **Rush 8 (claude/rush-feel):** the pieces-only screen, cards, packs and deck hidden. Joins everything.
- **Rush 12, the champion engine (claude/rush-champs):** the rules above, the shared parts, the table's data for at least 4 (Grex, Ginger, Big Boy, the Stranger) fully working, the rest as they come; the computer's use of them; the
  pair test. Pushes a first version early so others can build on it.
- **Rush 13, the champion screens (claude/rush-champ-cards):** the five cards and the champion bar in battle, each card's face (figure, name, cost, passive, ult), picking the 10, the bars over a champion's head.
- **Rush 14 to 16 (once the engine's first sha is in):** seven or eight champions each, whole: data, drawing, sound calls, tests.

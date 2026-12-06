# The Dice Block: step 1, the mockup (Dec 6)

Brief: `notes/briefs/dice-block.md` on `claude/director-notes` (Eric's words and the director's calls 1 to 9, the tiers of Dec 6). This is
the mockup only: nothing in the game's code changes. The throwaway code is in `mockups/dice-block/`.

## What to look at

All of it is drawn over the real app's Boss alone battle (Vite, the real board, the real God King and his real menu), with the game's own
piece SVGs and the bosses' own portraits. A tower floor looks the same at its first move, with one boss.

| File | What it shows |
| --- | --- |
| `mockups/dice-block/out/menu-phone.png`, `menu-computer.png` | Tap the God King: his commands, a gold line, "Your items": **Roll** (Dice Block, "Doesn't use your turn.") and an Extra Pawn greyed with when it lands. |
| `out/dice-pawn-phone.gif`, `dice-pawn-laptop.gif` | Roll from the menu, the cube tumbles over the board, lands on the pawn, the pawn drops onto c3, Big Boy's bubble. |
| `out/dice-rook-phone.gif`, `dice-rook-laptop.gif` | The same, landing on the rook, which drops into the gap Big Boy's snack left. |
| `out/dice-boss-phone.gif`, `dice-boss-laptop.gif` | Ginger's floor with all 8 of your pawns, so every piece face is greyed. It lands on the boss move (Alfil's face), the reel shuffles the whole pool and stops on Freeze, ice covers his knight, and Ginger's bubble shows. |
| `out/key-sizes-landed.png` | Every key size (`KEY_SIZES`) at the moment the face lands. |
| `out/perf.json` | The frame times (below). |
| `mockups/dice-block/gains.json`, `measure.log` | Every candidate's gain on each of the 12 positions. |

The phone GIFs are 390 × 844 and the laptop GIFs are 1366 × 768 shown at 60%, all at 15 frames a second.

### How it moves (the mockup's choices; all of it CSS transforms and opacity)
- The cube is 1.7 squares wide, hovering half a square above the board's center with a soft shadow under it. It bobs (1.5 s) and the
  shadow shrinks as it rises.
- It pops in (0.3 s), then tumbles for 2.5 s: two turns on one axis and three on the other, easing out. One tick plays each quarter turn
  it passes, timed from the easing curve once, so the ticks slow down with it.
- Every face shows its real outcome the whole time, while it tumbles too (Eric, Dec 6: no question marks; the faces show what's on
  them): the pawn, knight, bishop, rook, queen and the boss move's mark. A face that can't land is gray from the start.
- It lands with a small squash, the face lights, a gold burst plays behind it and a ribbon says "Pawn!" ("Rook!", "Boss move!").
- **A piece:** the cube shrinks away, the square lights, and the piece arcs out of it and drops onto its square with a thump (0.65 s,
  like the item landing's fall). About 1.3 s later the boss says a line.
- **A boss move:** the cube fades and the reel opens in the middle of the screen. It's the Carrot Patch's spin sped up: every move in the
  pool on cards (the move's boss, its name, its tier), passing the gold line twice in 2.6 s with an ease-out cubic (`reelAt`), and
  stopping on the move drawn. The card lights and one plain line says what it does ("His knight is frozen for his next two moves.").
  Then the reel goes, the move shows on the board, and the boss says a line.
- The boss's reaction lines are taken from Eric's examples: "A measly pawn's not going to save you." (a piece) and "Ice? You think that's
  going to help you?" (the freeze category, shrugging it off).

## Frame budget

Headless Chromium, the moment from the pop-in to after the drop (4.6 s; the boss move and the reel 8.5 s). `requestAnimationFrame` gaps and
long tasks:

| Run | Frames | Median | 95th | Max | Over 25 ms | Long tasks |
| --- | --- | --- | --- | --- | --- | --- |
| Phone 390 × 844, CPU 4× slower | 275 | 16.7 ms | 16.7 ms | 33.3 ms | 1 | none |
| Phone 390 × 844 | 276 | 16.7 ms | 16.7 ms | 16.8 ms | 0 | none |
| Laptop 1366 × 768 | 276 | 16.7 ms | 16.8 ms | 16.8 ms | 0 | none |
| Phone, CPU 4× slower, boss move and reel | 509 | 16.7 ms | 16.7 ms | 33.3 ms | 1 | none |

The first throttled run (before the reel was added) had no frame over 25 ms at all. The one 33 ms frame comes as new elements are added
(the dropped piece, the reel's cards), not during the tumble. The build should make those before the roll starts. Nothing runs per frame
in script: the cube, the bob, the shadow, the burst, the drop and the reel are all CSS or Web Animations on `transform` and `opacity`.
The faces' pixel art is drawn once, before the roll. This is a headless number; an iPhone check is Eric's (below).

## The boss-move pool

### How each gain was measured (`mockups/dice-block/measure.ts`)
- **12 near-level positions** come from the opening library: lines of 12 or more moves, none marked unusual, with the expected score
  between 0.42 and 0.58, taken evenly through the list. The side to move is "you".
- **The gain** is the piece items' and Alfil's Slam's measure: your expected score before against after, at 20,000 nodes, in pawns of
  log-odds (`(logit(after) − logit(before)) / bouncePawnLogit`, 0.95).
- **A power that lasts turns** is played out. You play the engine's best move, he plays the engine's best of what the power leaves him,
  for as many of his moves as it lasts. "Before" is the same line played with no power, so both have the same horizon.
- **A power that edits the board** (a fusion, a bounce) is scored on the board as it lands.
- **The ceiling:** logit is capped at 0.999, so nothing can measure above about 7.3. At 20,000 nodes Stockfish's win/draw/loss model is
  steep: a piece for two pawns (+4.28) already reads as 1000‰ won. Anything that wins a piece outright measures 7 or more.
- **Who picks the target (my call, as the brief left it open):**
  - The engine takes the target that helps you most up to 2 pawns, which is the top of the piece items' swing
    (`TOWER_SHOP.pieces.swing`: "brings you back without being instantly game-winning"). If every target is over that, it takes the
    smallest.
  - A power with a band of its own keeps it: the drag 0.1 to 0.9, the bounce 0.5 to 1.5, the Slam 0.25 to 1.5.
  - The Blizzard's free piece is the engine's pick under the same cap. The line "Blizzard, his random pick" shows why: with his own random
    pick it measures 7.2 (median), which wins the game.
- **Its tier** goes by the median (what the move usually does): Weak under 0.75, Decent 0.75 to 1.5, Strong over 1.5. Ultimate: a boss's ult,
  whatever it measures. The mean is shown too, because a few moves are swingy (see below).

### In: 22 moves

| Move | Boss | What it does for you | Median | Mean | Tier | Cast for you: what it takes |
| --- | --- | --- | --- | --- | --- | --- |
| Freeze | Ginger | One of his three most valuable pieces can't move for his next 2 moves | 0.04 | 0.21 | Weak | M |
| Super Freeze | Ginger | Every piece of his in a 3 × 3 block can't move on his next move | 0.00 | 0.08 | Weak | M |
| Moonbeam | Moo & Moon | One of his pieces can't move on his next move | 0.00 | 0.06 | Weak | M |
| Rapid Fire | Chandy | His three most valuable pieces that can move are dizzy for his next move | 0.00 | 0.39 | Weak | M |
| Pie | Boingo the Clown | Nobody can move onto the two squares behind one of his pieces for a turn | 0.00 | 0.09 | Weak (10 of 12 landed) | M |
| Toy Tower | Big Boy | A block in his half: nothing slides through it or lands on it for 2 of his moves | 0.04 | 0.25 | Weak | M |
| Saw Cuts | Sawyer | A cut in his half: no straight move across it for 3 of his moves | 0.12 | 0.21 | Weak | M |
| Lasso Drag | Wrangler | One of his pieces dragged a square, in his band of 0.1 to 0.9 | 0.50 | 0.39 | Weak | S |
| Scatter Shot | Chandy | Four squares he can't move onto on his next move | 0.06 | 1.23 | Weak, swingy | M |
| Beam | Chandy | A rank and a file he can't move onto or across on his next move | 0.10 | 0.69 | Weak, swingy | M |
| Shields | Chandy | He can't take your two most valuable attacked pieces on his next move | 0.00 | 0.66 | Weak (11 of 12) | M |
| The Train | Birdie | One of his pieces alone on a line must move on his next move or it's smashed | 0.71 | 2.22 | Weak, swingy | L |
| Frostfire | The Stranger | His most valuable piece is frozen for a move, then must move or burn | 0.53 | 1.84 | Weak, swingy | L |
| Sparkler | Grex | A fire under one of his pieces: still there after his 3rd move, it burns | 1.00 | 1.22 | Decent | L |
| Leapfrog | Chub & Chirp | One of your pawns hops over his, nose to nose, to the square beyond | 1.39 | 2.47 | Decent (6 of 12 landed) | S |
| Tusks | Alfil | Two of your pawns fuse into a bishop | 4.88 | 3.87 | Strong | S |
| Blizzard | Ginger | His first move: only the one piece the engine leaves free. His second: 4 pieces. Then all | 0.48 | 1.10 | Ultimate | L |
| Moonbeam Flurry | Moo & Moon | Five of his pieces can't move on his next move (the Full Moon's flurry, without his full strength) | 0.00 | 0.07 | Ultimate | M |
| Mammoth Slam | Alfil | Two of his pawns and a knight or bishop gone for 3 of his moves, then they land back | 0.16 | 0.24 | Ultimate | L |
| Big Bounce | Big Boy | 2 to 6 of his pieces bounce up to 2 squares, about a pawn's worth | 0.95 | 0.72 | Ultimate | S |
| Gnaw | Timber | One of his pawns is eaten (never one that opens a line onto his king) | 1.27 | 0.93 | Ultimate | S |
| Hoops | Babur | Three 2 × 2 hoops hem his pieces in for your move and his | 0.06 | 1.85 | Ultimate, swingy | M |

**Cast for you:** none of these can be cast for the player as the code stands, because each power is written with the crowd as its
target. Rough costs:
- **S:** a board edit through the piece items' path: candidates, guards, the engine's pick, a base on the board.
- **M:** a stop on the boss's moves for a few of his turns. One shared filter does this (Don Dough's `bossStops` does it for dough), and
  each power needs its look drawn on his side.
- **L:** a burn on his side that the judge counts (the Train, the Sparkler, Frostfire), or pieces taken off and put back over turns (the
  Slam, the Blizzard's thaws).

**The odds within each tier** (equal within a tier, with a move that can't land left out and the rest re-weighted):

| Tier | Moves | Each, of a boss-move roll | Each, of all rolls |
| --- | --- | --- | --- |
| Weak, 55% | 13 | about 4.2% | about 1.4% |
| Decent, 30% | 2 | 15% | about 5% |
| Strong, 12% | 1 (Tusks) | 12% | about 4% |
| Ultimate, 3% | 6 | 0.5% | about 0.17% |

### What the numbers say
- **The one-piece freezes measure near nothing.** With one piece stuck for one or two moves, he plays his second-best move, which is
  nearly as good. Freeze, Moonbeam, Super Freeze, the flurry, Pie and Shields all have a median at or near 0. They're the flavor Eric asked
  for ("you freeze one of the boss's pieces"), but a player will feel the roll did little. The build could make them last longer; I left
  them as their bosses have them.
- **Four moves are swingy.** The Train, Frostfire, Scatter Shot and Hoops usually give a little (median 0.06 to 0.71), but in 2 or 3 of the
  12 positions they win a piece outright (7+). That happens when every target is over the cap, or when the power has only one target.
  **Recommendation for the build:** a move whose every target is over the cap can't land right now, and is left out of the draw like a
  greyed face. That turns these into honest Weak moves.
- **Decent has only two moves,** and Leapfrog lands in only half of positions (it needs pawns nose to nose). The Sparkler then carries
  most of the 30%. Re-tiering from these numbers, or narrowing Decent to 0.5 to 1.5, would give it more.
- **Tusks is the Strong tier on its own,** at a median of 4.9: two pawns for a bishop reads as nearly winning on this scale. At 12% of
  boss-move rolls (about 4% of all rolls) it's the brief's "Tusks and the like".
- **The ults measure small,** apart from Gnaw (1.3) and the Bounce (1.0). The Slam and the flurry come out at about nothing, because their
  own bands and one-move freezes are mild. They fit "strong ults that give you a little advantage", but the jackpot card may feel flat when
  it lands. Repaint (7.3) and the Blizzard with his random pick (7.2) win the game, so Repaint is out and the Blizzard uses the engine's
  pick.

### Out: every other power, and why

| Power | Boss | Why it's out |
| --- | --- | --- |
| Board Saw | Sawyer | Never (Eric). |
| Storm of Two Worlds | The Stranger | Never (Eric). |
| No Help, Bullet | Hidden Boss | Never: his ult, and a clock. No Help has nothing to cast. |
| Clock Slap, Time Scramble, Scramble Rush, clock fit, pop-off, stall | Dash | Never: they all change the clock. The Rush is also a memory test for the player. |
| Funhouse | Boingo the Clown | It turns the whole board, and its core (his move played weakly for him) is already the God King's Strike. |
| Roman Candle | Grex | 24 fireballs over 9 turns across the whole board. |
| The Dark, Deeper Dark | Hollow | Hiding squares does nothing to an engine. |
| Lights Out | Hollow | A memory test for the player, with nothing to cast at him. |
| Saw Swap | Sawyer | It moves the board's halves, which changes the whole board. |
| Split Pawn | Sawyer | It gives you another pawn, which is the Pawn face. |
| SHOWDOWN! | Wrangler | Forced duels for both sides: big code, and not cast for one side. |
| Pawn Bounce | Chub & Chirp | It only fits the turn right after his double push. |
| Carrot Patch | Chub & Chirp | A 12-move race over the whole board. |
| Camouflage | Smudgy | Hiding a piece means nothing to an engine. |
| Repaint | Smudgy | It measures 7.3 (median): a knight or bishop for a pawn wins the game on this scale. |
| Seeds, Watering | Puddles | Rolls over the whole board, and its pieces repeat the faces. |
| Balloons | Babur | A piece for you repeats the faces. |
| Draft | Folio | A two-move threat he answers with one move: a slower Freeze that's hard to read. |
| Crease | Folio | A line across the whole board for 4 turns: the Board Saw's cousin. |
| Revision | Folio | A takeback of your blunder, which isn't something cast when you roll. |
| Scraps | Timber | It builds pieces, which repeat the faces. |
| Rising Dough | Don Dough | It rises into pieces (the faces again) on oven timers. |
| Gold Plate | Don Dough | It lasts the rest of the battle and only matters when his pawn could take your queen. Not measured. |
| Lock-on | Chandy | It steers his own engine, so there's nothing to cast. |
| Lock-on Shot | Chandy | A shot aimed a turn ahead that he blocks or steps out of, built on Chandy's upgrades. Fired at once, it would just take his queen. |
| Dodge | Chandy | His escape from a mate: a minigame. |
| The Fall | Birdie | It makes him stronger, which means nothing cast for you. |
| Full Moon (his full strength) | Moo & Moon | Only its flurry is in (above). |

## A finding: with all 8 pawns, only the boss move can land

Stockfish refuses a position with more pieces than promotions could have made (`stockfishRefuses`), and the piece items keep to it. While
you still have all 8 pawns, a third knight, bishop or rook, a second queen and a ninth pawn are all impossible, so call 4 greys every piece
face and the roll is always a boss move. Ginger's GIF shows this at move 1. After Big Boy's snack, or once you've lost a pawn, every face
can land. A floor's first roll is often in this state.

## Calls I made (each is easy to change)
1. **Mockup on the real app.** A Boss alone battle stands in for a tower floor: same board, dock, God King and menu. The overlay is
   injected; no game file changed.
2. **The menu row:** "Roll", with a small gold cube before it and the note "Dice Block. Doesn't use your turn." (like Play move's "Uses
   your turn."). The greyed state reads "Dice Block. Wait for your turn." The two items fit the menu box on both screens. Three items will
   need the menu to grow upward.
3. **Faces:** the game's own piece SVGs, drawn once at 18 px with hard edges, so they read as pixel art on the charcoal face. The boss face
   is a portrait from the game's portraits (Alfil's in the GIFs), as call 9 says.
4. **Where the pieces land in the mockup:** the pawn on your third rank in front of a pawn on your second (the Extra Pawn's rule), the rook
   in the gap on your first two ranks. The build's engine picks these (call 5); the mockup doesn't search.
5. **The target pick and the tiers by median**, as written above.
6. **No ticks in the GIFs,** because a GIF has no sound. The mockup plays a short made-in-code tick (WebAudio) at each quarter turn,
   slowing with the cube.

## Open questions for Eric
1. **Are the first rolls of a floor always being a boss move OK** (above), while you still have all 8 pawns? My recommendation: yes. The
   alternative is Roll greyed until a piece face could land, which hides half the fun.
2. **Should the one-piece freezes stay** when they measure near nothing? My recommendation: keep them for variety, but make them last
   longer in the build (Freeze 3 of his moves, Moonbeam 2), and re-measure.
3. **On your iPhone:** does the cube's tumble look smooth? (The frame times above are headless.)

## Skipped
- Each GIF shows one result. The knight, bishop and queen faces land the same way as the rook.
- The greyed menu row (not your turn, or in check) is described, not pictured.
- Gold Plate, the Lock-on Shot and the Folio powers weren't measured (they're out for the reasons above).
- The measure took 12 positions at one node budget, once.

## Eric's answers (Dec 6)
1. A floor's first rolls always being a boss move is fine.
2. The freezes work exactly as each boss's own power does: no longer durations.
3. Eric will try it on his iPhone once it's built.

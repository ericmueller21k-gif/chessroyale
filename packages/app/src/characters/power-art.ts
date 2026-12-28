/**
 * The art for the bosses' powers: what each boss's character plays when a power fires, and the effect sprites for
 * the board. The power rules (which decide when a power fires and what it does) import these; nothing here decides
 * anything.
 *
 * POWER_MOMENTS, per boss (keyed by its name, as BOSS_KITS is):
 *
 *   "Boingo the Clown"
 *     power        "pieThrow"   He pulls a pie up behind his head and throws it. At `release` the pie leaves his
 *                               glove: fly `pieFly` from him to the square, then play `pieSplat`.
 *     ultimateWarn "check"      His honk-honk, for the one-turn warning.
 *     ultimate     "funhouse"   Played ON THE BOARD (hide him in his usual spot meanwhile): his shadow grows, he
 *                               drops in from above, lands, springs into a spin and lands laughing. At `release`
 *                               (the spin) the board flips. The last frame holds until you take him off.
 *   "Ginger"
 *     power        "freezeCast" He raises the cane (it glows ice-blue, his eyes go icy) and thrusts it; at
 *                               `release` the ice bolt leaves its tip: fly `iceBolt` to the square, then play
 *                               `iceOverlay` freeze, frozen (loop) while it lasts, thaw.
 *     ultimateWarn "check"      His frosty cane thrusts, for the warning.
 *     ultimate     "blizzard"   Cane raised high, a whirl of snow round him that bursts outwards at `release`:
 *                               play `blizzardSweep` across the board from then, and ice every piece (iceOverlay)
 *                               as the sweep passes but the one left free. The pieces due to thaw next turn crack
 *                               (iceOverlay crack, then thinning (loop) while they wait); as each later turn begins,
 *                               those thaw (iceOverlay thaw), and the ones due next crack.
 *   "Jefferson"
 *     power        "ignite"     He winds up the outer sparkler and throws it at the board; at `throw` it leaves his
 *                               hand: fly `sparkFly` to the square, then play `fireTile` ignite (it lands as stage
 *                               1), stage1 (loop). Each turn after, step it up: spread2 then stage2 (loop), spread3
 *                               then stage3 (loop). When it's done: if a piece is on it, `pieceBurn` over the piece
 *                               (its kind, "p" to "q"; take the piece off at `poof`) and the tile's burnOut; if the
 *                               king is on it, the tile's fizzle (he's fireproof); if it's empty, burnOut.
 *     powerHit     "capture"    His laugh, as a piece burns up (lines: `kit.lines.powerHit`).
 *     ultimateWarn "candleWarn" He pulls out the Roman candle, shows it off and taps it; its fuse fizzes.
 *     ultimate     "romanCandle" Played ON THE BOARD, at its middle (hide him in his usual spot meanwhile): his
 *                               shadow grows, he drops in with a roar, heaves the big candle up and slams it down on
 *                               the board (`slam`: a wood smack), then fires 24 shots, one every 130 ms, sweeping it
 *                               left and right: the first at `launch`, each at a `shot` cue. Fly a `candleShot` from
 *                               the candle's top on each, along its tilt (grex.ts: CANDLE_SWEEP, candleMuzzle), so
 *                               they fan out. The last frame holds until you take him off. While the shots are up,
 *                               show `candleShots` in his boss card: `left<n>` for the n still up (24 to 0).
 *     ultimateHit  "capture"    His laugh, as fireballs come down (lines: `kit.lines.ultimateHit`): for each, fly
 *                               `fireballFall` fall from above the board onto its square, play its `land` there,
 *                               then the square is a stage-1 `fireTile` (land ends on stage1's first frame), which
 *                               burns up as the passive's does.
 *
 *   "Hollow"
 *     power        "darkCast"   He draws his free arm back as darkness spirals into the void in his chest, then flicks
 *                               it at the board; at `cast` the darkness pours out of his chest: fly `darkPour` from
 *                               the void (HOLLOW_CAST_FROM in hollow.ts) to the square, then play `darkSquare` gather,
 *                               dark (loop) while it lasts, thin (loop) on its last turn, clear when it goes
 *                               (darkItem()). His first cover's line is `kit.lines.darkFirst`; later ones `power`.
 *     ultimateWarn "check"      His loom, if a warning is shown at all (per Eric the rage meter is the only warning).
 *     ultimate     "lightsOut"  Played ON THE BOARD, in his new spot (hide him in his corner meanwhile; see
 *                               LIGHTS_OUT below): his shadow grows, he drops in, lands, holds the strand up and
 *                               crushes it a section at a time: at `smash1`, `smash2`, `smash3` (lightsOutSmashes())
 *                               dim the board a step with nightItems() step "dim1", "dim2", then "dim3" (into
 *                               "night"). His last frames are his dark stance, then hand over to `lightsTest`.
 *                               As he drops in, prewarm("nightSquare", nightWarmList()) draws the night ahead.
 *     more:
 *       claim      "claimDark"  The intro, when the crowd would have been black: he takes the dark side (`cast` is
 *                               the darkness rising round him). Line: `kit.lines.claim`.
 *       test       "lightsTest" (loop) His stance in the test: in the dark, only the void, pulsing. For a round's
 *                               countdown play `test3`, `test4` or `test5` (its seconds: a `tick` each second, twice in
 *                               the last), then `lightsTest` again. The prompt is findLine(pieces) from hollow.ts.
 *       found      "testFound"  A piece found: he recoils. On its square, nightItems() `shown` kind "found" (the
 *                               night bursts open in violet and the piece shows). Lines: `kit.lines.found`.
 *       missed     "testMiss"   A miss: he cackles. Play `darkMiss` on the tapped square (or on every square still
 *                               hidden, out of time). Lines: `kit.lines.missed`. At a round's end show the answers
 *                               with nightItems() `shown` kind "answer" (gold), then `closing`.
 *       lightsBack "lightsBack" Played ON THE BOARD in his new spot: a fresh strand spills out of the void, its bulbs
 *                               lighting (`relight`), the light comes back into him and he leaps off (ends empty:
 *                               show him back in his corner). From `relight`, nightItems() step "dawn" spreads the
 *                               light from his spot out across the board. Lines: `kit.lines.lightsBack`.
 *       bulbs      the countdown to his next cover: `bulbStrand` (a phone's) and `bulbStrandWide` (a computer's),
 *                               six bulbs, one for each move, yours and his (Eric, Nov 12): `lit6`…`lit0`,
 *                               `out6`…`out1` as a bulb goes out, `relight` after the last. Only the strip counts down:
 *                               his own strand stays lit in full in every pose (Eric, Oct 16).
 *
 *   Not a power, but on the board like one: a boss's attack on a king (the God King in his Last Stand, the crowd's king
 *   at its mate) is its kit's `kingAttack` (kits.ts): Hollow's is HOLLOW_ATTACK's "kingAttack" (hollow.ts), with
 *   `lashHit` on the king's square at each lash (lashItem()).
 *
 *   "Big Boy"
 *     power        "toss"       He pulls out a toy block, winds up over his shoulder and throws it; at `toss` it leaves
 *                               his hand: fly `blockFly` (fly1) from him to the square, where it lands as his tower's
 *                               first block (`toyTower` add1). A toppled tower's blocks fly (fly<n>, block n) to their
 *                               squares and play `toyBlock` land<n>, sit<n> (loop) while they last, poof<n> (blockItem()).
 *     ultimateWarn "wail"       His tantrum (a wail as he goes red), for the one-turn warning.
 *     ultimate     "bigBounce"  Played ON THE BOARD (hide him in his corner meanwhile), from BOUNCE.leapAt
 *                               (boss-timing.ts): a leap, then three landings (each a squash with its `boing`) on the
 *                               2x2 spots, a spring up and away (`whoosh`), the giant fall onto the four middle squares
 *                               (`crash`: play `bounceCrash` over the board, and jolt it), dazed, a `giggle` as the
 *                               pieces settle, and a spring off (`boing`). The board moves him (components/BigBoy.tsx);
 *                               `bouncePuff` on each square of a spot as he lands; bounceShape() says which of his
 *                               frames to squash or stretch a little more.
 *     more:
 *       snack      "snack"      Before move 1 (SNACK in boss-timing.ts): he waddles over to the crowd's pawn, grabs it
 *                               at SNACK.grabAt (take it off the board), eats it (`nom`, twice) and waddles off. His look
 *                               `blackPawn` when the crowd plays Black. Lines: `kit.lines.snack`.
 *
 *   "Sawyer"
 *     power        "sawDown"    A saw cut: he drives the saw down at the board's corner; at `cut` the groove opens on its
 *                               edge: play `sawCut` open<S> on each of the edge's two squares (S the edge's side of that
 *                               square on screen), raw<S> (loop) its first turn, tape1<S>/taped1<S> its second,
 *                               tape2<S>/taped2<S> its third, heal<S> when it goes (cutItems() in components/Sawyer.tsx).
 *     ultimateWarn "rev"        He revs the saw, for the warning.
 *     ultimate     "boardSaw"   Played ON THE BOARD (hide him in his corner meanwhile), from BOARD_SAW (boss-timing.ts):
 *                               a `leap` onto the board's bottom edge between the d and e files, a `rev`, then he saws
 *                               his way up the middle (`bigsaw`), `boardGap` run behind him; at the top `part` (the
 *                               board jolts) and `gap` (loop) while it lasts, `close` as the halves rejoin.
 *     more:
 *       split      "sawDown"    Played ON THE BOARD after his first move (SPLIT): a `leap` onto the pawn, the saw driven
 *                               into it (`cut`), `sawCrack` on its square as it cracks, the pawn morphing into two
 *                               small whole pawns that land and grow (SAWYER_LOOKS; "halves": the two halves coming
 *                               apart, the board's pieces clipped to halves), a `leap` back. Lines: `kit.lines.split`.
 *       leap       "leap"       A hop on or off the board: off the ground at LEAP.upAt, down at LEAP.landAt (`hop`).
 *
 *   "Wrangler"
 *     power        "lasso"      His lasso drag, played ON THE BOARD (components/Pig.tsx, DRAG in his rules): a `leap` from
 *                               his corner to beside the piece, the loop thrown so its `catch` lands on it (the art's
 *                               CATCH point on the piece's square), the `tug` dragging it one square (he steps with it,
 *                               the rope taut), a `leap` back. The long pull after his first move is the same on his
 *                               pawn (`more.pull`).
 *     ultimateWarn "taunt"      Never plays now (Eric, Oct 13: no warning); his meter full shows as his ready loop
 *                               instead (both loops swinging, the wind-up's spin looped: boss-beats.ts's `ready`), with
 *                               "I've got you in my sights." as it fills.
 *     ultimate     "windup"     SHOWDOWN!, ON THE BOARD (SHOWDOWN): a `leap` into the middle, both loops spinning (the
 *                               windup to its `throw`), a leap back to his corner, then `haul` while the board's ropes
 *                               yank each pair into the line-up (a `yank` each), and "DRAW!" (the `draw` sting).
 *
 *   "Alfil"
 *     power        "tusksCast"  Tusks' cast: his trunk takes the ankus and swings it down before him; at `cast` it's
 *                               levelled at the board and his two marked pawns start to glow (components/Alfil.tsx), a
 *                               glow they keep until the fusion or the counter.
 *     powerHit     "tusksFuse"  The fusion (his move): at `rise` the two pawns lift off toward the board's center; at
 *                               `flash` they meet in a ball of white light and the elephant (a bishop drawn with its
 *                               own piece art) drops onto its square. Lines: `kit.lines.powerHit` (the fusion's).
 *     ultimateWarn "check"      His trumpet, for the warning.
 *     ultimate     "mammothSlam" He leaps (`leap`, the big trumpet) and crashes down (`slam`: the board shakes); at `fly`
 *                               your three pieces fly up off their squares; at `shadows` each square they'll land on
 *                               shows Grex's `fireShadow` (reused as is), a size bigger each turn until they land.
 *     ultimateHit  "idle"       They land (he stays where he is): each drops out of the sky onto its own square, the
 *                               shadow at its biggest until then, a soft thump each (a piece whose square was taken
 *                               slides on to the nearest one allowed). Lines: `kit.lines.ultimateHit`.
 *
 *   "Chub & Chirp"
 *     power        "leapfrog"   Leapfrog: Chirp crouches and hops; at `takeoff` his pawn leaves its square, arcs over
 *                               yours and lands beyond it at `land` (components/Hopper.tsx).
 *     powerHit     "idle"       A carrot pulled (his, or yours): it pops out of the soil and the puller's token goes in
 *                               the square's corner (`carrotPatch`'s pull<W|B>). Lines: `carrotHis`, `carrotYours`.
 *     ultimateWarn "check"      Chirp's chirp, for the warning.
 *     ultimate     "carrotPatch" The cast: Chirp bounds five times while Chub tosses a carrot each bound; at each
 *                               `toss<n>` one leaves his paw (`carrotFly`), at `plant<n>` it lands on its square
 *                               (`carrotPatch`'s plant, then planted); then his ladder.
 *     ultimateHit  "raceWon" / "raceLost"  His spin: the race won (3 or more carrots; 2 when he pulled as many as you)
 *                               or lost, then the reel; the prize pieces drop onto their squares. Lines: `spinBig`,
 *                               `spinSmall`, `spinEmpty`; his fifth carrot (no spin): `carrotsAll`.
 *

 *   "Smudgy"
 *     power        "camouflage" Camouflage's splash (as your turn begins after his second forced move): he dips the brush on
 *                               his palette (`dab`), winds back and flings it; at `splash` the paint leaves the brush: fly
 *                               `paintFly` to his pawn row, land `paintSplash` on every square with one of his pawns (so no
 *                               one can see which swapped), hold it while the rook swaps with a pawn under it, then fade it
 *                               on the board the crowd sees (components/Smudgy.tsx).
 *     powerHit     "strike"     The reveal (his hidden rook moves as no pawn could, gives check, or leaves you no move you
 *                               can see): the tail snaps open and the beret leaps off; at `drip` the paint drips off the
 *                               piece's square (`paintDrip`) as it shows as a rook. Lines: `kit.lines.camoStrike`.
 *     ultimateWarn "check"      His brush pointed ahead, for the warning.
 *     ultimate     "repaint"    Two strokes: at `stroke1` a cream `brushStroke` on his pawn's square (it becomes yours), at
 *                               `stroke2` a charcoal one on your piece's square (it becomes his); the pieces change color
 *                               at each stroke.
 *     ultimateHit  "hurt"       The crowd takes the hidden rook (as your move lands): a drip on its square, his oof. Lines:
 *                               `kit.lines.rookTaken`.

 *   "Moo"
 *     power        "moonbeam"   The Moonbeam: the moon glows and he lifts his snout and moos; at `beam` the beam falls (`moonbeam`
 *                               fall, hit) onto the crowd's piece, which keeps its glow and the burned-in crescent (`moonScorch`) until
 *                               the crowd has moved. Lines: `kit.lines.power`.
 *     powerHit     "dazed"      The Full Moon over: the aura fizzles, at `calm` his colors go back, a Zzz over his head. Lines: `dazed`.
 *     ultimateWarn "check"      His moo at the king, for the warning.
 *     ultimate     "fullMoon"   The transformation, while he thinks: the moon swells, at `swap` his colors go gold and the aura flares on.
 *     ultimateHit  "flurry"     The five beams: at `beam1` to `beam5` (120 ms apart) one falls on each square, all hold together. Lines: `flurry`.
 *
 *   "Gardener" (Puddles, the hippo gardener)
 *     power        "plant"      One seed tossed (every 30 s of real time), where he stands, never a power moment of its own: at `toss`
 *                               the seed leaves his hand (`seedFly` to a square, then `seedPlop`). `plantMany`, the same for the opening's
 *                               five. Lines: `plant` (now and then), `plantMany`.
 *     ultimateWarn "check"      His hose at the board, for the warning.
 *     ultimate     "water"      The watering: he hauls the hose out (`tug`), at `spray` the water starts and the `waterSweep` crosses the
 *                               board (`sweep`), each seed's square sprouting (`gardenPlant` sprout) as the front reaches it; then each
 *                               outcome plays from its sprout in turn: a killer plant `kill` (the piece off at `snap`), a grown piece
 *                               `bud` / `budQueen` (the piece on at `pop`), a plain plant `grow` then `green`, nothing `wilt`.
 *     ultimateHit  "cheer"      His reaction: `cheer` (a piece grew), `bigCheer` (a queen), `shrug` (nothing came up). Lines: `cheer`,
 *                               `bigCheer`, `shrug`; a killer plant that ate his own piece: `ownEaten`.
 *
 *   Each moment's animation is in the kit (`BOSS_KITS[name].anims[power | ultimateWarn | ultimate]`), its lines
 *   are `kit.lines.power / ultimateWarn / ultimate` (pick with `pickLine(kit, "power", key)` from boss-beats.ts,
 *   keyed by the moment so every player gets the same line), and its sounds fire from its frames' cues.
 *
 * EFFECTS, each a sprite whose frame is exactly the area it covers (one square, or the whole board), with its
 * animations in the order they play:
 *
 *   iceOverlay     square  freeze, frozen (loop), crack into thinning (loop: thin, dripping ice about to thaw),
 *                           thaw (ends empty). See-through: the piece shows under it.
 *   iceBolt        square  fly (loop). Points right: rotate it toward its target as it flies.
 *   blizzardSweep  board   sweep (one-shot, about 1.3 s, ends empty). Cloud and snow cross left to right.
 *   pieSplat       square  splat, pied (loop), fade (ends empty). On an empty square.
 *   pieFly         square  fly (loop). A pie tumbling; move it from the boss to the square.
 *   pieFreeze      square  heap, buried (loop), slide (ends empty): a piece his pie froze (its second splat), buried to
 *                           its waist in whipped cream with a cherry on top; as the freeze wears off it slides away.
 *   fireTile       square  ignite, stage1 (loop), spread2, stage2 (loop), spread3, stage3 (loop), burnOut (ends
 *                          empty); or fizzle (ends empty) when the king stands on it at the end. The stages read
 *                          on their own (a singe at the borders; more burn, flames up the sides; ablaze), with no
 *                          number: a piece stays visible on it at every stage.
 *   pieceBurn      square  p, n, b, r, q: the piece of that kind burning up (flames engulf it, `poof`: take the
 *                          real piece off, its charred shape crumbles to ash and embers, ends empty); burn: the same
 *                          without a shape.
 *   sparkFly       square  fly (loop). Grex's sparkler tumbling end over end; move it, no need to turn it.
 *   candleShot     square  fly (loop), pop (ends empty). A Roman candle rocket pointing up; move it up.
 *   fireballFall   square  fall (loop), land (ends on fireTile's stage1 look). Move the falling one down onto
 *                          the square, land it there, then carry on with fireTile stage1.
 *   candleShots    strip   left24 ... left0 (loops), 99 x 9: a row of the shots still up (lit rockets from
 *                          the left, then spent). Size its box to keep its shape (height = width x 9 / 99).
 *   fireShadow     square  grow1, shadow1 (loop), grow2, shadow2 (loop), grow3, shadow3 (loop): the shadow of a
 *                          fireball coming down on the square, small 3 turns out, bigger, then the biggest (a
 *                          glow round it) the turn before it lands. See-through; draw it under the pieces.
 *   darkSquare     square  gather, dark (loop), thin (loop, its last turn), clear (ends empty). Hollow's dark over a
 *                          square: cloudy smoke, never a flat box, hiding the piece (its body covers 2 to 29 of the
 *                          square's 32 px, so the selection's green shows round it). Over the pieces, no taps.
 *   darkPour       square  fly (loop). The darkness in flight, pointing right: turn it toward its target.
 *   darkMiss       square  miss (ends empty): a red-violet slash, for a wrong tap or a wrong move into the dark.
 *   bulbStrand     strip   lit6 … lit0 (loops), out6 … out1 (a bulb going out, its `pop`; each ends on the next
 *                          lit<n>), relight (ends on lit6); 44 x 11, a phone's (its rage meter's 44 px, 1:1).
 *   bulbStrandWide strip   the same, 88 x 11: a computer's (its rage meter's 88 px, 1:1, in the 11 px under it).
 *   lifeStrand     strip   lit10 … lit0 (loops), out10 … out1 (a bulb going out, its `fizz`; each ends on the next
 *                          lit<n>): Boss alone's ten bulbs (Nov 5), 95 x 15 (height = width x 15 / 95).
 *   nightSquare    square  Lights out, a tile a square: dim1, dim2 (one-shots that hold), dim3<t>, night<t>
 *                          (loop), close<t>, dawn<t> (ends empty), found, shown (loop), answer, answered (loop),
 *                          where <t> is the square's tile (16 by where it is, light or dark). Use nightItems().
 *   nightLabel     square  a … h, 1 … 8: the night's coordinates, over the tiles (nightItems() places them).
 *   carrotPatch    square  plant (`thunk`; then planted), planted (loop), pull<W|B> (`pop`; ends on claimed<W|B>),
 *                          claimed<W|B> (loop: the dug hole and the side's token in the corner). Under the piece.
 *   carrotFly      square  fly (loop): a carrot tumbling, moved from Chub's paw to its square.
 *   carrotHit      square  hit<H|L><L|R> (ends empty, about 200 ms): a carrot bonking a king (Chub's attack on a king).
 *   carrotIcon     14 x 14 icon, slot: the dock's carrot count.
 *   ankusHit       square  hit<H|L><L|R> (ends empty, about 200 ms): a jab of Alfil's ankus landing on a king, high
 *                          or low, from the left or right edge: a gold spike and a burst of gold sparks.
 *   sawHit         square  hit<A|B><L|R> (ends empty, about 200 ms): a bite of Sawyer's saw on a king, high or a little
 *                          lower, from the left or right edge: a spark and a burst of sawdust flying up and away.
 *   chipHit        square  hit<U|S|X><L|R> (ends empty, about 200 ms): wood chips off a hit of Timber's on a king, from the
 *                          left or right edge: his hammer's whack on its head (up and out), a knock or his plank's bat at its
 *                          middle (sideways, on away from him), his plank's smash (a bigger burst of splinters).
 *   lassoHit       square  hit<H|L><L|R> (ends empty, about 200 ms): the crack of Wrangler's lasso's end on a king's
 *                          square, high or low, from the left or right edge: a white snap, gold rays, rope fibers.
 *   pieHit         square  hit<H|L><L|R> (ends empty, about 200 ms): a pie in a king's face, side on, at his head or a
 *                          little lower, from the left or right edge: it splats wide, cream flies on, then slides down.
 *   bonkHit        square  hit<H|L><L|R> (ends empty, about 200 ms): a bonk of Big Boy's lollipop on a king, on its head or
 *                          its chest, from the left or right edge: a white star with rainbow rays, candy-colored stars.
 *   frostHit       square  hit<H|L><L|R> (ends empty, about 200 ms): a jab of Ginger's frosted cane on a king, high or
 *                          low, from the left or right edge: a white puff and ice shards; it never covers the king.
 *   popHit         square  hit<H|L><L|R> (ends empty, about 200 ms): a fireball of Grex's Roman candle popping on a
 *                          king, high or low, from the left or right: a white flash and eight sparks bursting out.
 *   clawHit        square  hit<H|L><L|R> (ends empty, about 200 ms): a swipe of Dash's claws on a king, high or low, from
 *                          the left or right edge: three streaks raking down, white-hot, then his teal.
 *   zapHit, bumpHit, cutHit, pageHit  square  hit<H|L><L|R> (ends empty, about 200 ms): Chandy's round, Birdie's train's bump,
 *                          the Stranger's cut and the Hidden Boss's book slammed on a king, high or low, from the left or right edge
 *                          (effects/chandy.ts, birdie.ts, stranger.ts, recluse.ts).
 *   snowHit, crumbHit, hoofHit  square  hit<H|L><L|R> (ends empty, about 200 ms): the holiday dungeon's minions' hits on a king, high
 *                          or low, from the left or right edge: the little snowman's snowball bursting, the gingerbread man's tag in
 *                          a burst of crumbs, the little reindeer's gold spark (dungeon/holiday/effects.ts).
 *   bigSnowHit     square  hit<H|L><L|R> (ends empty, about 200 ms): the Abominable Snowman's big snowball bursting on a king, high
 *                          or low, from the left or right edge (dungeon/holiday/effects.ts).
 *   giftHit        square  hit<H|L><L|R> (ends empty, about 200 ms): a present from Santa's bag bursting open on a king, high or
 *                          low, from the left or right edge: green paper, gold ribbon, a white glint (dungeon/holiday/santa-effects.ts).
 *   lashHit        square  hit<F|B><L|R><c> (ends empty, about 200 ms): a lash of Hollow's strand landing on a king,
 *                          a forehand (high) or backhand (low, rising), from the left or right edge, in bulb color c.
 *   paintSplash    square  land<A|B|C> (a splash of paint lands over a piece: it spreads, `splat`; ends on hold's look),
 *                          hold<A|B|C> (loop, a gleam moving on it), fade<A|B|C> (it thins and dries away, ends empty). Three
 *                          shapes, in turn along a row of pawns. It covers the piece under it (a test measures that).
 *   paintDrip      square  drip (ends empty, 470 ms, `drip` on its first frame): the paint on a piece's square, its drips
 *                          running down; the piece shows through under it.
 *   brushStroke    square  stroke<C|N> (ends empty, 340 ms, `swoosh`): a swoosh of cream (C: white's color) or charcoal (N:
 *                          black's) paint across the square, bristle streaks in it, flecks flying.
 *   paintFly       square  fly (loop): a blob of paint wobbling; move it from his brush to the square.
 *   paintHit       square  hit<H|L><L|R> (ends empty, about 200 ms): a blob of paint splatting on a king's head (high) or a
 *                          little lower, from the left or right edge: it splats, runs and drips (Smudgy's attack on a king).
 *   moonbeam       strip   fall (220 ms, `beam`), hit (240 ms, `hit`: its shimmer), hold (loop: the stunned piece's glow, see-through),
 *                          fade (ends empty); 32 x 256, a column eight squares tall whose bottom square is the target (components/Moo.tsx).
 *   moonScorch     square  burn (220 ms), hold (loop), fade (ends empty): a crescent moon burned into the square, under the piece.
 *   moonHit        square  hit<H|L><L|R> (ends empty, about 200 ms): a small moonbeam landing on a king's head or a little lower,
 *                          from the left or right edge: a flash, a ring of sparkles (Moo's attack on a king).
 *   seedFly        square  fly (loop, 220 ms): a seed tumbling; the board moves it on an arc from his hand to a square (a CSS animation).
 *   seedPlop       square  plop (ends empty, 425 ms, `plop`): the seed lands in a puff of dirt, dips into the soil and is gone; nothing stays.
 *   waterSweep     board   sweep (420 ms, `spray`; ends on the sheen's first look), sheen (760 ms, ends empty): a pass of spray from the board's left edge to its right, the
 *                          lower rows leading, and a wet shine that thins away. See-through. Drawn coming from the left.
 *   gardenPlant    square  sprout (300 ms), then an outcome from it: grow, green (loop), toFall, fall (loop), toDrop, drop (loop), gone
 *                          (a plain plant, a state a turn); kill (870 ms, `snap` at 350: the piece off), bud / budQueen (550 / 630 ms,
 *                          `pop` at 270: the piece on), wilt (490 ms). Drawn over the piece on the square.
 *   waterHit       square  hit<H|L><L|R> (ends empty, about 200 ms): his jet landing on a king's head or a little lower, from the left or
 *                          right edge: a burst of water, drops, a splash (Puddles' attack on a king).
 *   balloonFly     square  fly<Piece> (loop, 480 ms): a finished balloon bobbing on its string; the board moves it on an arc from the pump in
 *                          the boss bar to its square (a CSS transform). Its color is one of the sprite's looks (BALLOON_COLORS).
 *   balloonLand    square  land<Piece> (ends empty, 790 ms; `thump` at 260, `poof` at 520: his real piece goes on under the puff): it drifts
 *                          down onto the square, squashes, bounces, and a puff of smoke turns it into his piece. Drawn over the square.
 *   hoopFly        square  fly (loop, 280 ms): a small burning hoop turning over; moved on an arc from his paw to its block.
 *   hoopRing       strip   land (330 ms: `whoosh`, `thump`, `flame`; ends on burn's first look), burn (loop: the crowd's first move), dying
 *                          (loop: its last), out (ends empty, 400 ms, `puff`): the ring of fire round a 2 x 2 block, HOOP_SIZE (96)
 *                          square, the block's four squares and HOOP_MARGIN (16) round them; the four squares inside stay clear.
 *   balloonHit     square  hit<H|L><L|R> (ends empty, about 200 ms): a balloon bonking on a king's head or a little lower, and popping
 *                          (Babur's attack on a king).
 *
 * Play them with <BossEffect> (components/BossEffect.tsx), which plays their sounds from the frames' cues, once,
 * through the mute switch; or render frames yourself with `renderFrame`. For many square effects at once (Grex's
 * burning tiles, a piece burning on one, fireballs landing), use <BoardEffects>: one canvas over the whole board, one
 * shared loop, only the squares that changed redrawn, so a dozen fires cost what one does. Move flying ones
 * (sparkFly, candleShot, fireballFall's fall) with a CSS transform, never by redrawing.
 */
import type { SoundName } from "../sound.ts";
import { CHANDY_DODGE_SOUNDS, CHANDY_SOUNDS } from "./chandy.ts";
import { EFFECT_SPRITES } from "./effects.ts";
import { STRANGER_FX_SOUNDS } from "./effects/stranger.ts";
import { animLength, cueAt, type Anim, type Character } from "./sprite.ts";

/** The power moments' animation names, every boss's. */
export const POWER_ANIMS = [
  "pieThrow",
  "funhouse",
  "freezeCast",
  "blizzard",
  "superFreeze",
  "ignite",
  "candleWarn",
  "romanCandle",
  "darkCast",
  "claimDark",
  "lightsOut",
  "lightsTest",
  "test3",
  "test4",
  "test5",
  "testFound",
  "testMiss",
  "lightsBack",
  "snack",
  "toss",
  "bigBounce",
  "wail",
  "rev",
  "sawDown",
  "leap",
  "boardSaw",
  "lasso",
  "taunt",
  "windup",
  "haul",
  "tusksCast",
  "tusksFuse",
  "mammothSlam",
  "leapfrog",
  "carrotPatch",
  "raceWon",
  "raceLost",
  "camouflage",
  "strike",
  "repaint",
  "hurt",
  "moonbeam",
  "fullMoon",
  "flurry",
  "dazed",
  "plant",
  "plantMany",
  "water",
  "cheer",
  "bigCheer",
  "shrug",
  "place",
  "hop",
  "wince",
  "hoops",
  // Bramble's: his wand dipped, a bubble blown, his honey thrown over the board, and the sniff before he goes wild.
  "dip",
  "blow",
  "sweep",
  "notice",
] as const;
export type PowerAnim = (typeof POWER_ANIMS)[number];

export interface PowerMoment {
  /** The boss's animation (in its kit's character). */
  anim: PowerAnim | "check" | "capture" | "idle";
  /** The frame cue that marks the moment's hit (the pie or bolt leaving, the board flipping, the storm bursting). */
  hit?: string;
  /** Played on the board, not in his usual spot. */
  onBoard?: boolean;
  /** The effects that follow, in order. */
  effects?: readonly EffectName[];
}

/**
 * A boss's power moments. `powerHit` and `ultimateHit` are for powers whose payoff lands later than the moment they
 * fire (Grex's tile burning a piece; his fireballs coming down).
 */
export interface BossPowerMoments {
  power: PowerMoment;
  powerHit?: PowerMoment;
  ultimateWarn: PowerMoment;
  ultimate: PowerMoment;
  ultimateHit?: PowerMoment;
  /** A boss's other moments (Hollow's intro, test, found, missed, lights back, bulbs), by name. */
  more?: Readonly<Record<string, PowerMoment>>;
}

export const POWER_MOMENTS: Record<string, BossPowerMoments> = {
  "Boingo the Clown": {
    power: { anim: "pieThrow", hit: "throw", effects: ["pieFly", "pieSplat", "pieFreeze"] },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "funhouse", hit: "flip", onBoard: true },
  },
  "Ginger": {
    power: { anim: "freezeCast", hit: "freeze", effects: ["iceBolt", "iceOverlay"] },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "blizzard", hit: "blizzard", effects: ["blizzardSweep", "iceOverlay"] },
    more: { superFreeze: { anim: "superFreeze", hit: "blast", effects: ["iceBolt", "superIce", "iceOverlay"] } },
  },
  "Jefferson": {
    power: { anim: "ignite", hit: "throw", effects: ["sparkFly", "fireTile"] },
    powerHit: { anim: "capture", effects: ["pieceBurn", "fireTile"] },
    ultimateWarn: { anim: "candleWarn", hit: "fizz" },
    ultimate: { anim: "romanCandle", hit: "launch", onBoard: true, effects: ["candleShot", "candleShots", "fireShadow"] },
    ultimateHit: { anim: "capture", effects: ["fireShadow", "fireballFall", "fireTile"] },
  },
  "Hollow": {
    power: { anim: "darkCast", hit: "cast", effects: ["darkPour", "darkSquare"] },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "lightsOut", hit: "smash3", onBoard: true, effects: ["nightSquare", "nightLabel"] },
    more: {
      claim: { anim: "claimDark", hit: "cast" },
      test: { anim: "lightsTest", onBoard: true },
      found: { anim: "testFound", onBoard: true, effects: ["nightSquare"] },
      missed: { anim: "testMiss", onBoard: true, effects: ["darkMiss"] },
      lightsBack: { anim: "lightsBack", hit: "relight", onBoard: true, effects: ["nightSquare"] },
      bulbs: { anim: "idle", effects: ["bulbStrand", "bulbStrandWide"] },
    },
  },
  "Big Boy": {
    power: { anim: "toss", hit: "toss", effects: ["blockFly", "toyBlock", "toyTower"] },
    ultimateWarn: { anim: "wail" },
    ultimate: { anim: "bigBounce", hit: "crash", onBoard: true, effects: ["bouncePuff", "bounceCrash"] },
    more: {
      snack: { anim: "snack", hit: "nom", onBoard: true },
    },
  },
  "Sawyer": {
    power: { anim: "sawDown", hit: "cut", effects: ["sawCut"] },
    ultimateWarn: { anim: "rev" },
    ultimate: { anim: "boardSaw", hit: "bigsaw", onBoard: true, effects: ["boardGap"] },
    more: {
      split: { anim: "sawDown", hit: "cut", onBoard: true, effects: ["sawCrack"] },
      // (The Saw Swap, Nov 20: his saw at the board's corner as the grooves run, the board saw's gap turned and halved.)
      sawSwap: { anim: "sawDown", hit: "cut", effects: ["boardGap"] },
      leap: { anim: "leap", hit: "hop", onBoard: true },
    },
  },
  "Wrangler": {
    power: { anim: "lasso", hit: "tug", onBoard: true },
    // (Every boss's moments name a warning; his ultimate has none now (Eric, Oct 13): his meter's line and ready loop
    // stand in, so this never plays.)
    ultimateWarn: { anim: "taunt" },
    ultimate: { anim: "windup", hit: "throw", onBoard: true },
    more: {
      pull: { anim: "lasso", hit: "tug", onBoard: true },
      haul: { anim: "haul", hit: "tug", onBoard: true },
      leap: { anim: "leap", hit: "hop", onBoard: true },
    },
  },
  "Chub & Chirp": {
    power: { anim: "leapfrog", hit: "takeoff" },
    // (A carrot pulled: the board pops it; he says his line where he stands.)
    powerHit: { anim: "idle", effects: ["carrotPatch"] },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "carrotPatch", hit: "toss1", effects: ["carrotFly", "carrotPatch"] },
    // (His spin: the race won or lost, then the reel; the prize pieces drop onto their squares.)
    ultimateHit: { anim: "raceWon" },
    more: { raceLost: { anim: "raceLost" } },
  },
  "Smudgy": {
    power: { anim: "camouflage", hit: "splash", effects: ["paintFly", "paintSplash"] },
    powerHit: { anim: "strike", hit: "drip", effects: ["paintDrip"] },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "repaint", hit: "stroke1", effects: ["brushStroke"] },
    // (The crowd takes the hidden rook: a drip on its square, his oof where he stands.)
    ultimateHit: { anim: "hurt", effects: ["paintDrip"] },
  },
  "Moo": {
    // The Moonbeam: he lifts his snout and moos; at `beam` the beam falls onto the piece (`moonbeam`), hits it and holds as the
    // stunned mark with the crescent burned into its square (`moonScorch`).
    power: { anim: "moonbeam", hit: "beam", effects: ["moonbeam", "moonScorch"] },
    // The daze after the Full Moon: the aura fizzles and at `calm` the colors go back.
    powerHit: { anim: "dazed", hit: "calm" },
    ultimateWarn: { anim: "check" },
    // The Full Moon: at `swap` the colors go gold and the aura flares on.
    ultimate: { anim: "fullMoon", hit: "swap" },
    // The flurry: at `beam1` to `beam5` a beam falls on each of five squares.
    ultimateHit: { anim: "flurry", hit: "beam1", effects: ["moonbeam", "moonScorch"] },
  },
  "Gardener": {
    // One seed (`plant`) or the opening's five (`plantMany`) tossed where he stands: at `toss` the seed leaves his hand and flies to a
    // square (`seedFly`), then plops into it (`seedPlop`).
    power: { anim: "plant", hit: "toss", effects: ["seedFly", "seedPlop"] },
    ultimateWarn: { anim: "check" },
    // The watering: at `spray` the water starts and the sweep crosses the board; each outcome grows from its sprout.
    ultimate: { anim: "water", hit: "spray", effects: ["waterSweep", "gardenPlant"] },
    // What came up: a cheer (a piece), a big cheer (a queen), a shrug (nothing).
    ultimateHit: { anim: "cheer" },
    more: { bigCheer: { anim: "bigCheer" }, shrug: { anim: "shrug" } },
  },
  "Tiger": {
    // A new balloon on the pump, at the start of his turn (components/Tiger.tsx): on a phone he hops along the bar to it (`hop`, the
    // airborne frame held) and back; `place` where he stands, at `touch` the limp balloon is on the nozzle (the pump's `put`).
    power: { anim: "place", hit: "touch" },
    ultimateWarn: { anim: "check" },
    // The hoops: at `throw1` to `throw3` a burning hoop leaves his paw (`hoopFly`) for its block, where its ring lands (`hoopRing`).
    ultimate: { anim: "hoops", hit: "throw1", effects: ["hoopFly", "hoopRing"] },
    // A balloon landed (`balloonFly` from the pump to its square, `balloonLand` there): a cheer; a real queen: a big cheer; a pop: a wince.
    ultimateHit: { anim: "cheer", effects: ["balloonFly", "balloonLand"] },
    more: { bigCheer: { anim: "bigCheer" }, wince: { anim: "wince" }, hop: { anim: "hop" } },
  },
  "Bramble": {
    // A bubble (components/Bramble.tsx): he dips his wand, then blows, and at `release` it leaves the ring.
    power: { anim: "blow", hit: "release", effects: ["honeyBorn", "honeyFly"] },
    ultimateWarn: { anim: "check" },
    // The comb: at `sweep` he throws his jar's honey over the board, and it runs out cell by cell.
    ultimate: { anim: "sweep", hit: "sweep", effects: ["honeyComb"] },
    // The bubble landed: a cheer; it popped: a wince. The catch: he sniffs (`notice`) as the net closes round the piece.
    ultimateHit: { anim: "cheer", effects: ["honeyPop", "honeyLand"] },
    more: { dip: { anim: "dip" }, wince: { anim: "wince" }, notice: { anim: "notice" } },
  },
  "Alfil": {
    power: { anim: "tusksCast", hit: "cast" },
    powerHit: { anim: "tusksFuse", hit: "flash" },
    ultimateWarn: { anim: "check" },
    ultimate: { anim: "mammothSlam", hit: "slam", effects: ["fireShadow"] },
    ultimateHit: { anim: "idle", effects: ["fireShadow"] },
  },
};

export type EffectName = keyof typeof EFFECT_SPRITES;
export const EFFECT_NAMES = Object.keys(EFFECT_SPRITES) as EffectName[];

export interface Effect {
  ch: Character;
  /** What its frame covers: one board square, the whole board, or a strip of its own size (keep its shape). */
  covers: "square" | "board" | "strip";
  /** Its animations: the one that starts it, the loop while it lasts, the one that ends it (ends on an empty frame). */
  start?: string;
  loop?: string;
  end?: string;
  /** An effect that escalates (the fire tile): each stage's loop, in order, and the one-shot that steps up into it. */
  stages?: readonly { loop: string; into?: string }[];
  /** Other endings, by what happened (the fire tile's `fizzle`, when the fireproof king stands on it). Each ends empty. */
  endings?: Readonly<Record<string, string>>;
  /** One animation per kind of piece (a piece burning up): its charred shape. */
  pieces?: Readonly<Record<"p" | "n" | "b" | "r" | "q", string>>;
  /** A count shown as one loop per number (the shots still up): `${prefix}${n}`, n from 0 to max. */
  counter?: { prefix: string; max: number };
  /** After its end, another effect carries on in the same place (a fireball's landing becomes a fire tile); its end's last frame is that one's first. */
  next?: { effect: EffectName; anim: string };
  /** Frame cues to sounds. */
  sounds: Record<string, SoundName>;
}

export const EFFECTS: Record<EffectName, Effect> = {
  iceOverlay: { ch: EFFECT_SPRITES.iceOverlay, covers: "square", start: "freeze", loop: "frozen", stages: [{ loop: "frozen" }, { loop: "thinning", into: "crack" }], end: "thaw", sounds: { crackle: "gingerCrackle" } },
  iceBolt: { ch: EFFECT_SPRITES.iceBolt, covers: "square", loop: "fly", sounds: {} },
  blizzardSweep: { ch: EFFECT_SPRITES.blizzardSweep, covers: "board", start: "sweep", sounds: { wind: "gingerWind" } },
  // (Ginger's Super Freeze, Nov 18: the 3 x 3 block, three squares a side, placed round its middle square.)
  superIce: { ch: EFFECT_SPRITES.superIce, covers: "strip", start: "grow", loop: "hold", end: "settle", sounds: { burst: "gingerBurst", crackle: "gingerCrackle" } },
  pieSplat: { ch: EFFECT_SPRITES.pieSplat, covers: "square", start: "splat", loop: "pied", end: "fade", sounds: { splat: "clownSplat" } },
  pieFly: { ch: EFFECT_SPRITES.pieFly, covers: "square", loop: "fly", sounds: {} },
  pieFreeze: { ch: EFFECT_SPRITES.pieFreeze, covers: "square", start: "heap", loop: "buried", end: "slide", sounds: { slide: "clownSlideDown" } },
  fireTile: {
    ch: EFFECT_SPRITES.fireTile,
    covers: "square",
    start: "ignite",
    loop: "stage1",
    end: "burnOut",
    stages: [{ loop: "stage1" }, { into: "spread2", loop: "stage2" }, { into: "spread3", loop: "stage3" }],
    endings: { fizzle: "fizzle" },
    sounds: { crackle: "grexCrackle", fizzle: "grexFizz" },
  },
  pieceBurn: { ch: EFFECT_SPRITES.pieceBurn, covers: "square", start: "burn", pieces: { p: "p", n: "n", b: "b", r: "r", q: "q" }, sounds: { poof: "grexPoof" } },
  sparkFly: { ch: EFFECT_SPRITES.sparkFly, covers: "square", loop: "fly", sounds: {} },
  candleShot: { ch: EFFECT_SPRITES.candleShot, covers: "square", loop: "fly", end: "pop", sounds: {} },
  fireballFall: { ch: EFFECT_SPRITES.fireballFall, covers: "square", loop: "fall", end: "land", next: { effect: "fireTile", anim: "stage1" }, sounds: { land: "grexPoof" } },
  candleShots: { ch: EFFECT_SPRITES.candleShots, covers: "strip", loop: "left24", counter: { prefix: "left", max: 24 }, sounds: {} },
  fireShadow: { ch: EFFECT_SPRITES.fireShadow, covers: "square", start: "grow1", loop: "shadow1", stages: [{ into: "grow1", loop: "shadow1" }, { into: "grow2", loop: "shadow2" }, { into: "grow3", loop: "shadow3" }], sounds: {} },
  darkSquare: { ch: EFFECT_SPRITES.darkSquare, covers: "square", start: "gather", loop: "dark", end: "clear", stages: [{ loop: "dark" }, { loop: "thin" }], sounds: { gather: "hollowWhisper", clear: "hollowWhisper" } },
  darkPour: { ch: EFFECT_SPRITES.darkPour, covers: "square", loop: "fly", sounds: {} },
  darkMiss: { ch: EFFECT_SPRITES.darkMiss, covers: "square", start: "miss", sounds: { miss: "hollowMiss" } },
  bulbStrand: { ch: EFFECT_SPRITES.bulbStrand, covers: "strip", loop: "lit6", counter: { prefix: "lit", max: 6 }, sounds: { pop: "hollowPop", relight: "hollowRelight" } },
  bulbStrandWide: { ch: EFFECT_SPRITES.bulbStrandWide, covers: "strip", loop: "lit6", counter: { prefix: "lit", max: 6 }, sounds: { pop: "hollowPop", relight: "hollowRelight" } },
  lifeStrand: { ch: EFFECT_SPRITES.lifeStrand, covers: "strip", loop: "lit10", counter: { prefix: "lit", max: 10 }, sounds: { fizz: "hollowFizz" } },
  nightSquare: { ch: EFFECT_SPRITES.nightSquare, covers: "square", loop: "night0D", end: "dawn0D", sounds: { found: "hollowFound", answer: "hollowWhisper" } },
  nightLabel: { ch: EFFECT_SPRITES.nightLabel, covers: "square", loop: "a", sounds: {} },
  lashHit: { ch: EFFECT_SPRITES.lashHit, covers: "square", start: "hitFL0", sounds: {} },
  toyBlock: { ch: EFFECT_SPRITES.toyBlock, covers: "square", start: "land1", loop: "sit1", end: "poof1", sounds: { clack: "bigboyClack", poof: "bigboyPoof" } },
  blockFly: { ch: EFFECT_SPRITES.blockFly, covers: "square", loop: "fly1", sounds: {} },
  // (Big Boy's tower, Nov 18, seen from above: three squares each way, its square in the middle.)
  toyTower: { ch: EFFECT_SPRITES.toyTower, covers: "strip", loop: "stand1", sounds: { clack: "bigboyClack", crash: "bigboyCrash" } },
  bouncePuff: { ch: EFFECT_SPRITES.bouncePuff, covers: "square", start: "puff", sounds: {} },
  bounceCrash: { ch: EFFECT_SPRITES.bounceCrash, covers: "board", start: "crash", sounds: {} },
  sawCut: { ch: EFFECT_SPRITES.sawCut, covers: "square", start: "openN", loop: "rawN", end: "healN", stages: [{ loop: "rawN" }, { into: "tape1N", loop: "taped1N" }, { into: "tape2N", loop: "taped2N" }], sounds: { tape: "sawyerTape" } },
  sawCrack: { ch: EFFECT_SPRITES.sawCrack, covers: "square", start: "crack", sounds: { crack: "sawyerCrack" } },
  boardGap: { ch: EFFECT_SPRITES.boardGap, covers: "strip", start: "run", loop: "gap", end: "close", sounds: { split: "sawyerCrack", rejoin: "sawyerRejoin" } },
  ankusHit: { ch: EFFECT_SPRITES.ankusHit, covers: "square", start: "hitHL", sounds: {} },
  sawHit: { ch: EFFECT_SPRITES.sawHit, covers: "square", start: "hitAL", sounds: {} },
  chipHit: { ch: EFFECT_SPRITES.chipHit, covers: "square", start: "hitUL", sounds: {} },
  flourHit: { ch: EFFECT_SPRITES.flourHit, covers: "square", start: "hitHL", sounds: {} },
  clawHit: { ch: EFFECT_SPRITES.clawHit, covers: "square", start: "hitHL", sounds: {} },
  zapHit: { ch: EFFECT_SPRITES.zapHit, covers: "square", start: "hitHL", sounds: {} },
  bumpHit: { ch: EFFECT_SPRITES.bumpHit, covers: "square", start: "hitHL", sounds: {} },
  cutHit: { ch: EFFECT_SPRITES.cutHit, covers: "square", start: "hitHL", sounds: {} },
  pageHit: { ch: EFFECT_SPRITES.pageHit, covers: "square", start: "hitHL", sounds: {} },
  snowHit: { ch: EFFECT_SPRITES.snowHit, covers: "square", start: "hitHL", sounds: {} },
  crumbHit: { ch: EFFECT_SPRITES.crumbHit, covers: "square", start: "hitHL", sounds: {} },
  hoofHit: { ch: EFFECT_SPRITES.hoofHit, covers: "square", start: "hitHL", sounds: {} },
  bigSnowHit: { ch: EFFECT_SPRITES.bigSnowHit, covers: "square", start: "hitHL", sounds: {} },
  giftHit: { ch: EFFECT_SPRITES.giftHit, covers: "square", start: "hitHL", sounds: {} },
  // Don Dough's dough on its square (components/Zebra.tsx): it lands (`land`), proofs as its kind (`p` … `q`, loops), rises into his
  // piece (`<k>Rise`) or is squashed (`<k>Squash`). Its sounds: the plop, the swell and the oven's pop, the splat.
  zebraDough: { ch: EFFECT_SPRITES.zebraDough, covers: "square", start: "land", loop: "p", sounds: { plop: "zebraPlop", rise: "zebraRise", pop: "zebraOvenPop", squash: "zebraSquash" } },
  // Gold Plate on his piece's square: the gilding (its chimes are his brush's `gild` cue: quiet here), the shine, the idle glint (no
  // sound: it repeats), a pawn's clink off it.
  goldFx: { ch: EFFECT_SPRITES.goldFx, covers: "square", start: "gild", loop: "glint", sounds: { gild: "zebraGild", shine: "zebraShine", glint: "zebraShine", clink: "zebraClink" } },
  lassoHit: { ch: EFFECT_SPRITES.lassoHit, covers: "square", start: "hitHL", sounds: {} },
  pieHit: { ch: EFFECT_SPRITES.pieHit, covers: "square", start: "hitHL", sounds: {} },
  pieFace: { ch: EFFECT_SPRITES.pieFace, covers: "square", start: "hitHL", sounds: { splat: "clownSplat" } },
  bonkHit: { ch: EFFECT_SPRITES.bonkHit, covers: "square", start: "hitHL", sounds: {} },
  frostHit: { ch: EFFECT_SPRITES.frostHit, covers: "square", start: "hitHL", sounds: {} },
  popHit: { ch: EFFECT_SPRITES.popHit, covers: "square", start: "hitHL", sounds: {} },
  // (In the cast its planting is quiet on the board, `quiet`: the thunk is his `plant<n>` cue's, so one plays, not two.)
  carrotPatch: { ch: EFFECT_SPRITES.carrotPatch, covers: "square", start: "plant", loop: "planted", sounds: { thunk: "hopperThunk", pop: "hopperPop" } },
  carrotFly: { ch: EFFECT_SPRITES.carrotFly, covers: "square", loop: "fly", sounds: {} },
  carrotHit: { ch: EFFECT_SPRITES.carrotHit, covers: "square", start: "hitHL", sounds: {} },
  carrotIcon: { ch: EFFECT_SPRITES.carrotIcon, covers: "strip", loop: "icon", sounds: {} },
  paintSplash: { ch: EFFECT_SPRITES.paintSplash, covers: "square", start: "landA", loop: "holdA", end: "fadeA", sounds: { splat: "smudgySplash" } },
  paintDrip: { ch: EFFECT_SPRITES.paintDrip, covers: "square", start: "drip", sounds: { drip: "smudgyDrip" } },
  brushStroke: { ch: EFFECT_SPRITES.brushStroke, covers: "square", start: "strokeC", sounds: { swoosh: "smudgySwish" } },
  paintFly: { ch: EFFECT_SPRITES.paintFly, covers: "square", loop: "fly", sounds: {} },
  paintHit: { ch: EFFECT_SPRITES.paintHit, covers: "square", start: "hitHL", sounds: {} },
  // The moonbeam, a column eight squares tall (its bottom square the target): falls, hits (its shimmer), holds as the stunned mark,
  // fades. Only the shimmer plays on the board (components/Moo.tsx): the whoosh is his `beam` cue's, the same instant, and the
  // flurry's five are quiet (the moon's `beam1` to `beam5` cues are their sound).
  moonbeam: { ch: EFFECT_SPRITES.moonbeam, covers: "strip", start: "fall", loop: "hold", end: "fade", sounds: { beam: "mooBeam", hit: "mooShimmer" } },
  // The crescent moon burned into the stunned piece's square, under the piece: burns in, holds, fades (drawn quiet: the beam's shimmer
  // is its sound).
  moonScorch: { ch: EFFECT_SPRITES.moonScorch, covers: "square", start: "burn", loop: "hold", end: "fade", sounds: { burn: "mooShimmer" } },
  moonHit: { ch: EFFECT_SPRITES.moonHit, covers: "square", start: "hitHL", sounds: {} },
  // A seed in flight (moved from his hand to a square), and landing: its plop is the one sound.
  seedFly: { ch: EFFECT_SPRITES.seedFly, covers: "square", loop: "fly", sounds: {} },
  seedPlop: { ch: EFFECT_SPRITES.seedPlop, covers: "square", start: "plop", sounds: { plop: "gardenerPlip" } },
  // The watering's sweep, then its sheen (the board names each: the sweep ends on the sheen's first look); its `spray` cue is the same instant as his own (`spray`, in the cast), so the board plays it `quiet` (BossEffect).
  waterSweep: { ch: EFFECT_SPRITES.waterSweep, covers: "board", end: "sheen", sounds: { spray: "gardenerSpray" } },
  // A sprout and what it turns into (no `start` or `loop`: a sprout holds its last look until its outcome's turn, and the board names each animation and its `then`). Only the killer plant's snap and gulp and a bud's pop have sounds (the queen's pop is a chime of
  // its own, played by the moment: the same cue name), the wilt a sigh; the sprouts and the plain plants are quiet.
  gardenPlant: { ch: EFFECT_SPRITES.gardenPlant, covers: "square", end: "gone", sounds: { sprout: "gardenerRustle", grow: "gardenerRustle", rise: "gardenerRustle", open: "gardenerRustle", swell: "gardenerRustle", snap: "gardenerSnap", gulp: "gardenerGulp", pop: "gardenerPop", wilt: "gardenerWilt" } },
  waterHit: { ch: EFFECT_SPRITES.waterHit, covers: "square", start: "hitHL", sounds: {} },
  // Babur's balloon in flight (the board names its piece's animation and color), and landing: its thump and its puff of smoke.
  balloonFly: { ch: EFFECT_SPRITES.balloonFly, covers: "square", loop: "flyPawn", sounds: {} },
  balloonLand: { ch: EFFECT_SPRITES.balloonLand, covers: "square", start: "landPawn", sounds: { thump: "tigerThump", poof: "tigerPoof" } },
  // A hoop in flight (his `throwN` cue is its whoosh), and its ring: the landing's whoosh and thump are quiet beside the flame's
  // whoosh and crackle (one a hoop); the smoke as it goes out is a soft poof.
  hoopFly: { ch: EFFECT_SPRITES.hoopFly, covers: "square", loop: "fly", sounds: {} },
  hoopRing: { ch: EFFECT_SPRITES.hoopRing, covers: "strip", start: "land", loop: "burn", end: "out", sounds: { whoosh: "tigerWhoosh", thump: "tigerThump", flame: "tigerFlame", puff: "tigerPoof" } },
  balloonHit: { ch: EFFECT_SPRITES.balloonHit, covers: "square", start: "hitHL", sounds: {} },
  // Bramble's bubble (the board names its piece's animation): let go of the ring, afloat, popped or landed; his attack's splat.
  honeyBorn: { ch: EFFECT_SPRITES.honeyBorn, covers: "strip", end: "bornPawn", next: { effect: "honeyFly", anim: "flyPawn" }, sounds: { born: "brambleWobble" } },
  honeyFly: { ch: EFFECT_SPRITES.honeyFly, covers: "strip", loop: "flyPawn", sounds: { drip: "brambleDrip" } },
  honeyPop: { ch: EFFECT_SPRITES.honeyPop, covers: "strip", start: "popPawn", sounds: { pop: "bramblePop" } },
  honeyLand: { ch: EFFECT_SPRITES.honeyLand, covers: "strip", start: "landPawn", sounds: { land: "brambleLanding", run: "brambleRun" } },
  // His comb, a cell a square under the pieces (all but one drawn quiet: `spread` and `dry` are one sound for the whole of it), the net
  // as it pulls in, and the lump round the piece caught.
  honeyComb: { ch: EFFECT_SPRITES.honeyComb, covers: "square", start: "spread15", loop: "hold15", end: "dry15", sounds: { spread: "brambleComb", dry: "brambleDry", wipe: "brambleRun" } },
  honeyNet: { ch: EFFECT_SPRITES.honeyNet, covers: "board", start: "net33", sounds: { net: "brambleNet" } },
  honeyLump: { ch: EFFECT_SPRITES.honeyLump, covers: "strip", start: "seal", loop: "held", end: "torn", sounds: { seal: "brambleSplat", torn: "brambleSplat" } },
  honeyHit: { ch: EFFECT_SPRITES.honeyHit, covers: "square", start: "hitHL", sounds: {} },
  // Folio's (Oct 27): its ink mark and the attack's line under the piece, its paper over a folded one, the crease and the pencil
  // line warning of it, Revision's strike-through, the ink on a king (effects/folio.ts).
  inkMark: { ch: EFFECT_SPRITES.inkMark, covers: "square", start: "blot", loop: "mark", end: "fade", sounds: { ink: "folioScratch" } },
  inkLine: { ch: EFFECT_SPRITES.inkLine, covers: "square", loop: "h", sounds: {} },
  foldPaper: { ch: EFFECT_SPRITES.foldPaper, covers: "square", start: "fold", loop: "folded", end: "unfold", sounds: { fold: "folioFold", unfold: "folioUnfold" } },
  creaseEdge: { ch: EFFECT_SPRITES.creaseEdge, covers: "square", start: "inE", loop: "heldE", end: "outE", sounds: { crease: "folioFold", unfold: "folioUnfold" } },
  creasePencil: { ch: EFFECT_SPRITES.creasePencil, covers: "square", loop: "E", sounds: {} },
  inkStrike: { ch: EFFECT_SPRITES.inkStrike, covers: "square", start: "strike", loop: "struck", sounds: { strike: "folioScratch" } },
  inkHit: { ch: EFFECT_SPRITES.inkHit, covers: "square", start: "hitHL", sounds: {} },
  // Chandy's (effects/chandy.ts): his own sounds (chandy.ts CHANDY_SOUNDS, CHANDY_CUES; chandy-sounds.ts). The beam's squares pick
  // their loop by name (row, col, cross); Dodge's lines play `flash`, then the beam (`travel`, `hold`, `fade`); its hits on your king
  // `crack`, `kill`, `shatter` (his Dodge sounds: CHANDY_DODGE_SOUNDS).
  chandyCrosshair: { ch: EFFECT_SPRITES.chandyCrosshair, covers: "square", start: "lock", loop: "held3", stages: [{ loop: "held3" }, { loop: "held2" }, { loop: "held1" }], end: "drop", sounds: CHANDY_SOUNDS },
  chandyScatter: { ch: EFFECT_SPRITES.chandyScatter, covers: "square", start: "land", loop: "held", end: "fade", sounds: CHANDY_SOUNDS },
  chandyScatterBurst: { ch: EFFECT_SPRITES.chandyScatterBurst, covers: "square", start: "burst", sounds: CHANDY_SOUNDS },
  chandyBeam: { ch: EFFECT_SPRITES.chandyBeam, covers: "square", start: "rowIn", loop: "row", end: "rowOut", sounds: CHANDY_SOUNDS },
  chandyShield: { ch: EFFECT_SPRITES.chandyShield, covers: "square", start: "up", loop: "held", end: "pop", sounds: CHANDY_SOUNDS },
  chandyDizzy: { ch: EFFECT_SPRITES.chandyDizzy, covers: "square", start: "hit", loop: "dizzy", end: "clear", sounds: CHANDY_SOUNDS },
  chandyQueenAim: { ch: EFFECT_SPRITES.chandyQueenAim, covers: "square", start: "on", loop: "aim", end: "fade", sounds: CHANDY_SOUNDS },
  chandyRound: { ch: EFFECT_SPRITES.chandyRound, covers: "square", start: "pass", sounds: CHANDY_SOUNDS },
  chandyShatter: { ch: EFFECT_SPRITES.chandyShatter, covers: "square", start: "shatter", sounds: CHANDY_SOUNDS },
  chandyDodgeRow: { ch: EFFECT_SPRITES.chandyDodgeRow, covers: "square", start: "travel", loop: "hold", end: "fade", sounds: CHANDY_DODGE_SOUNDS },
  chandyDodgeCol: { ch: EFFECT_SPRITES.chandyDodgeCol, covers: "square", start: "travel", loop: "hold", end: "fade", sounds: CHANDY_DODGE_SOUNDS },
  chandyDodgeKing: { ch: EFFECT_SPRITES.chandyDodgeKing, covers: "square", start: "crack", end: "shatter11", sounds: CHANDY_DODGE_SOUNDS },
  // Birdie's (effects/birdie.ts; his own sounds, birdie-sounds.ts): the crossing lights with a ding and flashes while the warning stands;
  // the smash on the piece his train reaches.
  birdieCrossing: { ch: EFFECT_SPRITES.birdieCrossing, covers: "square", start: "on", loop: "crossing", end: "off", sounds: { ding: "birdieBell" } },
  birdieSmash: { ch: EFFECT_SPRITES.birdieSmash, covers: "square", start: "smash", sounds: { smash: "birdieSmash" } },
  // The Stranger's square (effects/stranger.ts; art first, his rules decide when it plays): struck and frozen, then cracking into a
  // burning tile, burning out.
  strangerSquare: {
    ch: EFFECT_SPRITES.strangerSquare,
    covers: "square",
    start: "strike",
    loop: "frozen",
    stages: [{ loop: "frozen" }, { loop: "burn", into: "ignite" }],
    end: "burnOut",
    sounds: STRANGER_FX_SOUNDS,
  },
};

// ---------------- Big Boy's toy block, for the board ----------------

/**
 * A toy block's look on its square: landing (then sitting), sitting, or going (ends empty). `n` is its number (1 to 10): a scattered
 * block is the tower's block n (its color and number), as the tower drew it.
 */
export function blockItem(square: string, state: "land" | "sit" | "poof", since: number, n: number): SquareItem {
  const b = Math.min(10, Math.max(1, Math.round(n)));
  if (state === "land") return { square, name: "toyBlock", anim: `land${b}`, then: `sit${b}`, since };
  return { square, name: "toyBlock", anim: `${state}${b}`, since };
}

// (animLength and cueAt are sprite.ts's: read without the bosses' effects. Re-exported here for the files that took them from here.)
export { animLength, cueAt } from "./sprite.ts";

// ---------------- Hollow's dark, for the board ----------------

/** One effect on a square of the board (the shape <BoardEffects> takes). */
export interface SquareItem {
  square: string;
  name: EffectName;
  anim?: string;
  then?: string;
  since: number;
  quiet?: boolean;
  /** BoardItem.whole: how late (ms) its first drawing may be and still play whole. */
  whole?: number;
}

/** A dark square's look: forming (gather, then dark), dark, thinning (its last turn), or clearing (ends empty). */
export function darkItem(square: string, state: "new" | "dark" | "thin" | "clear", since: number): SquareItem {
  if (state === "new") return { square, name: "darkSquare", anim: "gather", then: "dark", since };
  if (state === "clear") return { square, name: "darkSquare", anim: "clear", since };
  return { square, name: "darkSquare", anim: state, since };
}

const FILES = "abcdefgh";
/** A square's column and row on screen (0 at the top left) for a board shown this way up. */
const onScreen = (square: string, orientation: "white" | "black") => {
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  return { col: orientation === "white" ? f : 7 - f, row: orientation === "white" ? 7 - r : r };
};
const squareOn = (col: number, row: number, orientation: "white" | "black") =>
  orientation === "white" ? `${FILES[col]}${8 - row}` : `${FILES[7 - col]}${row + 1}`;
/** A square's night tile: one of 16 by where it is on screen (the smoke drifts across them as one), light or dark. */
const tileOf = (col: number, row: number, square: string) => `${(col % 4) + 4 * (row % 4)}${(square.charCodeAt(0) - 97 + Number(square[1]) - 1) % 2 ? "L" : "D"}`;

export interface NightState {
  orientation: "white" | "black";
  /**
   * Where Lights out is: "dim1", "dim2" (after the first and second smash: darker, the pieces still show), "dim3" (the
   * last smash: into night), "night" (the test), "dawn" (the lights coming back).
   */
  step: "dim1" | "dim2" | "dim3" | "night" | "dawn";
  /** When the step began (Date.now() time, from the shared state). */
  since: number;
  now: number;
  /** Squares showing their piece in the night: found (a violet flash) or an answer at a round's end (gold). */
  shown?: readonly { square: string; at: number; kind: "found" | "answer" }[];
  /** Squares the night closes over again (after showing), from when. */
  closing?: readonly { square: string; at: number }[];
  /** At dawn, the light spreads from this square (his spot) out across the board, `dawnStagger` ms a square. */
  from?: string;
}
export const DAWN_STAGGER = 55;

/**
 * Every square's item for Lights out on the shared board canvas: the dim, the night (each square its tile, so the smoke
 * drifts across the board as one), the coordinates over it (ranks down the left, files along the bottom), squares
 * showing their piece, closing again, and the dawn spreading out. Only one item plays a sound at a time.
 */
export function nightItems(s: NightState): SquareItem[] {
  const out: SquareItem[] = [];
  const shown = new Map((s.shown ?? []).map((x) => [x.square, x]));
  const closing = new Map((s.closing ?? []).map((x) => [x.square, x]));
  const from = s.from ? onScreen(s.from, s.orientation) : { col: 3.5, row: 3.5 };
  let answered = false;
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const square = squareOn(col, row, s.orientation);
      const t = tileOf(col, row, square);
      const dark = s.step === "dim3" || s.step === "night" || s.step === "dawn";
      const sh = shown.get(square);
      const cl = closing.get(square);
      if (s.step === "dim1" || s.step === "dim2") out.push({ square, name: "nightSquare", anim: s.step, since: s.since });
      else if (s.step === "dawn") {
        const at = s.since + Math.round(Math.hypot(col - from.col, row - from.row) * DAWN_STAGGER);
        out.push(s.now < at ? { square, name: "nightSquare", anim: `night${t}`, since: 0 } : { square, name: "nightSquare", anim: `dawn${t}`, since: at });
        if (s.now >= at + 200) continue;
      } else {
        if (cl && s.now >= cl.at) out.push({ square, name: "nightSquare", anim: `close${t}`, then: `night${t}`, since: cl.at });
        else if (sh && s.now >= sh.at) {
          const found = sh.kind === "found";
          out.push({ square, name: "nightSquare", anim: found ? "found" : "answer", then: found ? "shown" : "answered", since: sh.at, quiet: !found && answered });
          if (!found) answered = true;
        } else if (s.step === "dim3") out.push({ square, name: "nightSquare", anim: `dim3${t}`, then: `night${t}`, since: s.since });
        else out.push({ square, name: "nightSquare", anim: `night${t}`, since: 0 });
      }
      if (!dark) continue;
      // The coordinates, over the night: ranks in the left column, files along the bottom row.
      if (col === 0) out.push({ square, name: "nightLabel", anim: square[1]!, since: 0 });
      if (row === 7) out.push({ square, name: "nightLabel", anim: square[0]!, since: 0 });
    }
  return out;
}

/**
 * The night's frames in the order Lights out needs them, for prewarm() (components/BossEffect.tsx) from the moment he
 * drops in: the dims, every tile's first look (all show at the last smash), then each frame of their loop.
 */
export function nightWarmList(): [string, number][] {
  const anims = Object.keys(EFFECT_SPRITES.nightSquare.anims);
  const tiles = anims.filter((a) => a.startsWith("night"));
  const out: [string, number][] = [];
  for (const a of ["dim1", "dim2"]) EFFECT_SPRITES.nightSquare.anims[a]!.frames.forEach((_, i) => out.push([a, i]));
  for (const a of anims.filter((x) => x.startsWith("dim3"))) out.push([a, 0]);
  for (let f = 1; f < 8; f++) for (const a of tiles) out.push([a, f]);
  return out;
}

/** When Lights out's three smashes land, in ms from the start of `lightsOut` (dim the board a step at each). */
export function lightsOutSmashes(a: Anim): number[] {
  return ["smash1", "smash2", "smash3"].map((c) => cueAt(a, c) ?? 0);
}

/**
 * Where he goes for Lights out on a phone or an upright tablet (a computer's plays it where he stands: LightsOut.tsx), as his box's
 * styles: centered above the board, his feet on its top edge, so he never covers a square during the test. 36% of the board wide, and
 * never bigger than in his bar (`barScale` px a frame pixel), which is as tall as he is: sized by a tablet's board alone he was twice
 * his size, his head off the window (Dec 23).
 */
export function lightsOutSpot(ch: Character, barScale = 1): Record<"left" | "top" | "width" | "aspectRatio" | "translate", string> {
  return { left: "50%", top: "0", width: `min(36%, ${ch.w * barScale}px)`, aspectRatio: `${ch.w} / ${ch.h}`, translate: `${(-100 * ch.foot[0]) / ch.w}% ${(-100 * ch.foot[1]) / ch.h}%` };
}

// ---------------- A boss's attack on a king, for the board ----------------

/** Hollow's i-th lash landing on the king's square, from his side (`from`: he stands to its left or right). */
export function lashItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "lashHit", anim: `hit${i % 2 ? "B" : "F"}${from}${i % 3}`, since };
}

/** Alfil's i-th jab of his ankus landing on the king's square (high, then low, in turn), from his side. */
export function ankusItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "ankusHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Sawyer's i-th bite of his saw on the king's square (high, then a little lower, in turn), from his side. */
export function sawItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "sawHit", anim: `hit${i % 2 ? "B" : "A"}${from}`, since };
}

/**
 * Timber's i-th hit on the king's square (his attack's ten, KING_ATTACK's lashes), from his side: his hammer's whacks (the even
 * ones of the first eight) and knocks (the odd ones) in turn, then his plank's bat (the ninth) and its smash (the last).
 */
export function chipItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  const kind = i >= 9 ? "X" : i === 8 || i % 2 ? "S" : "U";
  return { square, name: "chipHit", anim: `hit${kind}${from}`, since };
}

/** Dash's i-th swipe of his claws on the king's square (at its head, then its chest, in turn), from his side. */
export function clawItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "clawHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Don Dough's i-th shot of his bread rifle on the king's square (at its head, then its chest, in turn), from his side. */
export function flourItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "flourHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Wrangler's i-th crack of his lasso on the king's square (high, then low, in turn), from his side. */
export function lassoItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "lassoHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Chandy's i-th shot of his rifle on the king's square (at its head, then its chest, in turn), from his side. */
export function zapItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "zapHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Birdie's i-th bump of his train's nose on the king's square (high, then low, in turn), from his side. */
export function bumpItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "bumpHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** The Hidden Boss's i-th slam of his book on the king's square (at its head, then its chest, in turn), from his side. */
export function pageItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "pageHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** The Stranger's i-th cut on the king's square (his cross-slash, then his sweep, in turn), from his side. */
export function cutItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "cutHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Boingo's i-th pie in the king's face (at his head, then a little lower, in turn), from his side. */
export function pieItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "pieHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Big Boy's i-th bonk of his lollipop on the king's square (overhead on its head, then sideways at its chest, in turn), from his side. */
export function bonkItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "bonkHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Ginger's i-th jab of his frosted cane on the king's square (high, then low, in turn), from his side. */
export function frostItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "frostHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Grex's i-th fireball popping on the king's square (at its head, then its chest, in turn), from his side. */
export function popItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "popHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Chub's i-th carrot bonking the king (high, then a little lower, in turn), from his side. */
export function carrotItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "carrotHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Moo's i-th little moonbeam landing on the king's square (on its head, then a little lower, in turn), from his side. */
export function moonItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "moonHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Puddles' i-th jet of water landing on the king's square (on its head, then a little lower, in turn), from his side. */
export function waterItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "waterHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Babur's i-th balloon bonking on the king's square (on its head, then a little lower, in turn), from his side, and popping. */
export function balloonItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "balloonHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Bramble's i-th swing of his sticky wand on the king's square (at its head, then a little lower, in turn), from his side. */
export function honeyItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "honeyHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Folio's i-th flick of ink splashing on the king's square (on its head, then a little lower, in turn), from its side. */
export function inkItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "inkHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

/** Smudgy's i-th blob of paint splatting on the king's square (on its head, then a little lower, in turn), from his side. */
export function paintItem(square: string, i: number, from: "L" | "R", since: number): SquareItem {
  return { square, name: "paintHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since };
}

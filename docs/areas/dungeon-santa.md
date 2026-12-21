# Santa, the holiday dungeon's boss

Lane: the director. This page is Santa himself: who he is on the roster, how his match plays today and where his art and lines
are. The maze and the moment his match starts are the token maze's (`docs/areas/dungeon-tokens.md`); the minions are
[dungeon-minions.md](dungeon-minions.md). What was decided:
[2026-12-18-dungeon-santa-character.md](../decisions/2026-12-18-dungeon-santa-character.md),
[2026-12-18-dungeon-santa-missing-piece.md](../decisions/2026-12-18-dungeon-santa-missing-piece.md),
[2026-12-20-santa-missing-square.md](../decisions/2026-12-20-santa-missing-square.md),
[2026-12-18-dungeon-santa-naughty-nice.md](../decisions/2026-12-18-dungeon-santa-naughty-nice.md) and
[2026-12-18-dungeon-santa-sleigh-ride.md](../decisions/2026-12-18-dungeon-santa-sleigh-ride.md).

## How it works today

- **On the roster he is his dungeon's own boss.** His entry (`packages/core/src/boss.ts`, id `santa`) has his two powers
  (`naughtynice`, `sleighride`) and `dungeon: true` in place of a minion's flag: no menu (but Boss Battle's card, below), no random pick, no tower floor, no
  token, no dice face. `chooseBoss` returns him when a match asks for him by id. Since Dec 21 he's also `unlock: "dungeon"`: a card on
  the Boss Battle select, dark until his refereed match is won, then an ordinary boss there, solo and online, with no crate
  ([santa-match.md](santa-match.md), "Santa in Boss Battle").
- **Naughty and nice** (Eric's brief, Dec 17). Two of his pawns wear hats from the first position: a black Santa cap on his
  naughty pawn, a red Santa hat on his nice pawn, each with a little face. They're on from his intro's first frame, through
  his card, his missing piece's scene and START! (`santaIntroDecor`, `screens/Boss.tsx` `introHats`), each following its pawn
  through an opening's replay (`hatSquareAt`). The rules pick the two at random from his pawns after
  his missing piece (`hatPick`, from the battle's seed), so the pawn that power took is never one. While his naughty pawn is on
  the board you can't capture his nice pawn: the capture is off your allowed moves (a board-layer mark from `hatMarks`, as Don
  Dough's gold is), and the dock says "Take the naughty pawn first." (`REFUSED.nice`). En passant counts as a capture. The rule
  lifts on a turn it would leave you no move at all, as every board-layer rule does. A hat follows its pawn (`hatsAfter`), is gone
  when the pawn is taken, and comes off a pawn that promotes (the director's call): a promoted naughty pawn counts as gone, and a
  promoted nice pawn can be captured.
- **How he plays the two pawns** (`hatSteer`, through `bossMoveFrom`'s `hats`). From the lines his search already scored: if his
  pick would leave the naughty pawn attacked and undefended, he plays the best line within `guardMargin` (1 pawn) that leaves it
  safe; otherwise he plays a move of his nice pawn when one is within `pushMargin` (0.4 pawn) of his best and doesn't cost the
  guard. Never a line that walks into a mate. The numbers are `BOSS_POWERS.santa` (`packages/core/src/settings.ts`). Solo, the
  runner passes `bossHats()`; online, the server's boss request carries the same hats (`hats`), so the host's move is steered the
  same way. An older app ignores the field and plays him unsteered.
- **His ultimate, the Ultimate Sleigh Ride** (Eric's brief, Dec 17; the two reindeer and the reins are Eric's, Dec 18). His
  rage meter fills as every boss's does, and its warning comes a turn ahead. At the start of his turn, after your move and
  before his, two of his pawns and one more piece of his ride to empty squares in your half. Never his king, and never his
  naughty or his nice pawn (`rideStay`; the director's review, Dec 19: the engine scores plain chess, so a shielded nice pawn
  set down deep in your half is an edge the search can't see). A pawn lands on his fifth rank, or his sixth one time in
  four. Each rider lands on a quiet square: it isn't simply taken there, and it attacks nothing it would simply take.
- **How the ride is picked** (`rideCandidates`, `pickRide`, `rideFrom`). The rules build 48 rides from the battle's seed, the
  same list on every device. The engine glances at each and looks properly at the four nearest the target. The pick is the ride
  whose gain for him is nearest 100 centipawns inside the band of 60 to 150 (`BOSS_POWERS.santa.rideBand`, **the number to
  tune**). With none in the band it takes the nearest below, down to a ride that costs him 60. His edge after it never passes
  250, or his edge before plus 60 when he was already ahead. When the engine has looked and no ride is small enough, nobody
  rides and the sleigh crosses empty. With no engine answer at all, the riders each hop one rank forward. The ride is not a
  move, and nothing is scored for it. Online, the host's pick is applied as Big Boy's bounce is (`sleigh` in the protocol).
- **The ride on screen** (`dungeon/holiday/SantaSleigh.tsx`, on `SLEIGH_RIDE`'s clock, 6.7 s). After its banner his two
  reindeer pull the empty sleigh in from the left along his side of the board and stop. He settles into his seat from just
  above it and takes the reins, and says his line. His pose there has no legs, so he starts low enough that his bottom stays
  behind the sleigh's near side (`ss-board`). His riders hop on one after another. A hop meets its seat with the rider
  standing on the rim (`seatInAir`, `RIG.sunk`), because a rider in the air is drawn over the near side that hides a seated
  rider's foot. The team gallops off the right edge and comes back in from the left a
  row lower, and the riders drop off onto their new squares as the sleigh glides by, the leftmost square first. A rider dropping
  off is drawn between the rig's two halves (`ss-rig` with the far side, the seats and Santa, then `ss-near` with the near side,
  the team and the reins, two boxes in one place under one animation), so it leaves its seat behind the near side and shows
  again below the runners. A rider hopping on is over both. Then he is back
  in his spot and plays his move. The board under it shows the position before the ride, less each rider from the beat it hops,
  plus each on its new square once it lands (`rideBoard`). The dock says "They moved." from the first rider's landing, or
  "Nobody rode." once an empty sleigh has gone, and nothing before that (`dock(m, t)` takes the moment's own clock from
  `Boss.tsx`). Both are short enough for the
  dock's one line beside his name on a phone: at 320 px the dock is 160 px wide and leaves 98 px beside his name, measured in a
  browser on the PR ("His riders moved." needed 109).
- **This sleigh is not the town's ride.** `components/rides/santas-sleigh.tsx` is the town's Santa's Sleigh, another drawing
  for another place. The dungeon's sleigh, its two dark-nosed reindeer and the reins are their own drawings here.
- **The God King's Last Stand** sits out a turn on which his hats take a move of yours away, as for every boss that limits a
  turn (`boardAltered`), and comes as ever on any other turn.
- **His missing piece** (Eric's brief, Dec 17; the square is Eric's call of Dec 20). His match starts from the first move with one of
  his own pawns gone, a random one, and a random knight or bishop of his on that pawn's own square. The rules pick both before the
  first move (`packages/chess/src/bosses/santa.ts`, `missingPiece`, from his opening's `setUp`), from the battle's seed, so the server
  and a solo match agree. The square passes the guards a dropped piece passes (`landRefused`, `hoopsGuard`): neither king is in check,
  neither side has a mate in one, the engine plays the position. Where a pawn's square fails them, the seed picks another of his pawns
  (from the starting position it never has to).
- **How it reaches the screen.** The pawn, the piece and the square travel as `NetBoss.missing`; his hats' two squares travel in
  the view's `powers.santa` (`NetBossPowers.santa`). The intro is longer by the scene (`openingSceneMs`, the fourth argument of `bossIntroTimeline`, on
  the solo clock, the server's and the screen's), 5.5 s.
- **The scene** (`dungeon/holiday/SantaMissing.tsx`, on `SANTA_MISSING`'s clock), after his card and before "START!". First, for
  1.85 s, nothing happens but this: the board shows the pawn's square empty, with nothing drawn on it (Eric, Dec 20: "There should be just no
  piece there until he throws a piece on"; an amber mark and a faint breathing pawn there read as a flashing piece), and he looks one way and the other and asks where his piece went. Then he swings his
  bag round, reaches in, holds the piece up and throws it (with reduced motion, no spin or swell and no slide as he steps back); it flies from his raised mitten to that square (`SANTA_HELD`, measured on
  his figure where it stands as the throw starts), and the board shows the piece; he says it looks right to him. A match
  joined with no intro shows the position as it is.
- **Nothing of his covers the board in the scene** (Eric, Dec 20). He plays it where he stands (`InPlace`, `pm-stay`), never stepped up
  onto the board as a cast stands a boss on a phone: that was what covered his back ranks in Eric's play. On a phone he stays in his bar.
  On a computer his bag swung round to his front reaches past his usual place, over the board's edge, so he steps back for the scene as
  far as his drawing in it needs (`stepBack`, `--sm-back`, measured once; 22 to 49 px at the key sizes), and in again after it. The thrown piece's animation is timed once, at its first draw (`Thrown`): the boss screen redraws every
  frame, and a delay worked out again each time would restart the lob (`e2e/santa.spec.ts` reads the delay every frame).
- **The token maze starts his match** (Dec 19): he stands at the end of its last stretch as its boss, his arrival plays and he says
  three lines of his own before the fight (`docs/areas/dungeon-tokens.md`, "Santa's arrival"). That fight is the server's refereed
  match, with the Claus Crate as its prize, whenever the server answers with one ([santa-match.md](santa-match.md)); otherwise it
  is a boss battle on the device, which wins no crate. An admin's test link also meets him:
  `?boss=santa` on Boss alone (`chosenBoss`).
- **His look** (Eric's still, Dec 18): huge and round in his red suit, a wide black belt whose gold buckle bears a plain black
  crown (only the crown's top, short and wide), green mittens, his bag over his shoulder, three-quarters toward our right.
- **His voice** (Eric, Dec 19: "the theme for him is kind of dark ... prepares you for more of like a serious fight"): cold,
  unhurried and sure of himself, in his match as in his arrival. He never laughs or wishes anyone a merry Christmas, and no line
  of his ends in an exclamation mark; his bag, his list and his sleigh are spoken of as threats (`santa-lines.ts`, held by
  `dungeon-santa.test.ts`). No line says nobody has beaten him: he can be met again. His figure matches (`characters/santa.ts`,
  poses `eyes: "cold"` and `mouth: "thin"`): narrowed eyes under lowered brows and a slow nod where a boss would laugh (as he
  comes in, when he's smug, on a capture, on a check, in his attack on a king), a thin closed smile where one would grin (as he
  wins, at the reins). **His weakening reads by his outline** (Dec 19, the director's browser check: his `hurt` and `rattled`
  differed from `idle` by a pixel or two, and at the dock's size nobody could tell he was losing). Hurt: knocked back and down,
  his eyes shut, his hat knocked askew, three drops of sweat off his brow, his bag slipping from his shoulder; its last frame
  straightens most of the way and stares. Rattled: slumped and leaned back from the board, his hat still askew, his bag low, his
  brows knit, the back of his near mitten to his brow, and two drops of sweat off his temple as he breathes fast. No wide eyes
  and no flailing: cold, never comic (poses `askew`, `sag`, `brows: "knit"`, `tilt`, `arm: "brow"`, `sweat`, `spray`). The lean,
  the mitten and the drops came with the second browser check (Dec 19), for the phone's bar, where he is about 90 px tall and the
  first set still read as his standing self: `tilt` leans all of him above his legs (his buckle's rows as one, so its crown
  keeps its shape; his legs and the bag behind him stay, so he reaches no farther than he does standing), and a drop is white,
  3 px by 5 and outlined. `dungeon-santa.test.ts` holds each frame of both at more than 500 pixels of his outline moved
  from his standing frame (his breathing moves 145, his slow nod 268; rattled now moves about 1,000), his eyes 4 px back from
  where they are standing, a mitten above his eyes when rattled, and his reach at rest inside his standing one. Each animation keeps its frame count and timing. The missing piece's scene keeps Eric's own words from
  the brief, which are lighter, and his open-mouthed look with them.
  Decision: `docs/decisions/2026-12-19-dungeon-santa-dark-lines.md`.
- **His attack on a king**: he drops in beside the king with his bag swung round to his front and throws a present from it on each
  of the ten beats (`KING_ATTACK`). Each bursts on the king's square (`giftHit`). He stands a square and a half off, and only the
  presents reach the king. His id is on `KING_ATTACKERS`, so the server waits for the attack at his mate.
- **His sounds** (Dec 21; `dungeon/holiday/santa-sounds.ts`, his own pack): `santaToll` once as he wins (`victory`, then its silent
  `victoryLoop`), `santaSlump` as he's beaten, `santaBells` on the select. No other frame has a cue.

## Files

- `packages/app/src/characters/santa.ts`: his figure (`SANTA`: `idle`, `entrance`, `thinking`, `move`, `capture`, `hurt`, `check`,
  `smug`, `rattled`, `defeat`, `victory`, `drive`), the part a portrait shows, and his attack (`SANTA_ATTACK`), all from one `draw(pose)`
  with the minions' small drawing kit (`dungeon/holiday/minions/kit.ts`).
- `packages/app/src/dungeon/holiday/santa-kit.ts`: his boss kit, spread into `BOSS_KITS` (`characters/kits.ts`).
- `packages/app/src/dungeon/holiday/santa-lines.ts`: three lines a moment, how often a moment speaks, his goodbyes, the
  scene's own lines (`SANTA_MISSING_LINES`: four questions, four verdicts, one of them in two parts), and what he says in the maze
  before his fight (`SANTA_ARRIVAL`).
- `packages/chess/src/bosses/santa.ts`: his rules (the opening above, his hats and how he plays them) and the scene's clock.
- `packages/app/src/dungeon/holiday/SantaHats.tsx` and `santa-hats.css`: the two hats, a board decor joined into `battleDecor`
  (`components/BossPowers.tsx`), each hat one small drawing inside its pawn's own element.
- `packages/app/src/dungeon/holiday/SantaMissing.tsx` and `santa-missing.css`: the scene. His bag animations are
  `missingKnight` and `missingBishop` in `characters/santa.ts`, their frames cut on the same clock.
- `SANTA_MAZE` in `santa.ts`: the same drawing for the maze (his bag set down, rows idle, draw with both arms out, and speak), baked by
  `scripts/bake-dungeon-santa.ts` into `dungeon/holiday/santa-maze.png` with the snow's stream (`santa-swirl.png`) and their numbers
  (`santa-maze-sheet.ts`). Run the bake after changing him; `packages/app/test/dungeon-santa-arrival.test.ts` fails until you do.
- `packages/app/src/dungeon/holiday/santa-effects.ts`: `giftHit`, listed in `characters/effects.ts` and `characters/power-art.ts`.
- `packages/app/src/dungeon/holiday/SantaSleigh.tsx` and `santa-sleigh.css`: the ride on the board, and `SANTA_UI`, his part
  in `components/BossPowers.tsx` (his moment, the board under it, the hats during it, what is drawn ahead).
- `packages/app/src/dungeon/holiday/santa-sleigh-art.ts`: the sleigh (its far side, its near side, the snow off its runners),
  the rig's measures (`RIG`) and the reins and traces (`REINS`). `santa-reindeer.ts`: the team (`TEAM`, standing and a
  three-frame gallop). His pose at the reins is `drive` in `characters/santa.ts`.

## What a frame costs

Nothing new. Every animation of his is made the first time a frame of it is read (`lazyAnim`) and kept, and a match draws him
through the same `BossCharacter` every boss uses. Nothing here runs per frame, and nothing is built again while a match or the
dungeon runs (docs/rules/eric.md, "Keep the frame rate"). His attack reuses his figure's own parts, and the board draws it ahead
once a battle (`prewarmKingAttack`), as for every boss.

The missing piece adds no per-frame work. The rules run once, before the first move. The two bag animations are his kit's, so the
battle draws them ahead with the rest. The flying piece is one element with the board's own piece art, moved by one CSS animation.
His hand and his step back are measured once each, as they first draw. The board's
position changes once, as the piece lands.

Naughty and nice adds no per-frame work either. The hats are two small still drawings inside their pawns' own elements, with no
animation and no timer. The decor's key is the two squares, so the board draws its pieces again only when a hat moves or comes
off. The rule is worked out from the two squares when a turn's allowed moves are, as every board layer's is. His steered move
reads the lines his search already scored and asks the engine for nothing more.

The Sleigh Ride. Its drawings are made once as his battle loads (`SANTA_UI.warm`) and drawn ahead once his figure is up
(`prewarmSleigh`), so its first frame draws nothing new. The sleigh, the team, the reins, Santa and his seated riders are one box
moved by one CSS animation a leg, on `translate`; a rider in the air is one element with its own. The screen draws every frame, so
the ride's whole picture is built once per beat (`stageOf`) and handed back unchanged in between, and each animation's delay is set
once (a delay set anew each frame retimes a running animation: `Birdie.tsx` `Timed`). While it plays, two small canvases change a
few times a second: the team's gallop and Santa's two-frame pose. The list of 48 rides is built once per ride (about 14 ms in
node), and the search runs in the engine's workers: about 1.7 s on one engine thread (measured in node) at the start of his
turn, before the ride's moment shows. The whole search, its proper look included, has one deadline: `rideTimeMs`, 4 s. Past
it nothing new is asked, a look still running isn't waited for, and the pick is the glance's. Online the lobby gives the host
that much on top of its usual 15 s for the step (`lobby.ts` `stepSearchMs`). Not measured in a browser yet: `e2e/perf.spec.ts` has its slow-phone check.

## Tests

- `packages/app/test/dungeon-santa.test.ts`: his roster entry, every animation, the crown on his buckle in every frame, his
  portrait, his lines, and his attack (the shared beats, his frame's edges, only his presents reach the king, his effect).
- `packages/core/test/minions.test.ts`: in no list, never random, met by id. His battles run with every boss-kit invariant in
  `packages/chess/test/boss-kit.test.ts`, and solo against online in `packages/server/test/boss-kit-parity.test.ts`.
- `packages/chess/test/santa-hats.test.ts`: which pawns get the hats (300 seeds), the hats following their pawns, the rule
  (captures, en passant, promotion, the lift), how he plays the two pawns, and whole battles against a crowd that hunts them.
- `packages/app/test/santa-hats.test.ts`: the hats' decor on the right pawns alone, its key, and the dock's line.
- `packages/chess/test/santa.test.ts`: the missing piece's rules over 400 seeds and both colors (one pawn gone, a knight or bishop
  on its own square, never a check or a mate in one, every pawn and both pieces), another pawn when the seed's pawn's square fails the
  guards, his battle's view and the intro's time.
- `packages/chess/test/santa-sleigh.test.ts`: who rides and where they land (both colors, many seeds), the pick against a
  scripted engine (the band, the nearest below, the cap, nobody rides, the hop), the hats riding, the step in a whole battle.
- `packages/server/test/santa-lobby.test.ts`: online, the ride's step is asked of the host with its candidates, and the lobby
  waits the ride's search time on top of its usual wait before his fallback, for the first host and the next.
- `packages/app/test/santa-sleigh.test.ts`: the sleigh's legs on the rules' clock, every seat over the board when its rider
  gets on or off, the riders' order for both sides, the board under the ride, the hats during it, the picture's key changing
  only at a beat, his kit's pose and lines for it, and what the near side hides (from the drawings' own pixels: his bottom
  stays behind the rim through his whole settle, and a hop meets its seat on the rim).
- `e2e/santa.spec.ts`: the scene on a phone and a computer, in order (the empty square for over 1.5 s before his bag), the position
  after it, nothing of his figure's drawn pixels or his words over the board in any frame, nothing on the pawn's square before the landing, and the two hats;
  the ride by the admins' trigger (the sleigh and team, Santa aboard, riders in the air and seated, both passes, the new
  position). `e2e/perf.spec.ts`: the ride on a slowed phone (`@perf`).
  `e2e/sawyer.spec.ts` measures the dock's line with every other refusal at 320 px.
- The roster-wide app tests cover his kit (lines' counts and widths, portraits, the bar's size, facing, his place at all 64
  squares), and `e2e/boss-side.spec.ts` stands him beside the board at every key size. `e2e/boss-smoke.spec.ts` plays him (Dec 21:
  his `hats` event as the first turn begins, a record that shows nothing and takes no time; his ride by the admins' trigger).

## Open

- The ride in his server-refereed match is the engine server's pick, among the same candidates and by the same rule as a
  device's ([santa-match.md](santa-match.md), "His Ultimate Sleigh Ride"). The band is the number to tune once he has been played.
- A line of his for the refused capture and one for the naughty pawn falling: drafts go to Eric; the dock's line is the hint today.
- The rest of his sounds (his entrance, captures, the ride), and what's left of his refereed match ([santa-match.md](santa-match.md), "Open").
- His lines are drafts for Eric, the scene's fourth question and fourth verdict among them.

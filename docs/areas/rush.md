# Rush (a prototype)

Two sides send wind-up chess pieces across one board in real time, and the first to 100 points wins (or the one ahead after 10 minutes). The screen
plays the rules at 80% speed (`RUSH.pace`): times in the rules' files are at 100. Champions are in every battle (`RUSH.champs.on`). Cards made from the bosses' powers are
a layer on top. "Rush" is a working name. Only admins see it (and where the test switches are on). It's played against the computer, keeps
nothing but on the device, and isn't translated.

## The way in

- **Home:** once an admin has opened `/rush` on a device, Rush's card is in Auto chess's place there (`rush/HomeCard.tsx`, `rushOnHome`; `brc.rush` =
  "1" in the device's storage); `/autochess` still opens Auto chess. Until then their home is as it was, and so is everyone else's, and an
  admin's who sees the game as a player.
- **`/rush`** is a front-door page (`front-steps.ts`), so a reload stays on it and Back is one screen back. For anyone it isn't for, the
  address is home's. Its code loads only then (`App.tsx`, `RushScreen`).
- **The start page** (`Start.tsx`): PLAY, the computer's level, Open packs and My deck. My deck is greyed until packs are opened. Packs, the
  deck and the battle are inner steps (`useInnerStep`), so Back closes them to the start page.
- **PLAY** plays your deck, filled from your own cards if it's short of 20 (`cards.ts`, `fillDeck`). With no packs opened it plays a
  ready-made one. The computer gets a new ready-made deck each battle.
- **The battle** is `RushBattle` in `Battle.tsx` (props: `decks`, asked for again at each new battle, `skill`, `onBack`), opened by
  `battle-place.tsx`. `runner.ts` steps the rules and gives what's between two steps, `draw.ts` draws the board on one canvas, and
  `rules.ts` is its door to the rules. `ready.ts` makes the pictures and sounds ahead, from
  the start page on (`readyNext` picks the next battle's decks for their heroes). The countdown waits only for the pieces, the effects and the
  sounds. The heroes are made after them, through the countdown and the battle: those on the board, then in a hand, then in a deck. One
  played before he's made stands still until he is. `tricks.ts` says what a hero's trick shows and sounds like, by what each part of it does and never by
  whose it is, so a new hero needs nothing here; what has an event of its own (turned, wound, sent, zapped) isn't drawn twice.
- **The feel** is in `feel.ts`, with no drawing in it: each piece's gait, the squash and recoil of a blow, the first touch of two pieces (the rules send
  blows only every few steps), and the squares a card reaches. `draw.ts` and `Battle.tsx` only read it.
  Frames that stay slow (over 20 ms) have the battle drawn at 2x, then 1.5x, for as long as the page is open (`Sharpness`).
- **A piece's states** (`figures/pose.ts`, `TIMES`): nearly out (`tired`) it sags, lurches in short steps and sweats, its key slow; `stopped` it's slumped, feet flat
  and half gray in its side's colors; wound by a hand (`woken`, `WOKEN_MS`) it shudders upright while the hand (`crank`, drawn where `crankAt` says) turns its key; sent, it
  strikes its own war pose (`cry`, `CRY_MS`). `rest` is the king's between two walks. Heroes sink, shudder or hop lower with the pictures they have.
- **The Pieces page** (`Pieces.tsx`, from the start page) lists the twelve: what each costs, does, is good against and is stopped by. Who stops whom
  (`matchups.ts`) is measured on the rules: run `npx tsx packages/sim/scripts/rush-matchups.ts` again when a piece's numbers change.
- **Pieces only** for now (`CARDS` in `rules.ts`, from `RUSH.cards.on`): no cards in the battle, and no packs or deck on the start page. The row between the
  bar and the tray is kept for the champions' cards, so the board doesn't grow.
- **A card** (with `CARDS` on) is played by dragging it over the board, where it lights the squares it reaches. Dropped back on the hand, it's kept.
- **A tap sends a piece** (`do: "send"`, `sim.ts`): it goes out on the arrow's file at once with all its `wind`, and its `cost` leaves the bar. With too
  little in the bar nothing happens and nothing is taken. The screen asks the rules on a copy of the battle as the finger lands (`Runner.ask`), so the
  piece, the meter and a refusal show in the next frame. The tray (`TRAY` in `rules.ts`) goes from the least
  to the most a piece costs. Every piece's wind takes it across an empty file with some to spare.
  Out of wind it stands where it stopped until a hand winds it full, or it's beaten or pushed home; it never goes by itself.
  Stopped pieces are drawn first, so those that walk are never hidden behind them. A turned piece about to turn forward by itself
  winds up over its last second (`coilOf` in `feel.ts`): it crouches, trembles and is heard, and its arrow swings around.
- **A piece with no room waits** (`letOut` in `sim.ts`): sent while a friend stands on its home square, it's paid for, stands in the strip under its file
  (`waiting`, at most `RUSH.waits`) and sets off by itself once there's room. One more is refused and costs nothing. A hand never waits, as it walks through
  its friends. A card's or a hero's pieces never wait: they land in front of the friends standing there (`landing` in `acts.ts`).

- **The sounds** are a box of wind-up toys, made in code with nothing that rings (Eric, Dec 31). `hear.ts` says what a battle sounds like and lists the
  calls the screen makes, `sounds.ts` makes, levels and plays, `parts.ts` is what they're built of, `cries.ts` each piece's battle cry, `clockwork.ts` the one
  bed under everything that walks, and `champion-sounds.ts` each champion walking on and his ult, from his own pack as a boss. A battle song goes in
  `SONG` (`hear.ts`), by its name in themes.json. To hear them all: `npx tsx scripts/rush-sounds.ts <dir>`.

## Cards on screen

- **Packs** (`Packs.tsx`): ten packs of five. A tap turns a pack's five cards, the next tap the next pack's, and Open all goes to the ten
  best. The cards are kept with the first tap. New packs take the place of the old cards, and a deck is built from them at once.
- **My deck** (`Deck.tsx`): 20 places (a tap takes a card out), your cards (a tap adds one), and the card you last touched, whole. At most 3
  of a card and 1 of a legendary.
- **A card's face** (`CardFace.tsx`): `tall`, `row` and `mini`, sized from the box it's in, its edge its rarity in the crates' colors.
  Its words take the room they need and its picture the rest. They're at least 11 px as drawn, and 9 on a tablet across, which shows a
  computer's page smaller.
- **Its picture** (`CardPicture.tsx`): a boss's face for his power and all of him for his hero card, a champion whole (his file loads the first
  time a card shows him), and an upgrade's piece in steel or gold.
- **The battle's pictures** (`figures/`): the pieces, keys, effects and walls come painted in `shapes.txt` and each hero in `heroes/<id>.txt`,
  as rows of palette keys, and the phone only colors them. Generated by `npx tsx scripts/bake-rush.ts`: run it after changing Rush's art, or
  the drawing of a boss or champion a card drops, or `rush-figures.test.ts` and `rush-heroes.test.ts` fail.
  A boss's file also has a small cast and an ult from his own pack (`MOVES` in `hero-art.ts`), each with the ms where it lands (`heroStrike`),
  and the way he looks as he's drawn (`heroFaces`). A screen that moves him itself draws `heroPic`. Only the ids given to `loadHeroes` are fetched.
- **Kept** (`kept.ts`): `hunchess.rush` in this device's storage. A card that's gone since is dropped as it's read.

The cards themselves, their prices, the packs' mix and the deck built for you are in `packages/chess/src/rush/cards/`.

**Heroes** (`packages/chess/src/rush/heroes.ts`): each has a build, and every 4 seconds does his own trick on the file he's on (the Ninja every 2, Chandy
every second, Puddles every 9 and Santa every 8). The God King strikes his file for `RUSH.hero.damage`. A trick is made of the cards' own parts and is worth about what that
strike is. The rules tell the screen with `acted` (`types.ts`): the hero, his file, his trick and the pieces it reached. A real piece sent up behind a hero
is worth far more than it looks, because it pushes him across.

**Pieces turned around:** every piece comes back after `RUSH.turnedFor` steps (a queen after `RUSH.queen.back`, 2 seconds) and is never turned twice (`back` counts it, 0 once it's done). A queen loses no wind meanwhile. It walks back at `RUSH.turnedSpeed` percent of its speed, and a clock goes off
instead (`turnHome` in `acts.ts`). In a line only the strongest `RUSH.pushers` push. What each piece is worth and what answers it is in the report.
Life follows an order a test holds (passed pawn least, queen most). The computer answers a crowd at once (`thin`) and leaves a file two of its own wait on (`jammed`), also when it goes after a champion. It sends
at most three to a crowd's file, or two computers can go on forever. It answers a crowd before it saves for a champion. On easy and normal it eases off
against someone who sends few pieces (`eased`, `match`): without that a slow beginner hardly ever wins.
The computer's opening is `OPENS` in `bot.ts`, and `quiet` in `RUSH.bot` is how long it waits before a light piece (`light`).

**The numbers** are `RUSH` in `packages/core/src/settings.ts`, and the cards' prices `cards/price.ts`. After a change to either, or to the battle or the
computer, run `npx tsx packages/sim/scripts/rush-balance.ts levels`, `mains`, `decks` and `field` (about a minute each) and compare with
`reports/rush-balance.md`. The players it uses are in `packages/sim/src/rush/`. `tappers` only tap and never look, at five speeds, and `beginner` aims half the time: a test holds how
often they win, so run `levels` after any change to the computer. The meter's speed is by level (`bar.byLevel`).

## Champions

They take the place of the cards, upgrades, packs and heroes (Eric, Dec 31), which are put away: with `RUSH.cards.on` false no side gets any. The rules are in `packages/chess/src/rush/champions/`, what they share
is `RUSH.champs` (settings.ts), and each champion is one file of data, `champions/data/<id>.ts`, that nothing else repeats.

- **Playing:** `newBattle(seed, [[], []], [deck, deck])` with 10 ids a side (`championDeck(seed)` is a ready-made one). A side's `champs` holds the
  champion bar (`bar`), the 5 cards you see (`cards`; null is an empty place) and the rest (`deck`). A tap is `{ side, do: "champ", slot, champ }`.
  It takes the cost from both bars, and the next card comes into the same slot. `whyNot` (`hand.ts`) says why a card can't be played now.
- **Points:** in a battle with champions each crossing scores 3 more at level 2 and 6 more at level 3 (`RUSH.champs.extraPoints`; the `crossed` event's `points` has it in).
- **His room:** half his width is `RUSH.champs.wide` (or his own `wide`) and half his depth `deep`, both ways from `x` and `y`. Pieces that fight him
  stand at its edge. `reach` in a pick is measured from that edge. `drawn` is how far to a side his drawing ever goes, whatever he does
  (`rush-champ-reach.test.ts` draws every frame of all 22 and says the number to write): he lands and walks at least that far in from the board's sides.
  As far to a side as he gets, he's in the way out to the board's edge on that side only (`meets`, `body.ts`), so the outer files are guarded. That starts where the widest piece on the outer file would touch him, up to 0.23 of a square short of his place.
- **On the board:** `b.champs`. He drops in on the arrow's file (an outer one: as near it as he's whole on the board, `drawn`) at `RUSH.champs.wander.from`, walks out a little and wanders (never nearer to his edge than that, or his head and bars would be off the board), and steps in the way of a piece that comes close. Two of a side keep apart (`RUSH.champs.apart`, middle to middle across the files): 2 squares as they land and walk, 1.5 when one steps in a piece's way. If his friend is too near the arrow's file, he lands on the nearest clear place. He hits back at what presses on him (`RUSH.champs.hit`). Pieces of the other side stop at him and wear him down; his own side's walk past as if he weren't there.
  `ult` out of his ult's `fills` is the bar over his head, `doing` is what's still to come of an ult he has started, and `on` is as a piece's.
- **What they do** is made of five parts (`Part` in `champions/types.ts`): `touch` (something happens to pieces he picks), `shot` (flies up a file),
  `field` (lies on the ground, or roams), `wall` and `send`, with `oneOf` for luck. What happens to a piece is an `Effect`: a status, damage, wind
  given or taken, a turn, a shove, a lift, a repaint. A pick only ever takes pieces it would do something to. The one order of things for clashes is
  written at the top of `parts.ts`.
- **For the screen:** events in `ChampionEvent`; what lies or flies is `b.fields`, `b.shots` and `b.walls`, each with `by` (whose) and `look` (what to
  draw), and a status on a piece has `by` too. `side` gives the color.

- **Drawing** is in `packages/app/src/rush/champ-fx/`. A champion's looks are one file, `<id>.ts` (`export const LOOKS`, by the `look` names of his
  data; the interface is `types.ts`), loaded only when he's in one of the two decks (`index.ts`). `stamp.ts` paints a picture once and stamps it, with each
  side's edge color. `stage.ts` hears the events and draws everything where and when it is, `figure.ts` moves the champion himself, and what has
  no look yet gets a stand-in. `draw.ts` calls the stage five times: `hear`, `ground`, `standing` (with `depth` for the order), `dress` for what's on a
  piece, and `air`. `ready.ts` makes the pictures ahead. See them at `?scene=rush-champ` (`&who=`, `&power=passive|ult|life`, `&side=`, `&square=40`, `&speed=`, `&at=ms`; `ChampScene.tsx`).
- **The computer** (`champions/bot.ts`, `RUSH.bot`: `champs`, `hunts`) sets its mind on a card, saves for him, drops him where he's in the way of the
  most, and sends pieces at yours. It sets its mind on a big one much more often than on a small one.

**To write or change a champion:** edit only `data/<id>.ts` (all 22 are there), draw his `look`s, and put his own test in
`packages/chess/test/rush-champion-<id>.test.ts` with the helpers in `rush-champs.ts`. `rush-champions.test.ts` already checks that his passive and his
ult do something for either side. Each text is one plain sentence that's true to the numbers. If he needs something no part does, ask the champion
engine's helper for it: no champion has code of his own in the rules.

**Their worth:** `npx tsx packages/sim/scripts/rush-champions.ts worth` plays two good players: a deck with two of him against the same deck without him, and he should win
42 to 58%. `lives` is how long he stays out against someone who goes for him, `decks` the four ready-made decks (43 to 57% each), `quiet` the stretches without a point and `taps`
someone who only taps. `sawyer.ult.fills=200` tries a number. 200 battles are good to about 7 points, 1,000 to about 3. Results: `reports/rush-champions.md`.
Champions of about the same cost are measured against each other, so bring the strongest down before raising the weakest. `rush.test.ts` in the sim package holds what tappers and beginners win: run it after any change.
A file with no room (a piece of yours stopped at your own edge, often shoved back there) fills its strip with five and refuses more, while the other files still work. A hand clears it.

## Champions on screen (`packages/app/src/rush/champs/`; on since Dec 31, `RUSH.champs.on`)

Names, prices and texts come from the rules' `CHAMPIONS`. `ChampFace.tsx` is a card, `ChampRow.tsx` the numbered bar and the five cards (gray by the rules'
`whyNot`), `over-head.ts` a champion's two bars, `UltBanner.tsx` an ult's names on their arrow's strip. `.rb-page.champs` (`champs.css`) puts each bar over what it
pays for. `ChampDeck.tsx` is the page for your ten, kept in `hunchess.rush.champs` (`deck.ts`): a gap stays where it is, and Fill the rest uses the ready-made deck.
`CHAMPS` (`rules.ts`) puts the row in the battle and the page for your ten on the start page; the scenes have champions either way. A tap plays a card (`Runner.ask`, as a
piece is), Q to T are the five on a computer, and a card that both bars have just come to flashes and sounds. A place that has just played takes no tap and no key until 0.6 seconds after its new card came (`ARRIVES`, `runner.ts`; the card slides in and comes to its full color meanwhile), so a double tap plays one champion. Each point more a crossing scores (`extraPoints`, `rules.ts`) is in the tray's numbers and said under "Level 3". `Battle.tsx` hands `RushBattle`'s `champs` to the rules.

## Tests

`packages/app/test/rush-champs.test.ts` (your ten), `rush-cards.test.ts`, `rush-feel.test.ts` (first touches, gaits, a tap, the sharpness), `rush-ready.test.ts` (the pictures made ahead), `rush-tricks.test.ts` (every hero's trick is seen), `rush-sounds.test.ts` (each sound measured: its level, no dings, the clockwork, one cry at a time), `rush-champ-fx.test.ts` (every look of every champion), `rush-champ-stage.test.ts` (each one drawn through a real battle, for both sides), `rush-champ-reach.test.ts` (how far each one is drawn to a side); `packages/chess/test/rush.test.ts` and `rush-cards.test.ts` (the rules and the cards), `rush-champions.test.ts` (the champions), `rush-pairs.test.ts` (all 231 pairs, a whole battle each); `packages/sim/test/rush.test.ts` (how long a good player's battle with hard is, what tappers win, and a beginner's first minute); `e2e/rush.spec.ts` (the battle: a tap, the keys, a
win, the pause, also under the "turn upright" cover, every tile whole), `e2e/rush-cards.spec.ts` (every card whole and readable at the 8 sizes, in the packs and in My deck, and all 22 champions' texts), `e2e/rush-hands.spec.ts` (a tap shown in the next frame, a tap too early, the hand's hint, all twelve pieces on a phone, a champion's card, a resize and a hidden page). Scenes: `rush-start`, `rush-pieces`, `rush-packs` (`&shut`, `&best`, `&all=0` to 8: every card in turn), `rush-deck` (`&all`), `rush-champs` (picking your ten), `rush-champs-live` and `rush-champs-battle` (a battle with champions, to play and standing still), `rush-live` (to play), `rush-battle` (30 pieces,
standing still), `rush-end`.

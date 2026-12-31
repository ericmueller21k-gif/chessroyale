# Rush (a prototype)

Two sides send wind-up chess pieces across one board in real time, and the first to 21 points wins. Cards made from the bosses' powers are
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
  Stopped pieces are drawn first, so those that walk are never hidden behind them. A turned piece about to turn forward by itself (a queen now)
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
- **Kept** (`kept.ts`): `hunchess.rush` in this device's storage. A card that's gone since is dropped as it's read.

The cards themselves, their prices, the packs' mix and the deck built for you are in `packages/chess/src/rush/cards/`.

**Heroes** (`packages/chess/src/rush/heroes.ts`): each has a build, and every 4 seconds does his own trick on the file he's on (the Ninja every 2, Chandy
every second, Puddles every 9 and Santa every 8). The God King strikes his file for `RUSH.hero.damage`. A trick is made of the cards' own parts and is worth about what that
strike is. The rules tell the screen with `acted` (`types.ts`): the hero, his file, his trick and the pieces it reached. A real piece sent up behind a hero
is worth far more than it looks, because it pushes him across.

**Pieces turned around:** every piece comes back after `RUSH.turnedFor` steps (a queen after `RUSH.queen.back`, 2 seconds) and is never turned twice (`back` counts it, 0 once it's done). A queen loses no wind meanwhile. It walks back at `RUSH.turnedSpeed` percent of its speed, and a clock goes off
instead (`turnHome` in `acts.ts`). In a line only the strongest `RUSH.pushers` push. What each piece is worth and what answers it is in the report.
Life follows an order a test holds (passed pawn least, queen most). The computer answers a crowd at once (`thin`) and leaves a file two of its own wait on (`jammed`).
The computer's opening is `OPENS` in `bot.ts`, and `quiet` in `RUSH.bot` is how long it waits before a light piece (`light`).

**The numbers** are `RUSH` in `packages/core/src/settings.ts`, and the cards' prices `cards/price.ts`. After a change to either, or to the battle or the
computer, run `npx tsx packages/sim/scripts/rush-balance.ts levels`, `mains`, `decks` and `field` (about a minute each) and compare with
`reports/rush-balance.md`. The players it uses are in `packages/sim/src/rush/`.

## Tests

`packages/app/test/rush-cards.test.ts`, `rush-feel.test.ts` (first touches, gaits, a tap, the sharpness), `rush-ready.test.ts` (the pictures made ahead), `rush-tricks.test.ts` (every hero's trick is seen), `rush-sounds.test.ts` (each sound measured: its level, no dings, the clockwork, one cry at a time); `packages/chess/test/rush.test.ts` and `rush-cards.test.ts` (the rules and the cards); `packages/sim/test/rush.test.ts` (how long a good player's battle with hard is); `e2e/rush.spec.ts` (the battle: a tap, the keys, a
win, the pause, also under the "turn upright" cover, every tile whole), `e2e/rush-cards.spec.ts` (every card whole and readable at the 8 sizes, in the packs and in My deck), `e2e/rush-hands.spec.ts` (a tap shown in the next frame, a tap too early, the hand's hint, all twelve pieces on a phone, a resize and a hidden page). Scenes: `rush-start`, `rush-pieces`, `rush-packs` (`&shut`, `&best`, `&all=0` to 8: every card in turn), `rush-deck` (`&all`), `rush-live` (to play), `rush-battle` (30 pieces,
standing still), `rush-end`.

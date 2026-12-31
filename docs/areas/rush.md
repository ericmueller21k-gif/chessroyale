# Rush (a prototype)

Two sides send wind-up chess pieces across one board in real time, and the first to 21 points wins. Cards made from the bosses' powers are
a layer on top. "Rush" is a working name. Only admins see it (and where the test switches are on). It's played against the computer, keeps
nothing but on the device, and isn't translated.

## The way in

- **Home:** for an admin, Rush's card is in Auto chess's place (`rush/HomeCard.tsx`, `rushOnHome`); `/autochess` still opens Auto chess.
  Everyone else's home is as it was, and so is an admin's who sees the game as a player. `brc.rush` = "0" in a device's storage brings
  Auto chess's card back (the tests that open it from home as an admin).
- **`/rush`** is a front-door page (`front-steps.ts`), so a reload stays on it and Back is one screen back. For anyone it isn't for, the
  address is home's. Its code loads only then (`App.tsx`, `RushScreen`).
- **The start page** (`Start.tsx`): PLAY, the computer's level, Open packs and My deck. My deck is greyed until packs are opened. Packs, the
  deck and the battle are inner steps (`useInnerStep`), so Back closes them to the start page.
- **PLAY** plays your deck, filled from your own cards if it's short of 20 (`cards.ts`, `fillDeck`). With no packs opened it plays a
  ready-made one. The computer gets a new ready-made deck each battle.
- **The battle** is `RushBattle` in `Battle.tsx` (props: `decks`, asked for again at each new battle, `skill`, `onBack`), opened by
  `battle-place.tsx`. `runner.ts` steps the rules and gives what's between two steps, `draw.ts` draws the board on one canvas, `controls.ts`
  is the hold that winds a piece, and `rules.ts` is its door to the rules.
- **A tap sends a piece** (`do: "send"`, `sim.ts`): it goes out on the arrow's file at once with all its `wind`, and its `cost` leaves the bar. With too
  little in the bar nothing happens and nothing is taken. Every piece's wind takes it across an empty file with some to spare.
- **A piece with no room waits** (`letOut` in `sim.ts`): sent while a friend stands on its home square, it's paid for, stands in the strip under its file
  (`waiting`, at most `RUSH.waits`) and sets off by itself once there's room. One more is refused and costs nothing. A hand never waits, as it walks through
  its friends. A card's or a hero's pieces never wait: they land in front of the friends standing there (`landing` in `acts.ts`).

## Cards on screen

- **Packs** (`Packs.tsx`): ten packs of five. A tap turns a pack's five cards, the next tap the next pack's, and Open all goes to the ten
  best. The cards are kept with the first tap. New packs take the place of the old cards, and a deck is built from them at once.
- **My deck** (`Deck.tsx`): 20 places (a tap takes a card out), your cards (a tap adds one), and the card you last touched, whole. At most 3
  of a card and 1 of a legendary.
- **A card's face** (`CardFace.tsx`): `tall`, `row` and `mini`, sized from the box it's in, its edge its rarity in the crates' colors.
- **Its picture** (`CardPicture.tsx`): a boss's face for his power and all of him for his hero card, a champion whole (his file loads the first
  time a card shows him), and an upgrade's piece in steel or gold.
- **Kept** (`kept.ts`): `hunchess.rush` in this device's storage. A card that's gone since is dropped as it's read.

The cards themselves, their prices, the packs' mix and the deck built for you are in `packages/chess/src/rush/cards/`.

**Heroes** (`packages/chess/src/rush/heroes.ts`): each has a build, and every 4 seconds does his own trick on the file he's on (the Ninja every 2, Chandy
every second, Puddles every 9 and Santa every 8). The God King strikes his file for `RUSH.hero.damage`. A trick is made of the cards' own parts and is worth about what that
strike is. The rules tell the screen with `acted` (`types.ts`): the hero, his file, his trick and the pieces it reached. A real piece sent up behind a hero
is worth far more than it looks, because it pushes him across.

**Pieces turned around:** a queen comes back after `RUSH.queen.back` steps and is never turned twice (`next` counts it, 0 once it's done), and a clock goes off
instead (`turnHome` in `acts.ts`). In a line only the strongest `RUSH.pushers` push. What each piece is worth and what answers it is in the report.
The computer's opening is `OPENS` in `bot.ts`, and `quiet` in `RUSH.bot` is how long it waits before a light piece (`light`).

**The numbers** are `RUSH` in `packages/core/src/settings.ts`, and the cards' prices `cards/price.ts`. After a change to either, or to the battle or the
computer, run `npx tsx packages/sim/scripts/rush-balance.ts levels`, `mains`, `decks` and `field` (about a minute each) and compare with
`reports/rush-balance.md`. The players it uses are in `packages/sim/src/rush/`.

## Tests

`packages/app/test/rush-cards.test.ts`, `rush-hold.test.ts` (holding a piece); `packages/chess/test/rush.test.ts` and `rush-cards.test.ts` (the rules and the cards); `e2e/rush.spec.ts` (the battle: the hold, a
card, the end, the pause, every drawing whole), `e2e/rush-hands.spec.ts` (a finger, a mouse, a resize and a hidden page). Scenes: `rush-start`, `rush-packs` (`&shut`, `&best`), `rush-deck`, `rush-live` (to play), `rush-battle` (30 pieces,
standing still), `rush-end`.

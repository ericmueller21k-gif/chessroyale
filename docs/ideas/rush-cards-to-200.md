# Rush: the cards that take it from 87 to 200

Not built. 113 ideas for after Eric has played (the 87 built ones are in `packages/chess/src/rush/cards/cards.ts`). The numbers are first
guesses, and prices work themselves out (`price.ts`). Each is a new row of data made from today's `CardEffect` parts, except those marked
**\***, which need a small addition to the rules. The Hidden Boss, the Stranger, Santa and the Snowman have none, so nothing locked is given away.

## Powers in three strengths (72, actions)

Common at level 1, uncommon at level 2, rare at level 3.

| From | Card | What it does |
|---|---|---|
| Boingo | Cream Pie | Holds their pieces on your file in place for 4 seconds. |
|  | Mega Cream Pie | Holds their pieces on 3 files in place for 5 seconds. |
|  | Omega Cream Pie | Holds every piece of theirs in place for 4 seconds. |
| Bramble | Honey | Slows their pieces on your file by 60% for 6 seconds. |
|  | Mega Honey | Slows their pieces on 3 files by 60% for 7 seconds. |
|  | Omega Honey | Slows every piece of theirs by 60% for 8 seconds. |
| Alfil | Slam | Hits their pieces on your file for 30 damage and holds them in place for 2 seconds. |
|  | Mega Slam | Hits their pieces on 3 files for 40 damage and holds them in place for 2 seconds. |
|  | Omega Slam | Hits every piece of theirs for 40 damage and holds them in place for 3 seconds. |
| Moo & Moon | Moonlight | Your pieces on your file push 50% harder for 8 seconds. |
|  | Mega Moonlight | Your pieces on 3 files push 50% harder for 9 seconds. |
|  | Omega Moonlight | Every piece of yours pushes 50% harder for 10 seconds. |
| Babur | Balloon Knight | Sends a balloon knight up your file. |
|  | Balloon Rook | Sends a balloon rook up your file. |
|  | Balloon Queen | Sends a balloon queen up your file. |
| Sawyer | Split Pawn | Sends 3 tiny pawns up your file. |
|  | Mega Split Pawn | Sends 4 tiny pawns up different files. |
|  | Omega Split Pawn | Sends 6 tiny pawns up different files. |
| Timber | Gnaw | Takes 3 notches of wind off their pieces on your file. |
|  | Mega Gnaw | Takes 3 notches of wind off their pieces on 3 files. |
|  | Omega Gnaw | Takes 2 notches of wind off every piece of theirs. |
| Dash | Scramble | Your pieces on your file walk 60% faster for 5 seconds. |
|  | Mega Scramble | Your pieces on 3 files walk 60% faster for 6 seconds. |
|  | Omega Scramble | Every piece of yours walks 60% faster for 6 seconds. |
| Chandy | Lock-on | Hits their pieces on your file for 100 damage. |
|  | Mega Lock-on | Hits their pieces on your file for 180 damage. |
|  | Omega Lock-on | Hits their pieces on your file for 220 damage. |
| Birdie | Train | Knocks their pieces on your file back 3 squares for 30 damage. |
|  | Mega Train | Knocks their pieces on your file back 5 squares for 60 damage. |
|  | Omega Train | Knocks their pieces on 3 files back 5 squares for 60 damage. |
| Grex | Sparkler | Sets their pieces on your file on fire for 3 seconds. |
|  | Mega Sparkler | Sets their pieces on 3 files on fire for 3 seconds. |
|  | Omega Sparkler | Sets every piece of theirs on fire for 3 seconds. |
| Folio | Crease | Shoves their pieces on your file back 1 square and builds a wall in front of your side for up to 4 seconds. |
|  | Mega Crease | Shoves their pieces on 3 files back 1 square and builds a wall in front of your side for up to 6 seconds. |
|  | Omega Crease | Shoves every piece of theirs back 1 square and builds a wall in front of your side for up to 8 seconds. |
| Don Dough | Gold Plate | Your pieces on your file can't be hurt and push 30% harder for 5 seconds. |
|  | Mega Gold Plate | Your pieces on 3 files can't be hurt and push 30% harder for 5 seconds. |
|  | Omega Gold Plate | Every piece of yours can't be hurt and pushes 30% harder for 6 seconds. |
| The Octopus | Ink | Slows their pieces on your file by 40% for 6 seconds, and they can't see yours there. |
|  | Mega Ink | Slows their pieces on 3 files by 40% for 6 seconds, and they can't see yours there. |
|  | Omega Ink | Slows every piece of theirs by 40% for 6 seconds, and they can't see any of yours. |
| The Baboon | Banana | Turns their pieces on your file around for 20 damage. |
|  | Mega Banana | Turns their pieces on 3 files around for 20 damage. |
|  | Omega Banana | Turns their pieces on 3 files around for 30 damage. |
| The Goose | Honk | Scares their pieces on your file back 1 square and slows them by 50% for 4 seconds. |
|  | Mega Honk | Scares their pieces on 3 files back 1 square and slows them by 50% for 5 seconds. |
|  | Omega Honk | Scares every piece of theirs back 1 square and slows them by 50% for 5 seconds. |
| Vela | Horoscope | Draws 1 card and adds 1 to your bar. |
|  | Mega Horoscope | Draws 2 cards and adds 2 to your bar. |
|  | Omega Horoscope | Draws 2 cards and adds 4 to your bar. |
| The T-Rex | Roar | Shoves their pieces on your file back 1 square and takes 1 notch of their wind. |
|  | Mega Roar | Shoves their pieces on 3 files back 1 square and takes 2 notches of their wind. |
|  | Omega Roar | Shoves every piece of theirs back 1 square and takes 2 notches of their wind. |
| The Ninja | Throwing Star | Hits their pieces on your file for 40 damage and draws a card. |
|  | Mega Throwing Star | Hits their pieces on 3 files for 40 damage and draws a card. |
|  | Omega Throwing Star | Hits every piece of theirs for 40 damage and draws a card. |
| The Sumo Wrestler | Stomp | Hits every piece on your file for 80 damage, yours too. |
|  | Mega Stomp | Hits every piece on 3 files for 80 damage, yours too. |
|  | Omega Stomp | Hits every piece on the board for 80 damage, yours too. |
| The God King | Royal Guard | Sends 1 knight up your file, and nothing can hurt your pieces there for 3 seconds. |
|  | Mega Royal Guard | Sends 1 knight up your file, and nothing can hurt your pieces on 3 files for 4 seconds. |
|  | Omega Royal Guard | Sends 2 knights up different files, and nothing can hurt any piece of yours for 3 seconds. |
| The God Queen | Decree **\*** | Winds up your pieces on your file by 2 notches, and nothing can turn them for 4 seconds. |
|  | Mega Decree **\*** | Winds up your pieces on 3 files by 2 notches, and nothing can turn them for 5 seconds. |
|  | Omega Decree **\*** | Winds up every piece of yours by 2 notches, and nothing can turn them for 5 seconds. |
| Reina | Promotion | Sends 2 passed pawns up different files. |
|  | Mega Promotion | Sends 4 passed pawns up different files. |
|  | Omega Promotion | Sends a rook up your file and 2 pawns up different files. |
| The Bunny | Burrow | Sends a hand up your file and winds up your pieces there by 2 notches. |
|  | Mega Burrow | Sends 3 hands up 3 files and winds up your pieces there by 2 notches. |
|  | Omega Burrow | Sends 4 hands up different files and winds up every piece of yours by 2 notches. |

Decree needs a status that stops turning only (today's shield also stops damage).

## Single actions (14)

| Card | Rarity | What it does |
|---|---|---|
| Alarm Clock | common | Sends 1 clock up your file. |
| Two Clocks | uncommon | Sends 2 clocks up different files. |
| Fork in the Road | uncommon | Sends 2 forks up different files. |
| Jester's Parade | uncommon | Sends 3 jesters up different files. |
| Open File | common | Shoves their pieces on your file back 1 square and sends a passed pawn up it. |
| Bishop Pair | uncommon | Sends 2 bishops up different files. |
| Battery | rare | Sends a rook up your file with a hand behind it. |
| Pawn Storm | rare | Sends 6 pawns up 3 files. |
| Discovered Attack | uncommon | Moves your pieces on your file 50% faster for 4 seconds and hits theirs there for 30 damage. |
| Zugzwang | rare | Freezes every piece on the board for 4 seconds, yours too. |
| Gambit **\*** | uncommon | Hits your own pieces on your file for 30 damage and adds 4 to your bar. |
| Blunder **\*** | common | Turns the piece of theirs nearest your edge around. |
| Opening Book | uncommon | Draws 3 cards. |
| Pawn Shop | uncommon | Sends 1 pawnbroker up your file and adds 1 to your bar. |

Blunder needs a `count` on `turn`, as the side swap has. Gambit needs `damage` that can hit your own side alone.

## Upgrades (15, passives)

A second one for each piece, and three for groups.

| Card | Rarity | What it does |
|---|---|---|
| Heavy Pawns | common | Your pawns push 40% harder. |
| Swift Passed Pawns | common | Your passed pawns walk 25% faster. |
| Armored Knights | common | Your knights have 60% more life. |
| Stout Bishops | common | Your bishops push 50% harder. |
| Oiled Rooks | uncommon | Your rooks walk 30% faster. |
| Golden Queens | rare | Your queens have 40% more life. |
| Long-Reigning Kings | uncommon | Your kings walk 30% further on each notch. |
| Cheap Tricks | common | Your jesters take 25% less from your bar. |
| Slow Fuses | common | Your clocks walk 40% further on each notch. |
| Helping Hands | common | Your hands take 30% less from your bar. |
| Quick Forks | common | Your forks walk 30% faster. |
| Wealthy Pawnbrokers | uncommon | Your pawnbrokers take 25% less from your bar. |
| Cavalry | uncommon | Your knights and bishops have 30% more life. |
| Royal Family | rare | Your queens and kings push 30% harder. |
| Marching Orders | rare | All your pieces walk 10% faster. |

## Legendary actions (6)

Gone for the battle once played. Each should swing a battle, and none should decide one by itself.

Checkmate needs a `count` on `turn`. Coup needs the side swap to take the piece worth the most points, and never a hero.

| Card | What it does |
|---|---|
| Checkmate **\*** | Turns the 3 pieces of theirs nearest your edge around. |
| Eternal Winter | Freezes every piece of theirs for 4 seconds, and slows them by 30% for 10 seconds. |
| Grand Parade | Sends 5 pawns up different files, and nothing can hurt any piece of yours for 3 seconds. |
| Queen's Court | Sends a queen up your file, and nothing can hurt your pieces there for 4 seconds. |
| Coup **\*** | The strongest piece of theirs on the board joins your side. |
| Deep Pockets | Adds 5 to your bar. |

## Stronger heroes (6, rare, level 3)

| Card | What it does |
|---|---|
| Mega Ginger | Ginger lands on your file and freezes every piece of theirs for 4 seconds. |
| Mega Boingo | Boingo lands on your file and turns their pieces on 3 files around. |
| Mega Grex | Grex lands on your file and burns every piece of theirs for 60 damage. |
| Mega Puddles | Puddles lands on your file and grows 3 pawns for you on different files. |
| Mega Ninja | The Ninja lands on your file, and his stars hit their pieces on 3 files for 80 damage. |
| Mega Sumo | The Sumo Wrestler lands on your file and shoves their pieces on 3 files back 4 squares. |

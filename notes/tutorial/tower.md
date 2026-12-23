# Part 5: the Battle Tower. The script

As built on claude/tutorial-tower (Dec 23). The lines themselves are `packages/app/src/tutorial/tower/words/en.json`; translations wait for the director's word. Each quoted line is one box; `{…}` is read from settings, the example beside it.
"Taps" is what the player does; everything else waits for "Tap to continue". On screen the numbers come out as in the examples.

**The scripted climb:** the lobby, then floor 6 against **Ginger** and **Moo & Moon** (floor 6 has 2 bosses in the pattern, and the Dice Block
unlocks once you've won floor 5), then the same floor's last move, its result, the lobby again. Ginger answers first, so her freeze shows on move 2.

## 1. The lobby

| Step | On screen | Lit | He says | Taps |
| --- | --- | --- | --- | --- |
| `beam` | The kit's short beam on your pawn; the lobby comes up around it | nothing | "Welcome to the Battle Tower." / "It's a climb. Every floor is a game of chess against bosses, and they get stronger as you go up." | |
| `clerk` | The lobby, you inside the door | the clerk | "Every climb starts at the front desk. Tap the clerk." | the clerk: you walk over, his card opens |
| `ways` | His card | the three ways | "You can climb on your own, or bring up to {friends} friends." (3) / "In a party everyone picks a move each turn, and the most popular one is played." | |
| `open` | His card | Open parties | "If your friends aren't around, you can join someone else's party here." | |
| `lives` | His card | the hearts | "You get {lives} lives for each climb. I'll come back to those." (2) | |
| `start` | His card | Start | "Let's go up alone this time." | Start: you walk into the elevator |

## 2. A floor

| Step | On screen | Lit | He says | Taps |
| --- | --- | --- | --- | --- |
| `up` | The kit's skip-ahead | nothing | "Floor 1 is one boss who isn't very good at chess. Let's skip ahead a little, to floor {floor}." (6) | |
| `two` | The floor's own intro, then your turn | nothing | "This floor has two bosses. They share the black pieces and take turns moving them." | |
| `cards` | The board | the bosses' bar | "Each boss has a card up here. The wide one belongs to whoever moves next." | |
| `other` | The board | the folded card | "Tap the other one to open it." | the folded card: it slides open |
| `meter` | The board | the open card's rage meter | "This is a boss's rage meter. When it fills up, their biggest power is on its way." | |
| `moves` | The board | "60 moves left" | "You have {moves} moves to win the floor. If they run out, whoever is ahead on the board wins it." (60) | |
| `clock` | The board | your clock | "You have {minutes} minutes on your clock, and every move adds {seconds} seconds. The bosses don't have a clock." (10, 10) | |
| `pawn` | The board | the e2 pawn, then e4 | "You're playing White. Move the pawn I've lit up." | e2, then e4 |
| `turns` | Ginger answers; the cards slide to Moo & Moon; Ginger freezes your queen | the bosses' bar | "That was Ginger's move, so Moo & Moon is next." | |
| `froze` | The board | your frozen queen | "Ginger also froze your queen, so she can't move this turn." | |
| `powers` | The board | the bosses' bar | "Every boss on the floor brings their own powers." | |
| `item` | Your turn | the Dice Block in the top line | "You brought an item up with you. This one is a Dice Block, and it works once." | |
| `king` | Your turn | the champion beside the board | "{champion} uses your items for you. Tap the glowing spot." ({champion} is whoever stands there) | the champion: his menu opens |
| `roll` | His menu | Roll | "Rolling it doesn't use up your move." | Roll: the real roll plays |
| `rolled` | The roll's result on the board | the piece it holds | "You rolled {move}, one of the bosses' own powers, and now it's on your side." | |
| `extra` | The board | the Dice Block, used | "A Dice Block can also give you an extra piece." | |
| `save` | The board | the champion | "Once a floor, your champion can also step in by itself and take back a terrible move." (goes live after the save itself) | |
| `knight` | Your turn | one piece, then its square | "Now make your move." | the piece, then its square; Moo & Moon answers |

## 3. The end of the floor

| Step | On screen | Lit | He says | Taps |
| --- | --- | --- | --- | --- |
| `mate` | The kit's skip-ahead, then the same floor later on | one piece, then its square | "A few moves later, you have a checkmate here. Go ahead and play it." | the piece, then its square: the bosses fall |
| `won` | The floor's result screen, the tickets landing | the tickets | "Every floor you win pays {tickets} tickets, and each great move you find can add one more." (30) | |
| `back` | The result screen | Back to the tower | "Let's go and spend them." | the button |

## 4. Between floors

| Step | On screen | Lit | He says | Taps |
| --- | --- | --- | --- | --- |
| `seal` | The lobby | the seal | "The seal across the lobby runs the shop. Tap him." | the seal: you walk over, his page opens |
| `purse` | His shop | your tickets | "He gives you {gift} tickets on your first visit of a climb, once you've won a floor." (100) | |
| `shelf` | His shop | the shelf | "He has {show} items out at a time, and you can carry {carry}. New ones come in after every floor." (3, 3) | |
| `buy` | His shop, an Extra Pawn chosen | Buy | "An Extra Pawn sounds good. Buy that one." | Buy: it goes into your inventory |
| `kept` | His shop, the pawn in your inventory | your inventory | "It comes up to the next floor with you." | |
| `leave` | His shop | Back | "Let's go back to the lobby." | Back |
| `stop` | The clerk's card again | "Continue: floor 7" | "You can stop between floors. Your climb is saved, and the clerk picks it up from the same floor." | |
| `lose` | The clerk's card | the hearts | "Losing a floor costs you a life, and you still go on to the next one. With no lives left, a loss ends your climb." | |
| `over` | The clerk's card | nothing | "When a climb ends, your tickets and items go with it, and the next one starts from floor 1." | |
| `tenth` | The lobby, the card closed | nothing | "Every {every} floors, one boss is waiting for you alone. I won't tell you who." (10) | |
| `end` | The lobby, you where you came in | nothing | "That's the tower. The clerk is ready whenever you are." | then the kit's end card |

**Reading time:** about 400 words, about 2 min at 200 words a minute; with the typing, 13 taps and what plays (the walks, the intro, two replies, the
roll, the mate, the tickets) about 4 min. An estimate: I time it once it plays.

## Checked against the code
- 3 friends (`TOWER_PARTY.max` 4), 2 lives and the third loss (`BATTLE_TOWER.lives`), 60 moves and the engine's verdict after them (runner `finishBossBattle`),
  10 min + 10 s (`BOSS_CLOCK`), 30 tickets and up to 10 more (`TOWER_SHOP`), 100 on the first visit after a floor won, 3 on the counter, 3 held.
- How many floors there are is never said (Eric, Nov 20). The Stranger isn't named or hinted at beyond "one boss".
- After the roll the player still has their move, as the menu says.

## Calls I made (say if you'd rather not)
- Floor 6 shows two bosses, since three cards leave little to read on a phone and the turn order is the same idea.
- Early in a game you have all 8 pawns, so a real roll can only be a boss's power; I don't fake a pawn. The extra piece is told instead.
- The {champion} name is the player's own champion's, as the menu's.

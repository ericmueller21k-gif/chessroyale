# Scoresheets (item trackers; Eric picked the name "Scoresheet", Dec 14): an item that counts your captures (Opus xhigh; full lane: odds, wallets, stored data)

## Eric's words (Dec 14)
"That stat track is a huge brain idea, let's do some for like pawns captured, knights captured etc. each transcendent item or rider
has a small chance at one of these, we can start with those, and maybe the shop offers the ability to buy these and equip them to an
item you own?" (Context: the director's ideas for giving bought items lasting value, inspired by CS:GO's StatTrak. Don't use
Valve's name "StatTrak": it's their trademark. Eric, Dec 14: "tally is not good, should be our own chess style name". Director offered Scoresheet (recommended),
Notation, Annotated; use his pick.)

**Eric, Dec 14: "Once added to an item it's part of it."** A tracker is permanent: it can't be moved or taken off, and it goes with
the copy wherever the copy goes (a trade, a return's rules: decide).

## The job: design + mockups first (Eric picks), then build behind `TRACKERS.enabled`
1. **What it counts.** One stat per tracker: pawns, knights, bishops, rooks, queens captured (and maybe wins, checkmates). Decide what
   "your capture" means in each mode: a move you played (duels, Classic, the tower, Boss alone), a crowd move you voted for that was
   played (Crowd, raids, 50 v 50)? Counted only from the server's match record, never the client; which modes count (bots? solo
   Boss alone? private lobbies?) so it can't be farmed; fair play's view (docs/areas/fairplay.md).
2. **Which items.** Each copy (copies already carry color and purity: docs/areas/shop.md) can hold one tracker, its count starting at
   0 and kept with that copy. Which item kinds show it (Eric: Transcendent items and riders first; then which others).
3. **Drops.** A Transcendent item or a rider from a crate has a small chance to come with a tracker (its stat even, or weighted).
   That changes crate odds: every odds panel, the FAQ and the Handbook show it (the crates' odds rules in shop.md); retried opens land
   the same (`landedOn`).
4. **The shop.** A tracker sold for coins, attached to a copy you own (only one per copy, permanent; price?).
   Earned-first spending and returns as for every coin buy (docs/areas/payments.md).
5. **Where it shows.** The count on the item (locker, profile, the match when worn: a small counter like "♞ 214"), a tick when it goes
   up at a match's end. Mockups on a phone and a computer first; every key size.
6. **Stored data.** The tracker and its count on the copy, through the ledger where it's value (a bought tracker), with a migration;
   counted at the match's end in the same write as its other results.
Read CLAUDE.md, docs/areas/{shop,payments,accounts,fairplay}.md and the item-builder agent first. Report with send_message; no PR.

## PARKED (Eric, Dec 14): don't build yet
"Yea just a piece symbol with the total captures, or we could have one for like all pieces you captured with your queen even, etc,
I'd say start with 15-20, feel free to come up with them, don't build this yet tho I wanna sit with it and see what makes sense for
the UI cause it'd be adding a spot for a lot of what's built already and I don't want it to fuck anything up."
Shown as a piece symbol and a total. The director's first list (Dec 14), for Eric to cut or change:
- What you took: pawns, knights, bishops, rooks, queens, all pieces.
- What took it: captures by your queen, by your knights, by your bishops, by your rooks, by your pawns, by your king.
- Moments: checkmates, checks, promotions, en passant captures (rare), underpromotions (rare).
- Results: wins, bosses beaten, best moves (moves matching the judge's top pick).

## Eric's design (Dec 16 evening, verbatim; replaces the mockup's one-per-copy shop design)
"Few things, so I think items that are in the super rare category have a 25% chance at these. In the shop in town, add a blacksmith
walrus with a hammer and an anvil/fire oven thing etc and a welder mask etc. he forges these onto items, each item can hold up to 3 at a
time, they are permanent 1 is exclusive to unboxing, then 2 can be forged onto it. They all share the same pool, exlusive ones are the
ones that are shown in game, you view it by tapping on your piece or anyone's piece in a match, so in 50v50 and squad maybe its not shown
idk. Post game screen add one small line for item scoresheet, when tapped it's a popup of a breakdown of all your current equip ones on
each item and their updated progress. So during a game say you have an exclusive engravement for rooks captured, when you capture their
rook, it should show somewhere subtle but nicely this, non interuptive, and off when focus mode is enabled, otherwise it shows to both
players somewhere like it would show the item, and something like ROOKS CAPTURED: 1234 or something
So this walrus, you buy from him is one item, a forger, 4 tiers, bronze, silver, gold, platinum, transcendent - 250,500,1500,5000 coins.
A transcendent contains unique ones (but still can be gotten randomly from crate openings) these are the cooler ones (idk help me come up
with a few)
How it works is you buy one, then your inventory pops up, you pick the item (only available on premium items) it does an animation and
forging sound and the new one is forged, if you already have 2 forges, you have to select the one you want to overwrite, cant have 2 of
the same exact one. But you could have 3 similar ones like all pawn related etc.
If any of these negates the code you've already built let me know and we can work them in"

Director's calls (Dec 16), sent to Eric: "super rare" and "premium" = Legendary and Mythic (the gold and diamond frames, ITEM_FRAMES),
plus riders and the Transcendent spin's items. "Tap your piece" = the player's pawn figure in the player strip (a board tap moves).
50 v 50 and Squads: counts still go up, but there's no tap view or in-game pop. Focus mode doesn't exist yet: add a "Focus mode" setting
(it hides the pops). Overwriting a forged slot resets that count to 0 (the confirm says so); the unboxed slot can't be overwritten. Paid
random forge = a paid loot box: odds shown, off in Belgium, like crates.
Open to Eric: 5 tier names but 4 prices; whether a forger's stat is random from its tier's pool or picked.

## Eric's answers (Dec 16 night, verbatim)
"Random for all, but let's do this, just one buy option, but a chance at silver gold platinum or transcendent (2%) split the others up
however you'd like. I don't like your ideas for it, maybe let's do 4 for now, also better idea, it takes up 3 slots, if you happen to have
a crate opened etching then it bypasses the limit and you have 4/3 showing. So transcendenta would be the following "queen's guard" "rook
something" knight something etc, come up with the names. Each tracks total captures, total moves, checks handed out, . For the other tiers
they may contain one of these but this allows you to break past the total barrier"

## THE DESIGN NOW (director's reading + calls, Dec 16; supersedes the shop parts above)
- Name for one: an **etching** (Eric's word). The item's card says "Scoresheet" over its etchings.
- **One buy: the Forge** from the walrus, a single price (FORGE.price, start 500 coins; tunable). Random tier: Silver 60%, Gold 28%,
  Platinum 10%, Transcendent 2%. A paid random reward: odds shown, off in Belgium (crateBuyingHere), like crates.
- **Single etchings** (Silver, Gold, Platinum: one stat each, random from that tier's pool):
  - Silver: Pawns taken, Knights taken, Bishops taken, Rooks taken, Wins, Pawn captures.
  - Gold: Queens taken, Pieces taken, Knight captures, Bishop captures, Rook captures, Checkmates, Promotions.
  - Platinum: Queen captures, King captures, En passant, Underpromotions, Bosses beaten.
- **Transcendent etchings** (4, one per piece; three counts each: captures by that piece, moves by that piece, checks given by that
  piece): **Queen's Guard** (Eric's), **Rook's Rampart**, **Knight Errant**, **Bishop's Mitre**.
- **Slots: 3 per item.** A crate-opened etching (Legendary, Mythic, riders, the top spin: 25% chance, same tier odds) is the item's own,
  shown in game, and can't be overwritten. Forged: up to 2 singles. A Transcendent forged takes all 3 slots, so with a crate one the item
  shows 4/3. Forging onto a full item: pick what to overwrite (a Transcendent overwrites both forged singles; a single over a forged
  Transcendent replaces it). The confirm names what's lost; a count overwritten is gone. No exact duplicate on one item.
- Only Legendary and Mythic items, riders and top-spin items can be forged.

## Eric (Dec 16 night): "X captured with Y" etchings, to fill the pool
"one of them could just be like... a bunch of variations of like, you know, rooks captured with knight, or pawns captured with bishop, or,
you know, queens captured with king... that fills us up a bunch, and those can just be spread out across the tiers with like keeping the
higher pieces, or I don't even really care how they're done, but that'll fluff out a lot for us."
Director's spread (30: 6 capturers × 5 pieces taken; a big piece taken by a small one is rarer, so higher), wording "Rooks taken with a knight":
- Silver (13): pawns taken with a pawn, knight, bishop, rook or queen; knights and bishops each taken with a knight, bishop, rook or queen.
- Gold (11): pawns taken with the king; knights and bishops each taken with a pawn or the king; rooks taken with a knight, bishop, rook or
  queen; queens taken with a rook or queen.
- Platinum (6): rooks taken with a pawn or the king; queens taken with a pawn, knight, bishop or the king.
With the 18 singles that makes 48 in the forge's pool (plus the 4 Transcendent). Within a tier the roll is even.

## Eric (Dec 16 night): the forge's animation
"we want to make some sort of like forging piece of equipment maybe, or just like a hammer... It could be like a sword, maybe a sword's
just better. But what happens is the sword changes, like the way that you determine which one you get is I think it gets struck with like
a maybe like lightning. So like the piece, it's like in the middle of the screen, right, in the middle of the pop-up, and then something
like hits it to make it, you know, get like glowing. So it's kind of similar, I guess, to the way that the ranking up works already... and
then when it's done and it shows the new sword, it's either in a color, it's in like the shiny transcendent color, or one of the other
options. So there's like 4 different colors, and it starts out as kind of like a musty black gray looking like sword, and then once you
get that, then it does like the maybe it does one more like animation then where it does something to symbolize like it's you're forging
your or whatever the item, and then it tells you which one you got maybe."
Director's order of the flow: 1) Buy: a pop-up, a dull black-gray sword in the middle; lightning strikes it, it glows (the rank-up's
light build, RankUp.tsx), and it's revealed in its tier's color (silver, gold, platinum, or a shiny Transcendent). The tier is known now.
2) Pick the item (only forgeable ones; on a full item, pick what to replace). 3) The forging: the sword comes down on the item (sparks,
clang), and the etching is named ("Gold · Rooks taken with a knight"). A forge you bought but haven't used yet stays in your inventory as
"Gold Forge", to use later. You can only buy one while you own a forgeable item (greyed with the reason otherwise).

## Eric (Dec 16 night): a flag for which items can take etchings
"Make a flag for items too... some of them are noted as like welcome items, like the riders that are all like gold colored. Those you
can't use those, so those don't count as like items that this can be done to."
Build: core `forgeable(def, copy)`, its own function and its own explicit exclusion list (so it can differ from trading later), starting
from what `tradeable()` (welcome.ts) refuses: the Welcome Crate's items and every HunChess (gold) ride, the Weekly Cup chest's item. Also
admin-made copies and residents' copies. Then the tier rule: Legendary, Mythic, riders, top-spin items. The same check also decides
whether a crate open can roll an etching. In the forge's item picker, those copies show greyed in place with the reason ("Welcome items
can't be forged"). One unit test per exclusion.

## Eric (Dec 16 night): the first quest, "Play 5 games"
"After you play 5 games, make this the first one by default one of the quests that shows up when you make an account... this should be
the only quest that shows for your first until you complete it, and it's 5 games. And then what you get is you get some bonus amount of
experience, you get a small coin package, you get a single random forge thing... when you're finished, it shows like an on-screen thing
that tells you like, you know, where to go to like activate it. And then you also get a special crate that contains an item that is
etchable basically, and it can it's literally any available one, and just make that a new crate. But it doesn't even need I don't think
it needs like a shuffle thing for it... we already have a welcome crate, so this would have to be like the second one. That way it
guarantees someone plays 5 games, they get a special item. ...people might just farm that and then make new accounts until they get an
item... make whatever they get from that non-tradable from that particular crate. That item is marked as non-tradable. And actually,
let's just make it easier. No riders in that crate, but everything else is okay."
Director's calls: a new account's quest list shows only "Play 5 games" until it's done; then the daily quests start. Any finished game
counts (guests can't hold quests). Rewards (tunable in settings): +250 XP, 300 coins (earned coins), one Forge (random tier, the
Forge's odds; free, so no paid-loot-box rule), and the **Starter Crate** (name for Eric to change): one item, picked evenly from every
forgeable non-rider item (Legendary and Mythic, forgeable() true), opened with no spin (a straight reveal). It's the crate opening's
usual 25% etching roll. Its copy is marked never tradeable (a copy-level flag, `items.no_trade`; trades' holds read it) but is
forgeable. When the quest finishes, a pop-up says what you got and points to the walrus ("Take your Forge to the blacksmith in the
town shop"), with a "Go there" button.

## Eric (Dec 16 late): changes after the forge mockup
- **No lightning.** The sword moment is only the rank-up's light shining onto the sword, building, bursting, then the reveal. ("It doesn't
  fit with the rest of it like I thought it would.")
- **A unique sword**, its hilt blended with a chess-piece "forge" look, without the base looking like a piece's base (a trophy you can't
  hold). He wants 3 designs to pick from.
- **The quest** (replaces "the first quest" section above): no coins ("somebody could easily run a script that just like plays quickly
  and loses several games, gets those 300 coins, buys... crates and keys... and anything you get you would just trade"). It isn't the
  only quest any more: it's one of the quests every new account starts with, until it's done. Name: **"Item Forger"** (Play 5 games).
  Rewards: **a Forge** and **the Forge Crate** (renamed from the Starter Crate: one forgeable non-rider item, no spin, the copy never
  tradeable). Director's call: the +250 XP stays (nothing tradeable comes of it). Forges are never tradeable (they aren't copies).
  The vertical reward layout he floated is dropped ("we don't need that anymore").

## Eric (Dec 17): the Forge window
- The Forge button (the buy) goes at the bottom; the tier odds rows sit above it.
- The "which items can be forged" line moves to just below the top explanation: italic, smaller, a lighter color.
- With no forgeable item, the button stays in place, greyed, with a short reason why.
- The real build adds a line to the players' Handbook on which items can be forged.
Eric: "Forge should be at the bottom, like the button you actually press... the rarities above it... if you have no forgeable items
available then again it's greyed out with a little reason why... we'll just add somewhere in the handbook like which items... it'll go
right below the top explanation thing, but just put it in kind of like more italic... lighter color... smaller text."
(Sent to the sword designs helper, same job.)

## Eric (Dec 17): the sword
He saw the Checkered Blade (design C) and likes it: "This is a great design." One change: the pommel becomes the king piece's crown,
upside down (the cross pointing down), since the queen's crown didn't read clearly. "make it look more like the head of the king
piece... make it an upside down king piece instead... By piece, I mean like just the crown of the king." Design C is the likely pick;
the flow video uses it. (Sent to the sword designs helper.)

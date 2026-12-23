# Eric, Dec 23 (voice, while driving): easier bosses, the save back in the tower, the chest, the town's levels

Eric had one person play test and was surprised. His words, cut to what each job needs:

- **Bosses:** "we do need to definitely make sure that the lowest, like very easy for like bosses is like 600 or whatever. Like it's got to be like stupid easy." "And in the battle tower, we may even need to nerf it a little more. I was surprised to have this guy lose on the first fucking round to Big Boy. Like that's supposed to be like a free as hell match."
- **Dungeon:** "I guess we need to nerf the dungeon a little bit too. Just dial the numbers down."
- **The save:** "We need to turn back on the God King saving in Battle Tower, which I honestly think is my fault. I think I had that disabled … Like once per game, he still does his save. Or sorry, now we're referring to it as the champions, not the God King."
- **Town levels (not decided):** "every time you beat someone in the town … they get bumped up to the next rating difficulty … I kind of like the idea they just go like a flat 100 points … if you lose, it goes down. If you win, it goes up … a little information thing that we can click that shows … a check next to each level of difficulty, or like your highest level that you have, or like where it currently is in Chess Town". He also likes "a little bit higher than their hidden MMR", and "I'm not totally sure".
- **The chest:** "you get a chest, this welcome chest … you get a full set of … basically one of every different random thing, except for a rider. No rider … Non-tradable, of course … I don't want to make it like a really complicated build … it's easy to differentiate … you should have a filter for like tradable versus non-tradable in like your items owned … which we probably already have … you just won. Now, after you get it, you know, you can open it, you get a few items, and then ideally … walk the player, be like, here, you just got these items, here's your locker, here's where they are, like kind of do another walkthrough. We could even have another helper do that component of it."

Every job: `rules-common.md` applies; fresh branch from main; hand back sha, title, `pr-body.md` (at most 30 lines), what you left out; don't open the PR.

## A. Easier bosses and dungeon: `claude/bosses-easier`
1. **Very easy:** `BOSS_DIFFICULTY` very-easy plays at 600 (Maia's lowest) and with a looser draw, as the tower's first floors have (`BATTLE_TOWER.carelessDraw`, `giftPieces`: never a queen for nothing). Its powers' own brain too. "Stupid easy" means someone who barely knows the rules wins more often than not.
2. **Whoever has never picked a difficulty** gets Very easy, not Medium (1600!), in the town's challenges and Boss Battle. A pick already made stays.
3. **Tower:** floor 1 is a lone boss at 700 (600 + `bossesBonus` 100). Make the first floors easier: 600 with the loosest draw on floor 1, the lone boss's +100 only from about floor 11, the climb to 10 gentler. From 20 on as now.
4. **Why did a person lose floor 1 to Big Boy?** Check what really plays there: his powers against a beginner (does his ult or blocks win games on their own?), and what a device that can't run Maia falls back to, and how strong that is. Fix what you find if it's a number; else tell me.
5. **Dungeon** (`dungeon-tokens/maze.ts`; the server's copies too): Jingle 600, Tinsel 600 (was 700), Sprout, Cocoa and Nutmeg 750 (900), Holly 1000 (1200), Santa 1600 (1800, `SANTA_MATCH`). The Abominable Snowman stays at 1800 (Eric's rule). This replaces his Dec 21 "I would not" on Holly.
6. One sim at one setting: a 600 and an 800 player against floor 1, floors 2 to 5 and Very easy with three bosses (Big Boy among them), and the dungeon's own sim for 800 and 1200. Report win rates before and after. Aim: the 800 player wins floor 1 at least 95%, the 600 player at least 85%.
Handbook numbers follow from settings; check them. Lane: light plus the sim; `docs/areas/battle-tower.md`, `bosses.md`, a note of at most 150 words.

## B. The champion's save in the Battle Tower: `claude/tower-save`
The Last Stand comes on tower floors again, once per floor, for every champion, alone and in a party, with several bosses too (`runner.ts` `lastStandFor`, the `towerFloor` guard; Eric's Nov 19 "no save in tower" and Dec 7 are reversed by his words above).
- **The known problem (Eric, Dec 7):** "when he used it, he dies and then he can't use any of his moves." In the tower the champion also uses your items. The director's call: in the tower he comes back after the save, so your items keep working for the rest of the floor; the save itself is spent for that floor. Reuse how he returns after a form change if that fits; keep it simple.
- Same bar, same first-moves rule and same "a boss's power changed the board" rule as in Boss Battle.
- Look at him saving at every key size with one, two and three bosses: nothing covers words, the bosses' cards or the items line. The tutorial's Battle Tower part and the Handbook must stay true (say what changes in their words).
- The shop's Second Stand item stays off. A test that a floor without a save today now has one, solo and party. `docs/areas/battle-tower.md`, `god-king.md`. Read by a second helper before it merges. List each changed check, old → new.

## C. The Welcome Chest and the locker walk: `claude/tutorial-chest`
Start from `claude/tutorial-kit` (read `tutorial-common.md` and `tutorial-kit.md`; the kit's helper keeps the runner, the checklist and the progress table; **you take over the prize**).
1. **The chest,** for finishing all five parts: one random item for each slot crates give (head, face, skin, weapon, outfit, board), **never a ride**, each drawn with the usual rarities' odds, all "Not tradeable". Once per account ever. **It opens right away** (this replaces "level 5" for this chest only). Reuse the crate, the opening screen and the non-tradeable copy as they are; "I don't want to make it like a really complicated build". Odds shown as every crate's are. Called the Welcome Chest.
2. **The locker walk,** right after it opens, with the kit's narrator: here are your new items, here's your locker, tap this one, put it on, there's your pawn wearing it. About a minute, same skip. Script first (`notes/tutorial/chest.md`), a mockup for Eric.
3. **The filter:** what you own can be filtered by tradeable and not tradeable. Look at whether it's there; if not, add it in the filter's existing place.
Full lane: stored data and odds, so an independent review. Behind `TUTORIAL.live` like the rest. English only until I say it's settled.

## D. Each boss's level in the town: `claude/town-levels`, mockup and plan only
Nothing is built until Eric says yes. The director's proposal: in the town each boss has his own level for you, starting at 600 and shown as his bar's level; a win raises him 100, a loss lowers him 100, never under 600 or over 2500; stored with your account. Boss Battle keeps its five difficulties. A small button on his card in the town and on his Boss Battle tile opens a small panel: the five difficulties with a check beside each one beaten, his level in Chess Town now, and the highest you've beaten there.
- First: what a town challenge plays at today and who'd be moved by this; what XP, coins and tokens pay by level (no gain from losing on purpose); what's already stored (`ribbonAt`, `unlocks.ts`).
- Mockups with the game's own parts: the card and the panel, phone and 1536 x 730, light and dark, on `stills/town-levels`; the plan in `notes/town-levels-plan.md`, at most 40 lines, with the other way (his level follows your hidden rating, a little above it) weighed in five lines.

# After the tutorials: a board, an etching, and a player who has seen everything once

Read `rules-common.md`, `docs/areas/tutorial.md`, `docs/areas/shop.md` (boards), `docs/areas/scoresheets.md`, `docs/rules/writing.md`, decisions 2026-12-27-tutorial-crates and those on the Welcome Chest.
**Eric (Dec 30, by voice, shortened):** "let's make a new crate, a chessboard crate that contains all the boards ... when you finish the tutorials, you get a chessboard crate as well ... just a very special, maybe we'll bring it back later, but it contains every possible
[board], with the rarer ones, even like the limited ones being in it ... make sure the fucking chest opens up, it loads properly. Like it seems like we deal with issues where it's kind of buggy when it opens up. And then ... when you open that one, it can show you where. I
feel like we should do the same thing for an etching too. We might as well give a free etching ... here, your first etching is free, so go ahead and use it on one of these items, and it picks one of the items you just got, or those are the only ones you can pick from, and then
it does its normal thing for rarity ... we kind of need a helper to come up with its own design for it, but it shouldn't be too long ... we just keep it as is, which is like it does it automatically once you've completed the steps necessary to trigger the next part ... if I'm
missing any key item walkthroughs, let me know ... the goal is, after the tutorials, you kind of have one of everything, you kind of understand everything."

**This job is the design and its pictures; then stop and message me.** Branch `claude/new-player-gifts`, stills `stills/new-player-gifts`. Real screens on a local server where they exist, mock-ups where they don't.
1. **Lay out today's order** of everything a new player gets and is shown, from the first tutorial to the end (five crates, the locker walk, the Welcome Chest, the champion, the Item Forger quest's etching and Forge Crate after 5 games), with how long each takes.
2. **Your order with the new things in it.** Short: each stop is one sentence and one tap where it can be. Suggested: all five done → Welcome Chest → Chessboard Crate → it takes you to the Boards tab once, where a board is set for White and for Black → "Your first etching is
   free": pick one of the items you just got that can be etched → the blacksmith hammers it → done. Any stop can be left and picked up later from the checklist, like today's chest. Nothing opens over a match.
3. **The Chessboard Crate.** Every board there is, with better boards rarer; show the chances you propose for each. A board from it can't be traded, and can't be one the player already has. Given once an account, not sold, and easy to bring back later (one switch, its own crate id).
   Fire & Ice: draw it both ways (in the crate at the rarest, or only from the Stranger); I've asked him.
4. **The free etching.** The normal roll (60/28/10/2). Say how it sits beside the Item Forger quest, which gives one after 5 games: keep both, or move the quest's? Recommend one. It uses the new blacksmith flow (`claude/etchings-blacksmith`, pictures `stills/etchings-blacksmith`) and can't go live
   before etchings are turned on: say what a new player sees until then.
5. **What else is missing.** List every kind of thing a player can own or do with items (champion and its colors, rides, riders, icons, boards, etchings, colors and purity, trading, the town's shops, tokens, quests) and for each: do they have one after the tutorials, and has anything shown them where it is? Name the gaps, best first, at most
   five, each with a one-sentence fix. (Eric left rides out of the chest on purpose.)
6. **"Loads properly".** Find out why these openings have been buggy: read the past fixes (free crate, chest, capsule), try them on a slow phone and a slow connection, and list what still goes wrong. Everything an opening draws is ready before the lid moves: say how the new crate is held to that, with a test.
Pictures at 390x844 and 1366x768, in order, plus one clip of the whole run if you can. Then: your order in ten lines, the odds table, the gaps, and what building it takes in parts.

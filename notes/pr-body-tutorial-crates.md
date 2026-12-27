Each finished tutorial gives one free crate, once per account and tutorial, ever. It opens by itself before the end card. The walk through the locker now follows the first crate instead of the Welcome Chest.

**How it works**
- The crate is any a bonus can be (14 today), each equally likely, at its own odds. No key, no bonus item, no quest or stat. It opens in Belgium too.
- The server decides: one ledger op a part is the state, with no schema change. A retry, a second tab or another device gets the same item.
- The item can never be traded or forged (its copy says `tutorial:<crate id>`).
- One left unopened, or whose item never showed, waits on the list. So do the crates for parts finished before this. A real match that starts closes the crate, the list and the Welcome Chest, and the crate waits. If its code doesn't load, the end card still comes.
- The walk works for an item of any slot, plays by itself once, and has the shop's side columns on a computer. Back on the item does what its button does. The chest's last button opens the real locker.
- `TUTORIAL.crates` turns it off; the walk then follows the chest again.

**What players see**
- List: "Each tutorial you finish gives you a free crate.", "Show odds", "Open crate", "Your free crate is waiting.", "Show me around my locker" (greyed while you have no item from a crate), "Your free crate is on its way." (the server hasn't got the finish yet), "It couldn't open. Try again."
- Odds: "The first time you finish each tutorial, you get a free crate that opens right away. It's one of 14 crates, each equally likely, at that crate's own odds. The item can't be traded or used at the Forge. It never comes with a bonus item or an etching." "Series crates: …" "Boss crates: …" "To see a crate's own odds, tick "Show unowned" on the Crates tab in Shop & crates, then open its page."
- Opening: "Your free crate", "Free crate!", "We couldn't open it right now. It's waiting for you in your list of tutorials."
- End card: "Finish all five to open a Welcome Chest." → "Each tutorial gives you a free crate, and all five give you a Welcome Chest."
- Walk, new or changed: "You got a new item. Let me show you where it is." "This is your locker. Anything you get from a crate goes here." "Let's try your {item}. Tap it here." "There's your pawn riding it. Other players see it too when you play." "There's your pawn wearing it. An outfit covers everything else you have on." "That's your board now. You'll see it in every game you play." "Items from the tutorials can't be traded. This button shows every item you own that can't be traded."
- Refusals: "Finish this tutorial to open its crate." "Welcome and tutorial items can't be forged." "This was a free welcome or tutorial item, so it can't be traded."
- The Handbook has a line on the crates, and lists them with what never trades, once the tutorials are live.

**Changed checks, old → new** (none guards a rule in `docs/rules/eric.md`)
- `welcome-chest.spec.ts`: the walk after the chest → the real locker and no tutorial (3 tests; the walk's checks are in `tutorial-crates.spec.ts`). The first item worn after the walk → removed there, checked in the new spec. The opened chest's button plays the walk → greyed.
- `tutorial-kit.spec.ts`: a finished part's row "Play again" → "Open crate" or "Play again" (a slow machine opens it). End card's old line → the new one, and its smallest phone 360 x 640 → 320 x 568.
- `tutorial-progress.test.ts`: only the fifth finish waits for the server → every one does with crates on; the old check runs with them off.
- `tutorial-kit.test.ts`: a match closes an open tutorial → the list and the Welcome Chest too, and a reconnect leaves the list open.
- `tutorial-walk.ts` (helper): also taps a crate's button. `account-hunt-lib.ts`: also opens tutorial crates.

**Tests:** new `tutorial-crate.test.ts` (core, server), `tutorial-crates.test.ts` (app), `tutorial-crates.spec.ts`. Full lane, with an independent review; each of its four bugs has a check that fails on the code before the fix.
Stills: branch `stills/tutorial-crates`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

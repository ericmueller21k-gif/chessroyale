# The Welcome Chest for finishing the tutorials, and a short walk through the locker (admins only)

Eric, Dec 23: finishing all five tutorials gives "basically one of every different random thing, except for a rider", none of it
tradeable, then a walk shows where it went. Players see nothing of the chest until `TUTORIAL.live`.

**The chest:** a random head, face, skin and weapon item, once per account ever, with no key and no wait. Its page shows every item's
chance. An unopened one waits in the Crates tab. Its items can't be traded or forged. It has a drawing of its own, `WelcomeChestArt`. The Christmas Tree Tee, the only Common skin, is left out
(`WELCOME_CHEST.leaveOut`), so every chest gives an Epic skin. An answer lost during "Opening…" shows the same items the next time.
**The tutorials' list** (#1697) shows the chest's picture and says "Yours to open." when it waits. The list, home's card and the Crates tab agree.
**The walk:** seven boxes on the real locker, about 50 seconds, with the kit's narrator and skip. What you put on stays on.
**The locker, for every player now:** All / Tradeable / Not tradeable over the items. On a phone the rows sit closer, so the first items
stay whole.

**Stored data:** no table and no migration. One ledger op, `welcome-chest:<ledger id>`, is the chest's whole state. Its condition is the
kit's `tutorialsDone`. The roll is the crates' own, one `CrateDef` a slot, with the Beta Crate's odds.

**For the review:** `server/src/welcome-chest.ts`, `core/src/welcome-chest.ts`, and `earned` in `api.ts`, which only test servers read.

**Changed checks:** none. New: core `welcome-chest.test.ts` (7), server `welcome-chest.test.ts` (8), app `welcome-chest-waits.test.ts` (3),
`e2e/welcome-chest.spec.ts` (6).

**Left out:** outfits and boards, which have one item each today (they join at three); the translations; a check on Eric's phone.

**Pictures:** branch `stills/tutorial-chest`: a phone, a computer, the tutorials' list and the Crates tab, and every key size in light and dark.

**Lane:** full (stored data and odds): the `full-e2e` label and an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvLN71FjVz5jdNXUmy

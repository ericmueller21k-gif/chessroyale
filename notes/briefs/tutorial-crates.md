# A free crate after each tutorial part (Eric, Dec 27)

Read `rules-common.md`, `tutorial-common.md`, `notes/tutorial/chest.md`, CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/areas/tutorial.md`,
`docs/areas/shop.md` (bonus crate, Welcome Chest, forge). Branch `claude/tutorial-crates` from main. Tutorials are admins only.

**Eric's words:** "Let's add a free crate with a non trade item after doing EACH part of a the tutorial. Just pick randomly between every single available crate
equally, idc cause the items can't be traded so it's fine. They should open right away meaning move the locker part of the tutorial also to after the first
crate opens ? Unless u got better idea lmk"

**What it is (my calls, tell me if one is wrong):**
1. Finishing a part (played, not skipped) gives one crate, once per account and part, ever. It comes from `bonusPool()` (core `bonus-crate.ts`: every series and
   boss crate, each equally likely, at that crate's own odds; not the Mythic or Claus Crate). You get its item, never a crate or a key. It never rolls a bonus.
2. The item can never be traded or used on the Forge, as the Welcome Chest's (`WELCOME_CHEST_ID`: look at every place that reads it: tradeable, forge, "Can't be
   traded" filter, download, account deletion). It takes no key, counts for no quest, stat or ladder.
3. **The server decides**, one ledger op a part (`welcome-chest.ts` is the pattern: the op's own key lets it in once; asked again it answers the same item; earned =
   that part's row is finished). Rolled by the server only. No schema change if the ledger can carry it; if it can't, stop and tell me.
4. **It opens right away:** the part ends, the crate opens by itself on the screen (reuse the crate opening the bonus crate uses, with that crate's own look), the item
   shows, and then the part's end card with "Next: …". No tap to open.
5. **The locker walk moves** to right after the first crate an account opens here, whichever part it was, with that item, so they wear it in the next ones. It must work for
   whatever came: a hat, skin, weapon, ride, board, … each slot (`tutorial/chest/index.tsx` picks a head item today). Its words change from the chest to
   the crate. It plays by itself once; the list can still play it again. The Welcome Chest stays after all five, with its items and champion, and no walk; its last
   button goes to the locker for real.
6. **Never lost:** app closed, offline, or the answer lost before it opened: the part's row in the list (`Checklist.tsx`) says so with an "Open crate" button in Play's
   place. The same for a part finished before this existed (Eric has finished some).
7. **Said plainly:** the list says each part gives a free crate, and by it "Show odds" (one of N crates, each equally likely, at that crate's own odds: core
   `bonusOddsLine` is the model; a disclosure must be exact). The Handbook's tutorial/crate lines too, if they'd be untrue without it. Belgium: free, so open there,
   as the Welcome Chest.
8. A switch in `TUTORIAL` (settings.ts) turns the crates off, and then the walk comes after the chest as today.

**Mockup first** (push `stills/`, message me, keep building): the list with its crates, the crate opening after a part, the walk's first step with a non-hat item, at
phone 440 x 786 and the whole computer page 1886 x 959, 2x.

**Lane: full** (what accounts own). Tests: core (pool, equal odds, the switch), server (once a part ever; three tabs; a retry; unfinished or skipped gives nothing; never tradeable,
never forgeable; account deleted), e2e (a part finished → crate → walk the first time only → end card; the row's "Open crate" after a lost answer), every key size for the
new states. Light tests first; keep the e2e short with the test switches the chest's spec uses. Another helper is on `tutorial/crowd/` (`claude/crowd-rank-example`): don't touch that
folder. New words in English (translated later). Update `docs/areas/tutorial.md` and `shop.md`, a decision note under 250 words. Stills out in a last commit.
Message the director: head, PR text under 40 lines (player lines word for word, changed checks old → new), what you didn't check. If you find a way to abuse it, tell me by
message only, never in a file. An independent reviewer comes after you. Don't open a PR or wait on CI.

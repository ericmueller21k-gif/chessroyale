# The Welcome Chest: a random champion and one great item for sure (from the director, Dec 26)

Eric, Dec 26: "we should add a random champion [capsule] as well ... this one should be non-tradable when you finish the tutorials. Like, we really want to incentivize players to play the tutorials." And: "we should have one mythic or one like legendary item guaranteed from your chest opening. It can just be random, like you're for finishing this tutorial."

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md` (on `claude/director-notes`), `docs/areas/shop.md` (the Welcome Chest, the Welcome Champion Capsule), `docs/decisions/2026-12-23-welcome-chest.md`, `packages/core/src/welcome-chest.ts`, `champion-capsule.ts`, `crates.ts` (`rollCrate`, `fischerOdds`, `itemChance`), `packages/server/src/welcome-chest.ts`, `champion-capsule.ts`, `ledger.ts`, `packages/app/src/welcome-chest/`, `packages/app/src/champion-tab/WelcomeCapsule.tsx`, `odds.ts`.

**What it should be**
1. **One item is always Legendary or Mythic.** Today each of the four slots (head, face, skin, weapon) has the ordinary 2%. Roll the sure item first: its tier by the crate's own 80/20 (`fischer`), then each item of that tier over every slot of the chest equally likely (today 4 Legendary, 3 Mythic; no skin is either). Its slot gives that item; the other three slots roll as today, so more than one is possible. Read the counts from the data, never write them down.
2. **A random champion, in the same chest.** The capsule's own roll (`rollChampion`, `WELCOME_GIFT.championCapsule`'s list, never a champion and color the account already has), `noTrade: true`. It's separate from the Welcome Champion Capsule every account gets, which stays. In the **same ledger op** as the items, so it's all or nothing and once per account ever; a retry, a second tab or a lost answer shows the same champion and items. A color bought at the same moment rolls again, as the capsule does. Every champion in every color owned already: the chest still opens, with the items only. A switch in settings (`WELCOME_CHEST`) turns either part off.
3. **The chances shown stay exact.** The chest's page shows each item's true chance with the sure item counted (work it out, don't estimate; prove it against a seeded simulation of `rollChest`), says in one plain line that one item is always Legendary or Mythic, and shows the champion's chances with the odds window the capsule already has.
4. **The opening** shows the champion last, with the capsule's own reveal, then goes on to the locker walk. Reuse what exists; no new effects. The walk's words count the items: check that every line is still true.
5. The checklist or finish page's line about the prize says what's in it, in few words, if it lists contents today.

Check: Belgium's rules for the capsule and the chest (does either differ there? keep them as they are now), the Handbook, `Legal.tsx` and `reports/random-items-rules.md` where they describe the chest, "download my data", deleting an account, `docs/internal/handbook.md`.

Not yours: `tutorial/Stage.tsx`, `Opening.tsx`, `runner.ts`, `Checklist.tsx` (another helper has them; if the prize line lives there, send me the words instead), and the boss, crowd, duel, tower and squads parts.

Full lane (odds and what accounts own): a fresh reviewer reads it afterwards. Label `full-e2e`. Tests: unit for the roll (always at least one, the shown chances against 200,000 seeded chests, the switch), server (once ever, retry, second tab, everything owned, the champion never tradeable), and the existing `welcome-chest.spec.ts` extended, with the layout watch's own check at every key size. List each changed check, old to new. One decision note of 250 words or fewer, with his words.

Branch `claude/tutorial-chest-prizes` from main. Stills for Eric in a separate last commit (deviceScaleFactor 2): the chest's page, the sure item's card and the champion's reveal, on the phone (440x786) and as whole computer pages (1886x959). The PR's head is that commit's parent.

Report by message to the director: the head, a PR text of 40 lines or fewer, the new chances as a short table, every new line of text, what you didn't check. About two hours. Anything about how it could be misused goes in the message only, never in a file.

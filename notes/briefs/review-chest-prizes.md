# Review: the Welcome Chest's sure item and champion (Dec 26)

Read `rules-common.md`, then CLAUDE.md, then `tutorial-chest-prizes.md` (what was asked). You didn't write this: read it as a stranger. Full lane:
odds and what accounts own.

1. Branch `claude/chest-prizes-ready`, started from `origin/claude/tutorial-chest-prizes` (tip a910357be): merge it into yours (plain), then
   origin/main. #1852 and #1853 may land while you work: merge main again once before you finish.
2. Read the whole diff. Above all:
   - the roll: one item always Legendary or Mythic; 80/20, then each item of the tier equally likely over every slot; the other slots as before;
     an item can't come twice; both switches in every mix; the shown chance of each item, worked out by you on paper or by your own short
     script that doesn't use the app's function, against the page's numbers;
   - the ledger op: all or nothing, once per account ever, a retry, two tabs, a lost answer, a champion bought at the same moment, every
     champion in every color owned, an unearned chest, a chest opened before this change (it gets nothing more, and nothing breaks);
   - never tradeable, forgeable or giftable, the champion too; the download and the deletion of an account; a champion's ownership once;
   - the page and the opening: exact words (`docs/rules/writing.md`), every key size, light and dark, reduced motion, the owned-all row,
     the plain window when the champion's opening doesn't load, no second tap needed anywhere;
   - `languages-shop.spec.ts` guards one of Eric's rules: its change must only add. No other guard changed.
3. The 200,000-chest test takes about 28 s: bring it under 6 s with fewer chests and a bound that still means something (say which).
4. Fix what's real yourself, one commit per finding, with the check that would have caught it. Run only what you touch, plus
   `welcome-chest.spec.ts` on phone and desktop once at the end. No stills on the branch.
5. Message the director: findings (each: fixed or why not), the head, changed checks to add to the PR text, what you didn't check. Don't open a PR.
A fair-play or money weakness never goes in the repo: message only.

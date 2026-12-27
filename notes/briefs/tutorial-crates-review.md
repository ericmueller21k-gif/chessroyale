# Review: the tutorials' free crates (Dec 27)

Read-only, independent. Branch `claude/tutorial-crates` against main. Read `rules-common.md`, the brief `tutorial-crates.md` (what Eric asked and my calls), the
PR text `notes/pr-body-tutorial-crates.md`, `docs/areas/tutorial.md`, `docs/areas/shop.md`, CLAUDE.md, `.claude/LESSONS.md`. About 40 minutes, no fuzz marathons.

Form your own view; the author's checks are claims. Look for real bugs, each with how it happens:
1. **Ownership:** one item a part and account, ever, through retries, tabs, two devices, a lost answer, sign-out or a switch of accounts in the middle, account deletion. Anything that
   gives an item without the part finished, or loses one that was earned.
2. **Never tradeable or forgeable:** every reader of `items.crate` in core, server and app (trades, forge, etchings, filters, admin pages, profile, download, stats, refund and dispute
   tools). The stored value is `tutorial:<crate id>`: find any place that looks a crate up by that value, sorts by it, or would show it raw.
3. **The odds words are exact:** 14 crates, equal chance, no bonus, admins the same.
4. **The flow:** part ends → crate → walk (first time only) → end card, with Save & exit, Skip, Back, Escape, offline, a slow answer, reduced motion, another part begun meanwhile, a real match
   or an invite arriving. `TUTORIAL.crates` false and `TUTORIAL.live` false for a player.
5. **The old chest:** still opens once after all five, its last button, nothing left that promises a walk.
6. Player text: American, true, `docs/rules/writing.md`. Guard tests in `docs/rules/eric.md` untouched. The changed checks lost nothing worth keeping.

Another PR (#1849) and main are not yours. Don't push, don't open or comment on a PR, don't wait on CI. Report by message to the director: findings with severity (bug / should fix / nit),
`file:line`, the scenario and the smallest fix, and what you didn't check. A way to abuse coins, items or accounts that works today goes in that message only, never in a file.

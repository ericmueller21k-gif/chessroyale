# Independent review: the bonus crate opens itself (`claude/bonus-crate-opens`, sha 80cff679c05a42bd3d493144e9d56d4b5d53dfad)

Full lane (what an opening gives, and the ledger). Read-only: you change no code on that branch. Read `notes/briefs/rules-common.md` and
`notes/briefs/wave2-common.md` first (branch `claude/director-notes`), then `notes/briefs/bonus-crate-opens.md`, the PR text
`notes/pr-body-bonus-crate-opens.md`, the decision note and `docs/areas/shop.md` on the branch.
Eric, Dec 23: "you still get the crate, but it automatically opens it right there. So there's never an opportunity for you to actually sell it."

Check these, each with a failing case you ran if it's wrong:
1. **One opening, one ledger write:** both items land together or not at all. A retry after a lost answer, two presses at once, two tabs and a full
   locker give the same two items, never a third, and never charge a second crate or key.
2. **The odds:** 25% of series and boss openings, each eligible crate as likely, that crate's own odds, no bonus from a bonus, none from other crates
   (Welcome Crate, Claus Crate, claw machine, chests: say what each does before and after). A seeded run of your own, not the author's.
3. **Bonus crates and keys already held** open as before and roll no bonus. Rolling the app back a version, and an old open page against the new
   server, lose nothing.
4. **The item itself:** etching, tradeable flag, history and what trades, the locker and quests read are the same as for an ordinary opening.
5. **Leaving part way, a reload, a slow or failed picture, reduced motion:** the player always ends at the card with both items.
6. **The words** (odds line, Handbook): true to the code, plain American English (`docs/rules/writing.md`).
7. The changed checks in the PR text: none loosened without a reason.
Not yours: how the reel spins and teases. It's Eric's own design and stays.

Break the two most important guards on purpose, and check that a test fails for each. Run only the touched packages' tests and
`e2e/crate-banner.spec.ts`, not the whole suite.

**Report** by one message to the director (session_01JuCWRvS8s1R844zXALBNfq): MERGE or FIX FIRST, findings ranked with the failing case and a fix
each, and what you didn't check. A weakness that works on the live game today goes in that message only, never in a file (the repo is public).
Push nothing. About 45 minutes. Then wait: a delta review and the shop odds (`claude/shop-odds`) may follow.

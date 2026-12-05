# Independent review: PR #1277, boss-crate riders

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: it changes crate odds. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1277, branch `claude/boss-crate-riders`, head db7f8718.
Briefs on `claude/director-notes`: `notes/briefs/boss-crate-riders-build.md`, `notes/briefs/riders-fix-round.md`. Decision note in the
PR: `docs/decisions/2026-12-05-boss-crate-riders.md`.

Eric's rules for this (Dec 5): the five non-boss rides come only from boss crates (the Weekly Cup chest dropped them); a rider tile is 2%
of a boss-crate open, taken from Common 40 → 38; 10% of all boss-crate opens tease; a rider landing looks like a tease until its last
move; the boss's own ride from its own crate always comes in one of five exclusive colors (Pearl, Rainbow, Gold Leaf, Aurora, Galaxy),
each as likely, and the last four come from no other crate.

## Look hardest at
1. **Odds and the roll:** every boss crate's tiers sum to 100%; each rider 0.4%; the roll is the server's, seeded as before, and a
   retried open lands the same way (no stored-data or protocol change is claimed: check that how an open landed is really read back
   from the crate and item, never from the client); exclusive colors can't be rolled in any other crate, by `cleanLook` or by the
   locker; Beta Crate is back to its old 28 items and odds exactly.
2. **The strip:** the shown landing always matches the item granted (a rider shows a rider, a box shows its tier); a tease never ends on
   a rider and never grants one; the landing paths in `tease.ts` end exactly on the winner at every key size; reduced motion plays the
   plain landing; the click sounds once per edge.
3. **Everything that lists rides or colors:** the odds panel, the Handbook (both), the locker sort, the Weekly Cup chest, welcome/HunChess
   colorways, ride sounds (`SOUND_TO_MAKE`): nothing else still offers a crate rider outside boss crates or an exclusive color elsewhere.
4. **Screens:** the rider tile's silhouette and the reveal at every key size (stills in `notes/assets/boss-crate-riders/build/` and
   `fix/`); nothing hidden or shifting (docs/rules/eric.md).

## Output
Write `notes/review-boss-crate-riders.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report.

# Review: the tutorials' progress, claude/tutorial-kit at 5035bfacf (Dec 23): MERGE AFTER FIXES

**Before merging**
1. `Stage.tsx` `leave` and `in-a-row.tsx` `close()`: one `onLeave` that throws stops the ones after it, closes the tutorial with no end card, and the part's finish is never sent (proved in Chromium). Catch and report each `onLeave` on its own, in both loops.
2. `progress.ts` `keep` / `unsent`: one storage slot, so Bo's finish wipes Ann's kept one on the same device (failing unit test). Keep the parts per user.

**Before TUTORIAL.live**
3. `tutorialFinished` returns early on the kept parts too, and nothing sends on the browser's `online` event: after an offline fifth part the checklist can say 5 of 5 with no chest until a reload. Return early only on the server's own list; send on `online`.
4. Storage refusing a write: the finish is never sent, though `keep`'s comment says it is. Keep a copy in memory.
5. An online match under a tutorial would take its clock from it: net.ts:713, squads.ts:617 and :1199, link.ts:58 and :138 read `Date.now()` (by reading). Use `deviceNow` there, or close the tutorial when a real match starts.
6. A part whose code doesn't load has "Try again" and no way out; Escape does nothing (seen). Back isn't held until the part runs.
7. Tests that pass with the code broken: (a) the finish's UPDATE no longer limited to the account; (b) `if (me() !== user) return;` taken out of `send`.

**Notes**
8. Two tabs, two accounts: the finish carries no account id. Send the user id and refuse a mismatch.
9. A part renamed later drops out of everyone's five: rename its rows in the same change.
10. docs/areas/tutorial.md is linked but not on the branch; accounts.md doesn't name the table; no decision note for the progress.
11. Doc comments on the wrong thing: account.ts ("Your quests…" above `noteTutorials`), game.ts (`still`).

**Right as written:** the table on an old and a set-back schema, two finishes at once, a replay, guests and deleted accounts, all five as SQL, the gate on the server, download, deletion, the app load's cost, the fifth card's wait, the device's clock back on every way out tried.

## The delta, 5035bfacf..0c334ac42 (Dec 23; written in by the director from the reviewer's message)
**MERGE for 0c334ac42, once CI is green.** Findings 1 to 8 and 11 fixed in the code; 9 and 10 come with the docs. Before `TUTORIAL.live`:
- **A.** Finding 2's test doesn't guard it: with the bug put back in progress.ts `keep`, tutorial-progress.test.ts still passes, as the copy in memory
  (`here`) holds the part. Add a page load (resetModules, a new import) between Bo's finish and Ann's return.
- **B.** New: two tabs on ONE account can lose a finish (`unsent` prefers `here` over storage, so the next `keep` writes over the other tab's). Use
  `here` only when a storage write has failed; else read storage. Shown by a failing unit test.
- **5, left over:** a tutorial opened over a match already connected isn't stopped, and squads.ts:617 still uses `Date.now()`. When Settings and the
  tower's door get their buttons, refuse to open during a live match, and change that line.
- light.ts per frame: 0.3 to 0.4 ms. `quick` and `at` can't be used by a player on the live site. The privacy date is set on the day it goes live.

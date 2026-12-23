# Review: the Welcome Chest, claude/tutorial-chest at 5bd57abf3 (Dec 23): MERGE AFTER FIXES

No bug found in the grant, the roll, the odds or the trade locks. What's left before merging is two missing tests and the kit.

**Must fix before merging**
1. The locker's filter has no test that would notice it broken, and every player gets it at the merge. With `stackNever` (`Crates.tsx:1869`) always true, "Tradeable" is
   empty for everyone, and `welcome-chest.spec.ts` "opens once" still passes (run in Chromium): its account holds only chest items. Add one tradeable copy to
   that test and check it's under Tradeable only.
2. `earned` (`api.ts:1204`) is right today: with `TUTORIAL.live` on and no TEST_SWITCHES, a player's `earned: true` got 400. No test holds it: with
   `testing &&` taken out, all 12 unit tests pass, because the test stops at the 404 before it. From then on any player could open the chest unearned.
   Test it with the live switch on, or as an admin.
3. The branch can't go green yet: `keydown-layout-effect.test.ts` fails on the kit's `Stage.tsx:81` (the PR body says so), main conflicts in `friends.ts` and
   `solo.ts` (neither is in the chest's own diff), and no CI run exists for this branch.

**Follow-up, before TUTORIAL.live**
4. A player who leaves while it says "Opening…", or loses the answer and reloads, never sees the cards or the walk (seen in Chromium). The four items are in the
   locker and the chest's row is gone. Trying again on the same page does show the same four items.
5. More guards no test holds (each broken alone, all 12 still pass): `seen` ignored in `api.ts` (the walk asking for its items would open an unopened chest);
   the locker's `TUTORIAL.live || admin` (the row would show to players); a roll that never gives a Mythic (the odds test allows 1.5 points, a Mythic is 0.2 to 0.4%).

**Notes**
6. For the director: 74% of skin rolls are the Christmas Tree Tee, the only Common skin; none is Uncommon, Rare, Legendary or Mythic. The page shows it truthfully.
7. Once live, every locker read costs one more database read for every player, opened or not. It runs beside the others and searches by key. `profileOps` could carry it.
8. Two more changes also pass the 12 tests but do no harm today: the signed-in check in `earnedBy` (the kit writes no rows for guests) and the owner check on the
   answer (the items can't move). Dropping the chest from `FORGE_EXCLUDED_CRATES` passes too; admins would then see an etchings line on the chest's page.

**Checked and right**
- Once ever: four calls at once, a retry, a second device, items deleted since; one op, four legs, the ledger agrees. An account deleted and made again must finish
  all five again. A guest is refused even with five finished rows. A banned account is stopped at the gate before this route (by reading).
- Earned: the server's five finished parts, for that account alone (the kit's test catches that one broken). `seen` never opened a chest.
- The roll: 600,000 openings against the odds shown, every item in every slot within chance (worst 2.6 standard deviations of 42 items). Only Beta and Winter Crate items; none from
  Spring, Claus or the Mythic Crate, no ride, board or outfit. An item already owned is a second copy, in its own tile.
- Not tradeable: decided by the copy's crate, which nothing rewrites, so wearing it or signing in again changes nothing. Offers name copies by id and the server checks each,
  both sides, gifts too. The Forge refuses it. There is no selling.
- The account's download and deletion. No script or balance check needs a new entry: the legs are ordinary items.
- The filter: 403 copies of mixed kinds, on All, Head, Weapon and Ride: every tile in exactly one list, 18 to 33 ms a tap. The odds panel moved out of `CrateOdds` is unchanged.
- Old app on the new server ignores the new field; new app on the old server never gets a chest to show (both by reading).

**Run:** typecheck; the chest's 12 unit tests, 21 guards broken one at a time; 12 neighboring core and server files; 218 app test files (one failure, item 3); `welcome-chest.spec.ts` on the phone
project (4 of 4). Not run: the desktop project, the rest of the e2e, WebKit.

## The delta, 61cee2d0a to 5ef330b9e and 6051fb4ba (Dec 23): MERGE, once the kit is in and CI is green

Nothing left to fix in the chest's own code. No CI run exists for this branch yet. The coming merge of main and its four conflict files isn't read here.

**The five points, each guard broken once: every one now fails a test**
- The locker's filter (every tile "not tradeable"): `welcome-chest.spec.ts` "opens once" fails.
- `earned` read on the live site: "once live, a player's own word…" fails.
- The lost answer (the mark never set): "waits in the Crates tab until its cards have shown" fails.
- `seen` ignored, the locker's `chest` sent to every player or to admins only, a Mythic that never comes: a unit test fails for each.
- The kit's `Stage.tsx:81`: `keydown-layout-effect.test.ts` passes.

**The roll and the shown odds agree both ways** (150,000 openings each)
- `leaveOut` as set: 41 items, six Epic skins at 16.67% shown, 16.55 to 16.78% rolled. The largest gap, 3.2 standard deviations, moved to other items on three more seeds.
- `leaveOut` empty: 42 items, the Tee 74.07% shown and 74.16% rolled. The chest's unit tests pass with it empty too. With the setting ignored in the code, one fails.

**The mark on the device never gives anything** (in Chromium)
- Set by hand, on an unearned admin and on a plain player: the row shows, Open answers "Finish all five tutorials…", no items.
- Opened elsewhere, the mark left behind: the row shows, the same four items come up once more, then the row goes. Four items in all.
- Another account's mark on the same device: no row. Deleting an account clears its mark (`account.ts:1652`, by reading).
- Left during "Opening…": the row stays, and the same four items show the next time.

**Notes, none needed before merging**
1. Storage full or blocked: the row is gone at once after leaving mid-open, as before the fix. The items are in the locker and nothing breaks. A copy in memory, as the kit's
   `here` keeps, would hold it until the page is reloaded.
2. Opened elsewhere with all four items deleted since: Open closes at once and the greyed button says "Finish all five tutorials…" to a player who has. Rare.
3. A refusal doesn't clear the mark, so a hand-set row stays. Only the person who set it sees it.

**Run:** typecheck; the chest's unit tests as written and with six guards broken; 18 files of handbook, key listener, CI map and tutorial tests; `welcome-chest.spec.ts` on phone and
desktop (9 passed, 1 skipped by design), and on phone with two guards broken; six probes of the mark. Not run: the rest of the e2e, WebKit.

## The kit's merge 4b195042 and the chest's picture a279fc06d (Dec 23): MERGE after one small fix

**The fix: the tutorials' list says the chest is opened while it still waits.** After an answer lost on the way, or leaving during "Opening…", the Crates tab keeps the
chest (as fixed in the last round), but the list says "You've opened it." and its button plays the walk instead of opening the chest. Seen in Chromium: Crates row 1, the list
"Play again", the tap gives the walk. Nothing is lost: the cards still show from the Crates tab. Home's tutorials card has the same check, so it goes away too (by reading).
- Cause: `tutorial/Checklist.tsx:51` and `tutorial/TutorialsLink.tsx:14` read the server's word alone (`profile.locker.chest`), not `chestWaits()` (`welcome-chest/unseen.ts`).
- Use `chestWaits()` in both. Tried in a scratch copy: the list then says "Open", and the tap gives the chest's page. The app's typecheck and its 50 tutorial tests pass with it.
- `ChestButton.tsx:25` (the end card) is right as it is: it's read before any opening.
- For the test: in "waits in the Crates tab until its cards have shown", after the lost answer, check that `.tl-chest` in the list still has the class `ready`.

**The merge's hand-settled files are right.** Each conflict keeps both sides: `account.ts` (one import line), `Crates.tsx` (the chest's imports with main's `priceNow`; `keyPrice`
gone, as on main), `playwright.config.ts` (the testers' and the chest's admins). The remerge diff shows nothing else changed by hand.

**The picture is right.** The chest's own art in the list, whole and sharp on a phone in light and dark, with the gold edge showing on the dark row. The walk's replay from the list
is in the spec and passes. The spec no longer deletes the ledger's op before the earned test; that's safe, since each try gets its own new account.

**Before merging:** no PR and no CI run were found for this branch. The kit has two newer commits (11f8b845, 733da75f: a test, docs and `areas.json`), and merging them
conflicts in `e2e/areas.json`.

**Run at a279fc06d:** typecheck; 31 test files (the chest, tutorials, key listener, handbook, prices, CI map), 585 passed; `welcome-chest.spec.ts` on phone and desktop (9 passed,
1 skipped by design); one probe of a lost answer, as written and with the fix. Not run: the rest of the e2e, WebKit, the list's picture on tablet and computer.

## The last fixes c1efc3bf4 and the merge ebffe1cfb (Dec 23): MERGE, once GitHub is green

**The fix from the last round is in.** The tutorials' list and home's card ask `chestWaits()`, as the Crates tab does. After a lost answer the list says "Yours to open." and its button is Open; the spec checks both.
**Notes 2 and 3 are fixed too.** A refused open clears the mark, on a 400 or 404 only (by reading: the server answers those for the chest only when it opened nothing); a lost answer, a busy server or a limit keeps it.
A chest opened before with nothing left to show says "You've opened it."
**The merge is right:** its one conflict, `e2e/areas.json`, takes main's lines; the only difference from main there is the chest's own entry.
**One note, not needed before merging:** clearing the mark redraws nothing by itself. Open the chest from home, go back on the first card and leave the walk at once: "Tutorial 5/5" is still on home for a moment (gone 3 s later).
**Run at ebffe1cfb:** typecheck; 12 test files, 146 passed; `welcome-chest.spec.ts` on phone and desktop (9 passed, 1 skipped by design); two probes on phone. Not run: the rest of the e2e, WebKit.

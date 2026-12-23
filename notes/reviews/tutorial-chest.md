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

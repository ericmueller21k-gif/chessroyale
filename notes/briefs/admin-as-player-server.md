# The server treats an admin as a player when they ask for it

Read `notes/briefs/rules-common.md`, `docs/decisions/2026-12-30-admin-sweep.md` and `docs/areas/ops.md` first. Branch `claude/admin-as-player`, from main.
**Why:** Settings, Testing has "See the game as a player" (#1903): on that device every admin tool goes. The server still gives an admin's
account things a player doesn't get, so Eric's play isn't a true test. With the switch on, a play started from that device is a player's.
**What the server still does for an admin** (check each, and look for others): bosses that are admins-first (`BOSS_ADMIN_FIRST`) in the tower, the
dungeon, raids and the town; bonus and boss crates; etchings in crates; free or extra tokens; "+3 of each token" on the claw machine (that
button goes with the tools); anything else that reads `admin` on a play, a roll or a list.
**How (my call, say if there's a simpler way):** the app sends one plain flag with its requests while the switch is on; the server's one helper
(`playsAsAdmin(user, request)` or like it) is what those places ask. The flag can only take an admin's extras away: without `admin` on the account it
does nothing, and it never affects a permission check (admin pages keep working by their own check).
- A play keeps what it started with: turning the switch mid-fight changes nothing in that fight.
- Drawing switches (`?boss=…&wip=1` and the like) go behind the test switches too.
- A unit test fails when a new place in the server gives an admin an extra without asking the helper (as #1903's own test does in the app).
**Lane:** full (rolls and stored items): unit tests for each place both ways, one e2e. No new words for players. Update the decision's area page.
Report: sha, `notes/pr-body-admin-as-player.md`, the list of places found, and what an admin still gets on purpose.

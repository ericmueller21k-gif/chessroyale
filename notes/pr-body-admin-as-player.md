# An admin who sees the game as a player plays as one on the server too

"See the game as a player" (Settings, Testing) hid an admin's tools on a device, while the server still gave the account its extras. A play, a roll or a list asked for from that device is now a player's.

**Player-visible changes:** none for a player. No new words.

**How**
- The app writes the choice in a cookie, `hc_tools`, which goes with every request and live connection. Only a device whose admin used the switch has it.
- Every extra asks `playsAsAdmin` (server `admin.ts`). The cookie only takes extras away: it does nothing on a player's account, and no permission reads it.
- A lobby seat (Squads too) and a tower floor keep the way they began.

**Places that follow it:** bonus, boss and Forge crate pools; etchings; the claw machine; the shop's buys; the copies of every item (shop, locker, own profile and ladder row, the town, Ranked, Auto chess, trades, lobbies); the Item Forger quest, tutorials' crates, trading, Auto chess against people and test coin sales while they aren't open; the tower's bosses and quick wins; lobby test controls, practice mode and the ⚡ 🐟 🏆; the Hidden Boss's test bots; the server's test switches.

**Still an admin's on purpose:** the admin pages, the grants, the tower's jump, a chat line's Remove, staff's names, the test ladder if left on, what the account really owns. Admins trade only with admins, whatever the device says.

**The drawing switches** (`?sky=`, `?snow=`, `?report`, `?engine=old`, …) now count only where the test switches do; they worked in anyone's address. `?fps` and `?crowd` stay anyone's until the public opening (Eric, Oct 30). An admin's first page on a new device ignores the rest, and a reload has them. `?boss=…&wip=1` was behind the test switches already.

**Checks changed**
- `test-switches.test.ts`: `testSwitchesOn(env, user)` → `testSwitchesOn(env, user, request)`, same expectations.
- `admin-tools.spec.ts`: the same walk → also what `/api/shop`, `/api/locker` and `/api/me` answer before, during and after.
- New: `plays-as-admin.test.ts` (each place both ways; it fails when a new place asks `isAdmin` without a listed reason), and in `admin-tools.test.ts` the cookie and the drawing switches.

**Tests:** on b25e0706f, with main merged in: the typecheck passes, and so do all of the server, app and core unit tests (597 files, 10,072 pass, 4 skipped). Local e2e, run before the last two fixes and the merge: `admin-tools` on phone and desktop, `?fps` in a room, and three `?sky=` town tests pass.

Lane: full (rolls and stored items). Please add the `full-e2e` label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvb8MXKDP2Z5xmpWDa

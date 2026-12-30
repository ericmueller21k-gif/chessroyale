# An admin who sees the game as a player plays as one on the server too

"See the game as a player" (Settings, Testing) hid an admin's tools on a device, while the server still gave the account its extras. A play, a roll or a list asked for from that device is now a player's.

**Player-visible changes:** none for a player. No new words.

**How**
- The app writes the choice in a cookie, `hc_tools`, which goes with every request and live connection. Only a device whose admin used the switch has it.
- Every extra asks `playsAsAdmin` (server `admin.ts`). The cookie only takes extras away: it does nothing on a player's account, and no permission reads it. One money check does, `salesFor` (test coin sales, admins only), and the cookie can only close those sales.
- A lobby seat (Squads too) and a tower floor keep the way they began. A seat goes by the device that took it, even when another of their devices was already connected.
- Settings, admins only: while the 1 v 1 test ladder is on, a line under the switch says ranked games are against the test bot. Its space is always there. `/api/me` tells an admin's own account so (`testLadder`), by the check ranked uses, however old the sign-in; nobody else's answer has the field.

**Places that follow it:** bonus, boss and Forge crate pools; etchings; the claw machine; the shop's buys; the copies of every item (shop, locker, own profile and ladder row, the town, Ranked, Auto chess, trades, lobbies); the Item Forger quest, tutorials' crates, trading, Auto chess against people and test coin sales while they aren't open; the tower's bosses and quick wins; lobby test controls, practice mode and the ⚡ 🐟 🏆; the Hidden Boss's test bots; the server's test switches; the soundtrack's songs for admins only.

**Still an admin's on purpose:** the admin pages, the grants, the tower's jump, a chat line's Remove, staff's names, the test ladder if left on, Santa if the testing switch unlocked him (the same row as a win), what the account really owns. Admins trade only with admins, whatever the device says.

**The drawing switches** (`?sky=`, `?snow=`, `?report`, `?engine=old`, …) now count only where the test switches do; they worked in anyone's address. `?fps` and `?crowd` stay anyone's until the public opening (Eric, Oct 30). An admin's first page on a new device ignores the rest, and a reload has them. `?boss=…&wip=1` was behind the test switches already.

**Checks changed**
- `test-switches.test.ts`: `testSwitchesOn(env, user)` → `testSwitchesOn(env, user, request)`, same expectations.
- `admin-tools.spec.ts`: the same walk → also what `/api/shop`, `/api/locker` and `/api/me` answer before, during and after, and the ladder's line and its space.
- `no-english.test.ts`: its list of admin-only controls in Settings gains the ladder's line (`LadderWhileAPlayer`).
- `arrival.test.ts`: new, an admin's ladder is read in a trip `/api/me` makes already. The players' answers on file are unchanged.
- `soundtrack.test.ts`: an admin seen as a player by `?as=player` → also by the cookie alone.
- New: `plays-as-admin.test.ts` (each place both ways; it fails when a new place asks `isAdmin` or a seat's `staff` without a listed reason), and in `admin-tools.test.ts` the cookie and the drawing switches.

**Tests:** on 375026a4c, with main and #1910 merged in: the typecheck and every unit test folder pass (12,895 pass, 6 skipped). Local e2e: `admin-tools` passes on phone and desktop. `?fps` in a room and three `?sky=` town tests passed before the last fixes and the last merge of main. In a browser with two tabs, on a server without test switches: flipped in one tab, a ranked 1 v 1 and a Squads lobby from each tab were a player's, and seats already held kept how they were taken.

Lane: full (rolls and stored items). Please add the `full-e2e` label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvb8MXKDP2Z5xmpWDa

# Review: an admin who sees the game as a player plays as one on the server too

Branch `claude/admin-as-player` at f9038804f (no PR yet). Full lane: rolls, stored items, trades, seats. You read and try; you change nothing on
the branch. First read `notes/briefs/rules-common.md`, then `docs/decisions/2026-12-30-admin-as-player.md` on the branch,
`notes/briefs/admin-as-player-server.md` (what was asked) and `docs/areas/ops.md` "Test switches".

**What it does:** Settings, Testing has "See the game as a player". The app writes that choice in a cookie, `hc_tools`; the server's
`playsAsAdmin` (admin.ts) = an admin's account AND not that cookie. `isAdmin` stays for permissions.

**Prove or break, with tests that you run:**
1. The cookie only ever takes away: no value, missing, doubled, odd or huge, gives anyone who isn't an admin anything, on any route or socket.
2. No permission, money or fair-play check now depends on it (admin pages, grants, refunds, moderation, bans, `adminsOnly` trades, the test
   account rule). Go through every place that changed from `isAdmin`, and every `isAdmin` left.
3. Both ways, the full round for an admin: crates of every kind, keys, the Forge Crate, etchings, the claw machine, the shop's buys, champions,
   the locker and wearing something only an admin's copies give, own profile and ladder row, the town look, Ranked, Auto chess, trades, the tower,
   Squads, a private lobby, the Hidden Boss's room. As a player: exactly what a player with the same account's real items gets, no more, no
   less, and nothing owned is lost or changed when the switch goes back.
4. Something put on as an admin that the account doesn't own: what is worn, shown and saved once the switch is on, in the locker, in a match and in the town?
5. The switch flipped mid-game, mid-floor, with two tabs, two devices, a reconnect, a kept (hibernated) socket; a lobby made before the deploy.
6. `ADMIN.toolsShown` false (the opening's setting): every admin plays as a player until they choose; the admin pages still open.
7. The drawing switches: which addresses count for whom, first page on a new device, signed out. (`?fps` and `?crowd` are going back to being
   anyone's: the author is changing that now.)
8. The list test in `plays-as-admin.test.ts`: does a new careless `isAdmin` really fail it?

Any way a real person could gain from it goes to the director by message ONLY, never in a file or on GitHub (the repo is public).

**Report** by message: blockers first (each with how to see it), then small ones, then what you tried that held. Don't wait on CI. Stay for a short
delta afterward. Aim for about 45 minutes.

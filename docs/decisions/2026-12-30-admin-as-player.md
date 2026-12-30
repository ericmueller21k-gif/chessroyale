# An admin who sees the game as a player plays as one (Dec 30, 2026)

"See the game as a player" hid an admin's tools on a device, while the server still gave the account its extras. Now a play, a roll or a list asked for from that device is a player's.

The calls:
- The device says so in a cookie, `hc_tools`, because a cookie also goes with a live connection, so no request had to change. Only a device whose admin used the switch has it.
- `playsAsAdmin` (server `admin.ts`) is what every extra asks. The cookie only takes extras away: it means nothing on a player's account, and no permission reads it. One money check does, `salesFor` (test coin sales, admins only): a player's view shows the shop a player sees, and the cookie can only close those sales.
- A lobby seat and a tower floor keep the way they began. A seat goes by the device that took it.
- The 1 v 1 test ladder stays on if it was left on, because that rank must never meet a real player. A line under the switch says so.
- Admins still trade only with admins, whatever the device says.
- Drawing switches (`?sky=`, `?report` and the like) now count only where the test switches do. Until now they worked in anyone's address. `?fps` and `?crowd` stay anyone's until the public opening, as Eric said on Oct 30.

# Five layout fixes: the party's card, a draw offer, names at Rapid, two 320 px texts (Dec 24, 2026)

Findings 119 to 123 of the layout audit. Eric: "Never have random shit flashing between screens."

- **Your party's card** shows at once as this device last knew it, PLAY greyed until the server answers. It's one size whoever leads.
- **A draw offer on a phone** keeps one 40 px row: the words on two lines, both buttons whole, dots only at the very end.
- **A 1 v 1 clock** holds an unseen "10:00" (its width in any font), so names are fitted once. On small phones its padding is 3 px, was 6.
- **Home, your party in line:** "Bots fill the empty seats in your lobby after 60 s". The matchmaker waits as long for a party as for one player.
- **320 px phones:** smaller letters for the lines in the start (8.5 px) and the status line (14 px).
- **Long phrases in the start on phones** ("Defend the king!") take two lines in the same tile: on one they needed 5 px letters.
- **The chat field's hint** gets smaller words on a 320 px phone (9 px in a battle, was 14) so it's whole. A chat ban's reason ends in dots.
- **"Keep me in the queue"** is whole at 320 px (13 px).
- **Words in the device's own font** (the tiles, the draw offer) keep 10% to spare, as fonts differ in width.

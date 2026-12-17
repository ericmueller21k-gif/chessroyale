# The solo check's limits are sized to a real game (Dec 3, 2026)

The review of #1192, Should 2: the first limits let one record cost the Worker about 0.8 s of CPU. **Call:** `SOLO_CHECK` takes 150
turns, 8 boards, 300 plies a board, 800 plies in all and 150 bases a board, about twice a real game's (measured with the boss kit to the
move cap: 60 turns, one board of up to 130 plies and up to 53 bases; the Hidden Boss adds phase 2's four boards). A record past them is
refused before any chess is replayed. The worst within them measured 85 to 110 ms here; a real boss battle's 10 to 20 ms. A turn's pick is
played rather than listed (chess.js lists every move with its SAN, ten times the cost).

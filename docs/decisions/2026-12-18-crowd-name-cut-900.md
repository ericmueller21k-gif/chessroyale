# Bot names that didn't fit the 50 v 50 scoreboard (Dec 18, 2026)

- **What broke:** `crowd.spec.ts` "a small computer window (900 × 700…)" flaked on #1500 and #1508: "Queen's Gambit Quinn" was cut. Measured in the scoreboard's name cell (12 px bold): the cell is 105 px at 900 × 700 and 103 px on a 360 px phone; "Queen's Gambit Quinn" needs 133, "Trompowsky Trina" 109 and "Zwischenzug Zak" 104. Players saw these cut whenever the bots were drawn.
- **Cause:** the name pool's own rule (each name fits the 360 px phone's name column) was measured only for the names added Oct 7; its unit test counts letters (20 at most), not pixels, and the e2e check passed or failed with the random draw.
- **Call:** rename the three bots (Gambit Quinn 80 px, Tromp Trina 71, Intermezzo Zak 91; the widest left is 100 px) in `bots.ts` and the live window's recorded replays, rather than drop a scoreboard column or shrink the font for every name. Their ratings change with their names (botStrength hashes the name).
- **Test:** the 900 × 700 check now fits every name in `BOT_NAMES` in a row's name cell, so it can't pass by luck; it fails on the old pool.

# The Abominable Snowman's wall: 5 boss tokens at random (Dec 21, 2026)

Eric, Dec 21: "Make the cost to fight him actually 5 random boss tokens, winning gives you a something we can figure out later or
whatever it is now is fine". (Dec 19 it was one of each boss's.) Once broken, it stays broken.

**What counts (my call):** every boss token your inventory shows (core `tokenBosses`), each token once. The server draws 5 at random, so
a boss you hold several of can give several, and is likelier to. The number is a setting: `SNOWMAN_WALL.tokens`.

**On the server:** one ledger op keyed by the account alone, one leg per boss picked, guarded so every picked token is there as it goes
in, in one transaction. A replay spends nothing and answers what the first break took. If a buy beside it takes a picked token first, the
guard refuses and it picks again from what's left (at most 3 tries). Under 5: refused (409) with how many you have.

**In the maze:** the card says "Breaking it costs 5 boss tokens. You have N.", Break greyed under 5. As it breaks, the pop-up names
what it took ("It took 2 tokens from Babur and one each from Alfil, Folio and Moo."), for 4.5 s so the names can be read.

**The reward stays as built:** one boss crate of every live boss, once.

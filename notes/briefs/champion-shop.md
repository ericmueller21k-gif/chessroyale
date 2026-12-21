# Brief: buying a random champion in a random color (Dec 21)

Fresh helper, after champion-tab and champion-reveal have merged. Opus, effort high. Full lane (`full-e2e`, an independent review, a delta review): coins, stored
data and odds. New branch: `git fetch origin main && git checkout -B claude/champion-shop origin/main`. Read
`notes/briefs/rules-common.md`, docs/areas/shop.md, accounts.md, payments.md, god-king.md, the board keeper's boards (`buyItem`,
`SHOP.boards`), crates' rolls (server `openCrate`) and #1597's `wearCopy`.

Eric, Dec 21 (voice note, word for word): "I like the idea better than being able to pick your champion. I think you should just buy. I think
it's totally random. It shows you which. It's an even distribution for the normal ones [...] Yeah, actually let's do this. So it's always
random, but you can never get, if you get one that you already have with the same color, then you get or it rolls again until you get one
that you don't. But I want it to be like, it's just a one button, like a champion, like a random champion for now at least. Maybe we'll open
it up later. So there's a champion tab in the shop now, and when you click on it, it shows. So if you click the champion tab, it would show
like the name, and then underneath it it would be like a transparent background, and then all it would show is like the standing animation,
and then like once in a while it does like a moving animation of all of them, so they're kind of like on display then, and then so like it
would show you the champion tab, and then one like purchasable thing kind of across the center top, like where it says like, one random
champion, one random with a random color, and then obviously the odds, they're like a little blue thing that says like show odds, which pulls
up like a container that shows all the odds for everything and the colored odds, and that can just be regular text. But then on that page it
should show, and then like you can tap to any champion to preview it, and then it gives you like a nice cool looking kind of like window that
you can tap like any of their abilities to see what it would look like. [...] So like when you click that tab though, just give it, it can
load for a second. Like I think that's fine. Like while it's loading, it should just say like loading, like loading champions if it needs a
minute to load it or a few seconds."

Also Eric, Dec 21: "you get a random one when you buy the champion, same rarities as crate color scheme".

The roll: **the champion evenly, the color by `CHROMAS`' weights; a champion and color you already have rolls again.** So he can be
bought again and again, until you have every champion in every color; then the button is greyed and says so. Same champion, new color: fine.

The director's calls:
- **Price:** 500 coins a buy, one number in `SHOP` (a placeholder). It always costs its coins.
- **His own look comes with him** the first time you get him, in any color. It isn't one of the rolled colors. The God King is never rolled.
- **No returns** (`Item returns`), as crates can't be returned: a return would be a free reroll. Never traded, in no crate or daily gift.
- **Who may buy a random item, and how the odds are shown:** the same rules as crates.
- **One batch:** coins out, the champion and color in, one ledger op. A double tap, two tabs or a retry never charges twice; a retry shows the
  same result; two buys at once never both land the same champion and color (a unique row, and the loser rolls again in the server).
- **Wearing:** on the account, like the board (guarded insert), so it follows you between devices. In the preview window an owned champion
  gets "Use" and his owned colors; the locker gets a Champions tab with the same choice. Only you see him, as now. Guests: the God King only.
- The tester's picker stays for testers and wins on that device.

Do: core (price, roll, odds lines), server (buy, roll, state, wear, migration), the tab's button switched on, the reveal played on
each buy (champion-reveal's: the big pawn lifted off him; after it, "Use" and Done), Handbook. **Mockup first** (the owned preview, the locker) to `stills/champion-shop`; report and carry on. Then every key size, each cell checked.

Tests: the roll against the weights, never one you have, all owned, the last one left, one charge under races, no return, the wear race, e2e
buy and wear. Hand off as rules-common says; PR body to notes/pr-body-champion-shop.md; report to the director
(session_01JuCWRvS8s1R844zXALBNfq). About 2 hours.

Eric, Dec 21, on the two colors of each chroma: "I don't think what color you plan [play] matters [...] when you do have a chroma like that, you
can alternate between, like, we'll just call it like primary and like secondary color, and you can just like tap to swap it or something".
So one roll gives the chroma with both its colors. "Already have" counts the chroma, not the two colors. "Swap colors" sits beside "Use" in the
preview and the locker; the choice (primary by default) is saved on the account with the champion and the chroma, and the side you play never
changes it.

In the Dec 21 wave (wave-dec21.md) this starts at once: build core and the server first (price, roll, buy, owned, wear, migration, tests), then the
locker and the mockups. The tab's button and the reveal are wired last, when champion-tab and champion-reveal are in main. Agree on the call you
need from each by reading their branches (`claude/champion-tab`, `claude/champion-reveal`); don't build your own.

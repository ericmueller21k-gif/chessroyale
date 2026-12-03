# Crate keys sell for earned coins (Dec 3, 2026)

The economy review (branch `review/fable-economy`, "The one change I'd make first"): "Put one working card in the Shop: **Crate Key, 100
coins, earned coins only, no ribbon.** It uses code that exists, costs no Stripe work, and turns a regular's month from 70 openings, 51
padlocks and 5,000 dead coins into 132 openings." And from its section 2: "A key with a new account's first daily crate (small). The first
reward should open." Supersedes [2026-12-03-keys-not-sold-yet.md](2026-12-03-keys-not-sold-yet.md) for keys.

**What changed.** The Shop's Crate Key card sells: its price opens the shop's pop-up ("Buy a Crate Key for 100 coins?" Buy / Cancel), and
the key lands in the locker as the coin count drops. Every other card still says "Buying opens soon." A new account's first daily crate
comes with a key. The Handbook says "A crate key costs 100 coins in the Shop, about $1.00. Crates aren't sold for coins yet." and the terms
"Crate keys are sold for coins in the Shop. Crates aren't on sale yet." How it works: [shop.md](../areas/shop.md), "The Crate Key for coins".

**The calls:**
- **One price everywhere:** core's `keyPrice()` (`SHOP.prices.key` after `SHOP.discount`) is what the card shows, the server charges and
  the Handbook says. **`SHOP_FREE` doesn't apply to keys.** It makes the catalog items free (God King effects and chat packs, whose tabs are
  off), and it stays on for them; a key always costs its coins.
- **No beta discount (`SHOP.discount` 0):** a struck-through price that was never charged is a deceptive former-price comparison once
  something sells (FTC, 16 CFR 233.1). Our legal call (CLAUDE.md, Nov 30). A real sale later strikes through a price players were charged.
- **No "Limited" clocks (`SHOP.limited` []):** nothing in the shop rotates or leaves on a timer, so the clocks were untrue. The Gift and
  Beta crates' lines dropped "limited-time" for the same reason. The clock's code stays for a shelf that really rotates.
- **Once per tap:** the op is keyed by the tap's request id (`key:<ledger id>:<request>`, reason `key`, so the day's coins line shows the
  sink apart); a retry is answered as the first buy before anything is planned, so it never reads as short after its own coins went. No
  request id: refused. Earned coins first (`applySpend`), as every spend.
- **The pop-up:** short greys Buy and says "You need 100 coins. You have N."; while the buy is out both buttons are greyed and a close
  waits for the answer. Bought, it says how many keys you have, with Go to Crates and Done in the buttons' places, so a double tap on Buy
  lands on a link and never buys twice.
- **Keys aren't item returns:** a key is used up, and returns are for the coin shop's catalog items (their query reads only `shop` legs).
- **The first daily key** is its own op (`dailykey:<ledger id>`, reason `daily-key`) in the game's XP batch, guarded on this game's daily
  crate going in and being the account's only one ever. Accounts whose daily rewards began before today get none: the fix is for new
  players, and a back-grant would be a migration for one key.
- **The solo farm** (payments.md, Open items) can now turn its coins (about 216 a day for a script) into about 2 more keys a day. Keys are
  cosmetic and earned coins buy nothing else, so it waits for the same fix as before.

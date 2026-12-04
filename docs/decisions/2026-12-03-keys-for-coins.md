# Crate keys sell for coins (Dec 3, 2026)

The economy review: "Put one working card in the Shop: Crate Key, 100 coins, earned coins only, no ribbon", and "the first reward should open". Details: [shop.md](../areas/shop.md).

- One price, core's `keyPrice()`; `SHOP_FREE` stays for the hidden catalog and never applies to keys.
- `SHOP.discount` 0: a struck price never charged is deceptive (FTC, 16 CFR 233.1). `SHOP.limited` []: nothing rotates.
- One buy per request id; a double tap lands on Go to Crates. `buyCrateKey` keeps its id after a lost answer, so the next buy is the same one, even from a reopened pop-up (#1218's reviews, M1 and D1).
- Bought coins pay for keys too once packs sell (Eric's payments design: earned first, then bought). "Earned coins only" holds only while `PAYMENTS.live` is off.
- A new account's first daily crate gets a key; older accounts don't.
- The solo farm buys no keys: since #1204 (SOLO_PAY), games on one device's word earn no coins.

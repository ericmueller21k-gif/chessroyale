# Crate keys sell for earned coins (Dec 3, 2026)

The economy review: "Put one working card in the Shop: Crate Key, 100 coins, earned coins only, no ribbon", and "a key with a new account's first daily crate. The first reward should open." Supersedes [2026-12-03-keys-not-sold-yet.md](2026-12-03-keys-not-sold-yet.md) for keys. How it works: [shop.md](../areas/shop.md).

**Calls:**
- One price: core's `keyPrice()` for the card, the server and the Handbook. `SHOP_FREE` stays on for the hidden catalog (God King effects, chat packs) and never applies to keys.
- `SHOP.discount` 0: a struck-through price that was never charged is a deceptive former-price comparison (FTC, 16 CFR 233.1); our legal call. `SHOP.limited` []: nothing rotates, so the clocks (and the Gift and Beta lines' "limited-time") were untrue.
- Once per tap (op `key:<ledger id>:<request>`, reason `key`); a retry is answered before planning; no request id is refused. A double tap on Buy lands on Go to Crates, never a second buy. Keys aren't item returns.
- The first daily key is its own op (`dailykey:<ledger id>`) and only for an account's first daily crate ever; accounts with dailies before today get none.
- The solo farm (payments.md, Open items) can now buy about 2 more keys a day; keys are cosmetic, so it waits for the same fix.

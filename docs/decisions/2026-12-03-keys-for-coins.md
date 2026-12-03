# Crate keys sell for earned coins (Dec 3, 2026)

The economy review: "Put one working card in the Shop: Crate Key, 100 coins, earned coins only, no ribbon", and "the first reward should open". Details: [shop.md](../areas/shop.md).

- One price, core's `keyPrice()`; `SHOP_FREE` stays for the hidden catalog and never applies to keys.
- `SHOP.discount` 0: a struck price never charged is deceptive (FTC, 16 CFR 233.1). `SHOP.limited` []: nothing rotates.
- One buy per tap's request id; a double tap lands on Go to Crates.
- A new account's first daily crate gets a key; older accounts don't.
- The solo farm can now buy about 2 more keys a day; it waits for the same fix.

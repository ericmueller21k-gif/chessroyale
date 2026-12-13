# Review: PR #1385 crates for coins (director, Dec 13 ~08:30Z; full lane's independent review done by the director, since the
# Opus cap was held by two high helpers and the author was a helper)
Read: server accounts.ts buyShopCrates/cratesBought, api.ts route + pause + guest gate, core shop.ts offerPrice/rollBundle/rollShopBoss/
offerLine, settings SHOP.bundle/cardCrates, server test crate-buy.test.ts (8 cases: price, boss pool + admin-first, bundle stored roll +
retry, concurrent same-tap, concurrent two taps short, short line, not-on-sale/no request/failed write, earned-first).
- Guests: refused by the /api/shop/ POST prefix gate (limitedGuest). OK.
- Idempotence: op = keyFor(request), the roll stored as legs; a retry reads stored legs, never re-rolls; a lost race reads the winner. OK.
- Money: applySpend in one batch, coins never below zero (test), SHOP_FREE never applies. OK.
- Pause: /api/shop/crate in the shop kill switch. OK.
- Odds disclosed in the pop-up (offerLine) and the Handbook. OK.
No findings. Full suite 1416/0/0 on fccfb27a.

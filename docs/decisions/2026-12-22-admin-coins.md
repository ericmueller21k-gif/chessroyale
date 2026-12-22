# Admins can grant themselves coins (Dec 22, 2026)

- Eric: "I just need to refill my ... coins. Can you send coins to me? Like put 100,000 coins in my account." He wants to buy champions and
  test them.
- Added: "+100,000 coins" in the Crates tab's "Admin: test grants" (`POST /api/locker/grant` `{coins}`, up to `BOSS_TOKENS.coinsGrantMax`
  at once, admins only, one ledger op per request like the other grants, reason "admin grant").
- **The call:** a button, not a hand-written change to the live database. The ledger stays the only thing that writes coins, and he can
  refill whenever he runs out.
- The coins are earned coins, so they can't be refunded for money.

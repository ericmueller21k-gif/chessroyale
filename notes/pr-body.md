- **#1333's red, `town-ranked.spec.ts` "two players found…" (phone, both tries on 2cff0871): CI slowness, not this round's code.** The run on
  8f22f96c (same shard and specs, the same code for this test) passed; the retry's trace shows four towns on a software GPU drawing each
  other out (the fourth loaded in 66 s, every call 3 to 5 s), and Bo's Ranked tap ran out its 15 s on frame-bound round trips.
- **Fix (test only):** `solo(page)` holds every other open town's frames (`__townHold`, as town-chat.spec.ts does) while one loads or is
  driven; a town is let go before it's driven or another player's walk is read in it. No wait lengthened.
  Loaded locally (six busy loops): 2.1 min, was 2.9.
- **Checks changed (old -> new):** none; the test checks the same things in the same order.
- Ran: that test x5 (phone), the whole spec (both projects), the two new `battle-tower.spec.ts` tests (phone), typecheck.
- Decision: `docs/decisions/2026-12-09-town-ranked-one-town-drawing.md`.

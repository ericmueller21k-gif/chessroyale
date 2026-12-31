# Rush: life follows what the eye expects, and turned pieces come back (Dec 31, 2026)

- **Life has an order** (the director's rule): passed pawn, hand, pawn, then the jester, clock, bishop, knight and fork, then the broker,
  king, rook and queen. One test in `packages/chess/test/rush.test.ts` holds it. Win rates are tuned inside it.
- **Cost and points may differ,** as before. A queen takes a full meter.
- **A turned piece comes back by itself** after 4.25 seconds (a queen after 2) and is never turned twice.
- **A queen keeps her wind while she walks back.** Otherwise one jester, at 2 of the meter, stopped her for good.
- **A jester's turn costs him 60 wind,** up from 15. It helps keep defending under 60%.
- **A jester turns a knight even with a hop left.** This replaces the line about it in `2026-12-31-rush-tap-to-send.md`.
- **A stopped piece gives no resistance to a push.** It still never disappears by itself.
- **The computer answers a crowd at once,** leaves a jammed file (when hunting a champion too), and sends light pieces to a random file as often
  as it gets an answer wrong.
- **Hard needs no faster meter.**

What changed after it, and what is still short: `2026-12-31-rush-only-taps.md`.

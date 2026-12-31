# Rush: life follows what the eye expects, and turned pieces come back (Dec 31, 2026)

- **Life has an order** (the director's rule): passed pawn, hand, pawn, then the jester, clock, bishop, knight and fork, then the broker,
  king, rook and queen. One test in `packages/chess/test/rush.test.ts` holds it. Win rates are tuned inside it.
- **Cost and points may differ,** as before. A bishop costs 1.5 for 3 points, and a queen takes a full meter.
- **A turned piece comes back by itself** after 4.25 seconds (a queen after 2) and is never turned twice.
- **A queen keeps her wind while she walks back.** Otherwise one jester, at 2 of the meter, stopped her for good.
- **A jester's turn costs him 60 wind,** up from 15. It helps keep defending under 60%.
- **A jester turns a knight even with a hop left.** This replaces the line about it in `2026-12-31-rush-tap-to-send.md`.
- **A stopped piece gives no resistance to a push.** It still never disappears by itself.
- **The computer answers a crowd at once,** leaves a jammed file (when hunting a champion too), and sends light pieces to a random file as often
  as it gets an answer wrong.
- **Hard needs no faster meter.**

Still short: the pawn and passed pawn as main pieces (32 and 33%, the goal is 35), a beginner on normal (33%, the goal is 35), and long
stretches without a point between good players. [The report](../../reports/rush-balance.md) has the tables.

**What changed:** the locker now says "Not tradeable" on every copy that never trades: the Claus Crate's, the Forge Crate's no_trade copy, and the Weekly Cup chest's. The server marks each such copy (`noTrade`, from core's `neverTradeable`, which the trade rules now ask too, so trades and the locker give one answer). The tile shows a ribbon on its bottom edge and keeps its color and purity. Such copies stack only with each other. The aria label adds ", not tradeable". There's no schema change: the no_trade column is already in the account migrations.

**Player-visible:** a gold-on-black "Not tradeable" ribbon on those tiles in the Locker. Tile sizes are unchanged, and HunChess rides look as before. Stills (every key size): `claude/items-locker-not-tradeable-stills`.

**Lane:** full (it changes the trade rules' `copyTradeableAt`). The `full-e2e` label is on, and an independent review ran.

**Tests:** typecheck clean. vitest: core trades and crates, server claus-crate and trades, 93/93. The whole server and app unit suites: 6569/6569. e2e shop.spec.ts, the new test and "rare frames", phone and desktop: 4/4, run twice.

**Changed checks (old → new):** none changed or removed. Added:
- e2e shop.spec.ts "locker: a copy that never trades says Not tradeable, stacks apart, and its tile keeps the same size"
- a server claus-crate.test.ts locker-marks test
- a core trades.test.ts neverTradeable test

Decision: docs/decisions/2026-12-18-locker-not-tradeable.md. Area page: docs/areas/shop.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

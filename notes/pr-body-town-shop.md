Title: Town shop, part 1: the board keeper's room, his list of boards, buying and putting one on

**Lane: full** (coins and stored data). Brief: `notes/briefs/town-shop-build.md` (Dec 11/12 box). Stills: branch `stills/town-shop` (1 the bear, 2 the room, 3 the list, 4-5 buying, 6 previews, key-sizes-*).

**What players see**
- The shop's "Go in" on Colosseum Row now walks you into its room (header "Shop"). Shop & crates stays on the bar.
- The room follows the Nov 28 mockup: the "BOARD SKINS" wall, the counter, two "Coming soon" stalls, the boards table, plinths, hat tables and two shoppers. The keeper is a little fuzzy polar bear (Eric, Dec 12) with the tag "Boards".
- At his counter his card is a list of 12 boards (7 rank, 5 basic) with your coins at the top. Each board shows its price, "Put on" if you own it, or "✓ On" (greyed) if it's on your board. Greyed lines: "Reach Gold to buy", "You need 30 more coins", "Make a free account to buy".
- Buying asks first ("Buy the Walnut board for 150 coins?"). Then it says "The Walnut board is yours." and "You have 370 coins left.", with Put on and Done.
- Tapping a board opens its preview: the Italian on a loop on the real board ("Loading preview…" while it loads).
- Every bought board has a thin, soft edge: a gradient between its own light and dark colors, drawn over the outer squares' rim so the board keeps its size and place. It shows in every mode, in the preview and on the list's swatches. The free three have none. The Gold and Paragon Boards use main's deeper gold and green marks (arrows, highlights, the boss glow).
- Settings → Board colors: "Gold" is now "Classic Gold". Boards you own appear after the free three, and tapping a free one takes your board off. The hint now reads "The colors of every board you play on. Only you see your choice."

**How it works**
- Boards are shop items in a new "board" slot (core `boards.ts`, prices `SHOP.boards` 150/400). The shop's `inventory`, `equipped`, ledger and `applySpend` carry them, so there's no new table and no migration.
- `buyItem` prices a board on the server and always charges it, even with `SHOP_FREE` on. A rank board needs your profile's peak (`peakTier`). Short of coins returns a 402 with its line. Buying twice charges once.
- New route `POST /api/shop/board-off`. The board you wear is saved on the account and wins over the device's free pick (`prefs.ts setAccountBoard`).
- The room code takes `RoomId = HomeId | "shop"`. Art: `pawnshop-art.ts`. Scene: `pawnshop-scene.ts` (side walls and display items, all painted as the room loads, smoothed only when drawn smaller than their pixels per Eric's Dec 9 rule). Card: `BoardKeeper.tsx`, preview `BoardPreview.tsx` (its own chunk).
- Decisions: `docs/decisions/2026-12-12-town-shop-boards.md`, `2026-12-12-board-edges.md`. Pages: town-square.md, shop.md, board.md. `e2e/areas.json` has a town shop entry.

**Changed checks (old → new)**
- `e2e/town-street.spec.ts` "the shop on Colosseum Row": Go in opens Shop & crates → Go in opens the room (`data-room="shop"`).
- `e2e/board-colors.spec.ts`: labels Classic, Green, Gold → Classic, Green, Classic Gold. `pick` now matches the name exactly.
- `packages/app/test/town-bots.test.ts`: 27 sidekick sheets → 28 (the bear, `sidekick-pawn-keeper`).
- `e2e/board-colors.spec.ts`: Classic's board has no edge (`::after` border-image `none`); Gold Board and Paragon Board marks equal Gold's and Green's; Walnut's match board has the edge `linear-gradient(135deg, light, dark)`. All three are new checks.
- `packages/app/test/town-shop.test.ts` "each board's colors": now also checks `--sq-edge` is the gradient of its two colors.
- No guard test of `docs/rules/eric.md` changed.

**Tests**
- New: server `board-buy.test.ts` (price even when free, twice charges once, short, rank gate on peak, put on and off) and app `town-shop.test.ts` (room squares, talk squares, row states, colors).
- New e2e: `board-colors.spec.ts` "the town shop's board keeper": walk in, buy Walnut, put on, preview, a match's board in Walnut (computed and painted), Settings.
- Locally: full typecheck clean, `vitest` over core, server and app passing (6804), and the three e2e tests above passing on phone and desktop.
- Key-sizes sheets for the room, the list and Settings are on `stills/town-shop`, each cell checked by eye. The edge fix adds `7-border-key-sizes.png` (a match in Walnut) and phone/computer close-ups (`7-border-*-board.png`, `-corner.png`).
- Edge fix: typecheck clean, `town-shop.test.ts` passing, `board-colors.spec.ts` 4/4 on phone and desktop.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvzeyPvxhX5mzC8KS4

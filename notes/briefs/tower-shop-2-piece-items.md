# Tower shop, step 2: the three piece items (Opus, xhigh)

Branch `claude/tower-shop-pieces` from origin/main (step 1, #1276, is merged: Tickets, the seal's card, the rotating 3, the buy path,
`TOWER_SHOP` in settings.ts, `core/src/tower-shop.ts`, `server/src/tower.ts`). Full lane: it spends a stored currency and changes what
happens on the board. Push work in progress at each real step; don't open a PR.

## Eric's design (notes/briefs/tower-shop-design.md on claude/director-notes; read it)
"the player never places anything; our engine picks where a piece lands, so it brings you back without being instantly game-winning".
Every placement by our engine in a swing window like Alfil's Slam: worth about +1 to +2 pawns, never mate-in-one, never a hanging piece,
never check.
1. **Extra Pawn** (cheap): at the start, a pawn on your 3rd rank in front of one of yours.
2. **Reinforcement Bishop** (mid): after your 10th move, a bishop on your back rank.
3. **Comeback Knight** (dear): waits until you're 2+ pawns behind after move 12, then lands; if you're never behind, it's kept for the
   next floor.
You carry one item at a time into your next floor (`TOWER_SHOP.carry`). Using it takes it from `tower_items` through the ledger, once
per floor, retried safely; a floor lost or left after the item landed still uses it.

## Build
- Switch these three on (`ready: true`); Extra Life, Slow Start and Cleanse stay "Coming soon" (steps 3 and 4).
- The placement: reuse Alfil's Slam's swing-window machinery (find it in the boss kit and the engine docs, `docs/areas/engine.md`), so
  the engine's choice is checked on the server and the client only shows it. Solo and party, as tower floors run today.
- The landing on the board: reuse an existing piece-appears animation and sound; a short banner naming the item. The match's top bar shows
  the carried item (greyed until it lands, "Waiting: 2 pawns behind" for the Knight).
- From step 1's review (`notes/review-tower-shop-1.md`): **m4**, the shop's GET carries `paused` and every Buy greys with
  `pausedLine("shop")` while the shop rests (nothing hidden, Eric's rule); **nit 2**, "use the carried item" reads `n > 0`; **nit 3**,
  don't build on the shown timer number.
- The seal's shop card is being redesigned (Eric is picking a look now, `notes/briefs/seal-shop-look.md`): keep your changes to
  `town/TowerShop.tsx` to the Buy state and the item notes, so the two PRs merge cleanly.
- Docs: `docs/areas/battle-tower.md`, a short decision note, the players' text where items are described.

## Tests
Typecheck; core and server unit tests (each item lands once, the window's rules hold over many seeded positions, never mate/check/hanging,
the Knight's wait and carry-over, the ledger use is once per floor and safe on retry, a party member's item is their own, refused buys and
the pause); the battle-tower e2e spec (one focused check per item); every key size for the banner and the top bar. Frame by frame with
real taps for the landing (`npm run frames:boss`).

Commit messages end only with `Claude-Session: <your session URL>`. Report: the head, the PR title and a short body (what players see,
the code, calls made, checks changed old → new), and the stills' paths.

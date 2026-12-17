# Tower tickets: 30 a floor, up to 40; the Crystal Ball 10 (Dec 7, 2026)

Eric, Dec 7: "a dice block costing 28 means you'd have to play 6 games to unlock one ... we need to make it so you earn more tickets per
round. That was my fault ... let's make it 30 tickets per round up to 40 for making good plays ... I think Crystal Ball should cost like 10."

Changed (settings.ts `TOWER_SHOP`): a floor won pays 30 on every floor (`tickets.base` 30, `step` 0; it was 5, rising 1 every 20 floors),
plus 1 ticket per best move found, now up to 10 (`bestMove.perFloor` 3 -> 10), so 30 to 40. The Crystal Ball costs 10 (was 30). Other
prices stay for now: Eric will tune them from play. The 100 tickets to start a run and the seal's words outside a run come in their own PR.

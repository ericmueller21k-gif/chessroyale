Ranked 1 v 1 cheat detection (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"), v1 + v2 in one review cycle (the director's call). **Lane: full** (fair play, stored data): `full-e2e`, an independent review, delta re-reviews. v1 as before (both devices score each game, our residents' program scores games against residents, the engine server for disputed, missing and suspicious sides); this push adds the delta review's fixes and v2.

**The delta review's fixes**
- **D1** a dispute is charged to both accounts (`caused` on the scorer) until the engine server checks the side, then to the device it disagrees with (both versions kept in `dv`; `dr` own/theirs/both); the reviewer brief reworded. **D2** within a tier: started sides first, then games whose evidence waits on the server (oldest first); a watch player's other games tier 1. **S-a** `serverFirst` never raises the level. **S-b** failures count when any search answered; a failing side is passed over and marked (it waits behind its tier). **S-c** the residents' list filters before its limit, settles fully scored games, takes late numbers for a game settled as missing. **N-a** one judge loop per core but one. **N-b** in the decision. **N-c** index `(server_wait, ended_at DESC)`.

**v2: the human-move check** (core `duel-fairplay.ts`, `FAIRPLAY.duel.human`; `docs/decisions/2026-12-01-duel-detection-v2.md`)
- Every settled game's people's moves are priced by our residents' program with Maia-3 (`scripts/residents/human.ts`, `GET/POST /api/admin/residents/human`): its chances for a person at the side's level, summed over the judge's scored moves near the best and good. Same build, same numbers to the last digit (two processes, `residents-human.test.ts`). $0.08 per 1,000 games.
- Each move: how much likelier from someone using an engine on a share p of moves than from that person (a mixture; critical moments get their own share). Unpriced moves aren't read.
- **The level** is who they were going in: the lower of their rating now and 50 games ago plus 150 (fair play's own `fairplay_duel_trail`). **The climb** adds score points; **the look-back** (at watch) prices their earlier games again at who they were before them: what that adds over their own levels ≥ 6 is a review.
- Case page: the level, p, moves a person almost never finds, critical moments, each move's Maia chance, the median think time at critical moments vs the rest (clock isn't scored: no data separates it). Digest: games waiting for prices, ⚠️ past 6 h.
- Handbook, Chess first (main's rewrite kept): "We know how real players at every level play from millions of games. Play well outside that, in one game or over many, is flagged automatically, and our engines look closely at each one." Privacy, Fair play (category level): "For ranked 1 v 1, how your moves compare with the way players at your level usually play, and your hidden rating over your recent games."

**The sim** (`reports/fairplay-duel.md`: people drawn from Maia at 1100-2500; held out: Stockfish's limited strength; 200 a kind, 100 per cheater type)
| | After game 1 | 3 | 5 |
| --- | --- | --- | --- |
| Engine every move, settled 1200 / 1500 / 1800 | 74% / 59% / 48% | 99% / 99% / 92% | 100% |
| Settled 2100 / 2400; a new account | 30% / 17%; 32% | 89% / 64%; 85% | 100% / 97%; 99% |
| Engine at critical moments only (1500) | 20% | 56% | 93% |
- Honest, reviewed in 30 games per 1,000: **people 0**; held out **28** (worst 40); stress 0.8 (Maia's likeliest move, a player 400 above their rating, a fast improver). v1 was 1.1 / 0.3. One move tells 3.9× v1's.
- Not met, not bought with honest flags: "most after game 1" at 2100+ and new accounts; 30% part-timers (≤5% in 30 games; 40%: 52%); slow climbers 77% by game 100 at +417 (fast climbers +43). Faster bars 8/12: 84 held-out per 1,000 (Eric's call).

**Stored data:** `ranked_1v1_games.human_wait` (+ partial index); table `fairplay_duel_trail` (erased with the account, moved with a guest's); the side's check JSON gains `L`, `A`, `h`, `hb`, `hbL`, `dv`, `dr`, `fl`; the packed move gains its scored classes (index 9).

**Checks changed (old → new):** core `duel-fairplay.test.ts` rewritten for v2 (v1's per-move sum, other-games strength and `duelFastStrength` → the mixture, the anchor, priced moves; "alone moves / missing plies: watch" → none, S-a; the dispute reason's words); server `fairplay-duel-detection.test.ts`: M1's reason words, tests that expect a flag now price the sides first (the program's role), the digest line adds the pricing count; `account-data.test.ts` lists the new table and column; `handbook.test.ts` claims the new line (main's claims, word cap 280 unchanged); e2e `fairplay.spec.ts` the cheating test prices through the program, the tab's regex adds the level and p. New: D1, D2, S-b, S-c, the level and trail, prices, the look-back, the pricing cross-check. No guard test edited.

**Ran:** typecheck; the core, chess, server and Handbook unit suites (4,143 passing); e2e `fairplay.spec.ts`'s two 1 v 1 tests (desktop, passing); the sim.

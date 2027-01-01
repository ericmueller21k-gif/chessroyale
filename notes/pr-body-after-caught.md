Title: A locked account can't trade, party or join a Weekly Cup; an account in review earns and climbs as anyone

**A locked account can't trade, party or join a Weekly Cup; an account in review earns and climbs as anyone** (full lane: stored data, wallets, fair play)

**Merge only after the new lock rule is live** (the 1 v 1 lane's). Nothing here changes who is locked.

- From the lock on (one setting, `FAIRPLAY.anticheat.limitsFrom`): no trades or gifts, parties, private lobbies, Hidden Boss's fight or Weekly Cup sign-up. Watch, review and the pool aren't limited. Leaving the pool ends every limit by itself.
- At the lock, open trades end with every item where it was, and sign-ups for a cup that hasn't started go. A game under way goes on; a party lets the account go once its game is over. A cup under way goes on: struck at the finish, places move up, a person signs it off, and Undo stands.
- An account in review earns play coins and uses its coin boost as anyone (they were withheld).
- In review, 50 v 50 and Squads rank points and the mode's hidden rating (e075b552e), and the online rating and its chart (5f9697570), move as anyone's. A ban still stops them all. The ladders still leave the account out, and now others' Top N% does too. What an open review holds today counts again as it closes. `FAIRPLAY.holdBackDays` is gone.
- The case page: limits on since when, trades and parties refused, and the trades since the pooling.
- One test covers every board: the three ladders, tier places, Top N% and the Weekly Cup's past winners.
- Two new columns, `anticheat_pool.no_trade` and `no_party`, added as the schema's other late columns are.

**What a player can see** (six languages, no longer than the English)
- "Trading isn't available right now." · to the other player: "NAME can't trade right now."
- "You can't start a party right now." · "You can't join a party right now."
- "You can't start a lobby right now." · "You can't join this lobby right now."
- "You can't join the Weekly Cup right now." (Register greyed, same place and size)
- Terms: "If we suspect or find cheating, we can limit an account's matchmaking, rankings, parties, private games, events and trades without telling its owner first." (updated December 31, 2026)

**Changed checks, old → new**
- `account-data.test.ts`: `anticheat_pool`'s columns → plus `no_trade no_party`
- `play-coins.test.ts` (core and server): a player in review gets 0 coins, `held` → earns as anyone; a banned one still nothing; old stored `held` still reads
- `coin-boost.test.ts`: a player in review uses no boost → uses it as anyone
- `squads-mode-ranks.test.ts`: a player in review has no Squads points → they move; the held case is now a banned player
- `fairplay.test.ts`: a review holds the last week's results (rating 2700 → 1500) → the rating and chart stay; a result held before Dec 31 counts again on the clear
- `fairplay.test.ts`, `fairplay-duel-detection.test.ts`: `eligibleForRanked` in review false → true; `lobby-do-mode-ranks.test.ts`, `squads-mode-ranks.test.ts`: the result's `held` in review 1 → 0
- No check that guards a rule in `docs/rules/eric.md` changed. New: `account-limits.test.ts`, two cup tests in `events.test.ts`, one in `lobby-do-mode-ranks.test.ts`, one in `e2e/events.spec.ts` (both projects pass)

**Lane:** full (add `full-e2e`), independent review. Decision: `docs/decisions/2026-12-31-account-limits.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs95cnjMGpLHsu9cwE

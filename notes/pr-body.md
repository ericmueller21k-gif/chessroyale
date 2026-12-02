**Rank Protection: rank points back after a cheater's ban, and new accounts move your rank less** (brief `notes/briefs/points-back.md` with its Dec 2 updates; built on #1139, merge main in once it lands). FULL lane: please add `full-e2e`.

**What players see**
- The next home visit after a person bans an opponent: "A recent opponent was found playing unfairly. You've been given back 18 rank points." once, with OK (the chat notice's sheet; per mode when more than one). Never who or which match.
- Eric's Rank Protection line in the Handbook's Chess first (as one point with three under it, since no point may pass 60 words) and in the Ranks pop-up.
- A loss to an account with fewer than 10 rated games costs half its rank points. New accounts meet each other first.

**How it works**
- A **person's** ban (`setCase` by `admin:`) lists, in its own write, each ranked match an opponent lost rank points in to the banned player (`rank_protection`: 1 v 1's stored game points, and 50 v 50 results behind them with `rp` < 0). It pays exactly those once a match (keyed, nonce-guarded) right after the review page's ban and on the 15-minute schedule. `PAUSE_POINTS_BACK` holds the paying. Lifted: paid stays paid, unpaid is forgotten.
- Skipped: banned opponents, and silent-pool games (a release restores them). A pooled player's saved rank gains the points, so a release keeps them. An account deleted mid-case lists its opponents as it goes.
- The case page shows the total given back and what waits. The download has each give-back's time, mode and points. The privacy policy has its line.
- Pairing (core `pairUp`, `RANKED_1V1.newAccounts`): new with new within the range +300; new with established only when neither has their own kind in range after 20 s.

**Honest numbers** (`reports/rank-protection.md`, 8 h runs on GitHub Actions; the temporary workflow is removed)
| Queue | Games of established vs new accounts (off → on) | Established 90th-pct wait | New accounts' median wait | Points back, share of all RP moved |
| --- | --- | --- | --- | --- |
| Busy, 1/s | 31.1% → 0.8% | 6 → 9 s | 0 → 0 s | 2.3% → 0.2% |
| Middling, 1/5 s | 13.6% → 8.1% | 20 → 20 s | 0 → 7 s | 1.1% → 0.4% |
| Quiet, 1/20 s | 10.1% → 9.3% | 45 → 42 s | 0 → 12 s | 1.0% → 0.4% |
No searches gave up more often. No cap is needed against inflation.

**Calls (decision note `docs/decisions/2026-12-02-rank-protection.md`)**: every match we still keep counts, with no time limit (1 v 1 games stay while the case is open). The hidden rating stays, because Glicko settles it. Placements paid nothing because they move no points. A leave's fee comes back with its loss. In 50 v 50, players who finished behind the banned one get their whole match loss back, which is generous and worth a look before 50 v 50 ranks go live. New-account rules are 1 v 1 only (the other modes aren't live).

**Tests**: `rank-protection.test.ts` (11: exact points once, a won game nothing, a second ban or retry nothing more, unban keeps them, never a flag, pool or evasion, the kill switch, pool games, 50 v 50, the notice once, the case page, the download and deleting, the listing's indexes); core `ranked.test.ts` (new accounts); app `points-back.test.ts`; e2e `fairplay.spec.ts` "Rank Protection" (phone and computer, passed locally). Typecheck green; core, server and app unit suites green.

**Checks changed (old → new)**: `handbook.test.ts` Chess first ≤ 280 → ≤ 350 words, plus two Rank Protection claims (no eric.md guard). `ranked-store.test.ts` duelEntrant's answer gains `games`. `mode-ranks-store.test.ts`: the old database drops the new `results_lobby_rp` index before its `rp` column, and the test checks the run puts it back. `account-data.test.ts` pins `rank_protection`'s columns.

**Follow-ups**: Squads' listing comes with its rank (PR 4). The pool snapshot covers 1 v 1 only, so 50 v 50's rank needs one before it goes live.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRru21uuaEoh1h6ZJM2

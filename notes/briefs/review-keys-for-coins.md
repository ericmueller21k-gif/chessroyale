# Brief: independent review of "Crate keys for earned coins" (#1218)

Model Opus, effort xhigh (coins, wallets, a shop purchase). Read-only on the PR's branch. About 45 minutes; no fuzz marathons.
PR #1218, branch `claude/keys-for-coins`. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/shop.md and payments.md, the PR's decision note and body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1218 --jq .body`).
Look hardest at, with a probe test for anything you claim:
1. Money: `POST /api/shop/key` charges exactly once per request id (retries, two tabs, a crash mid-spend), never below zero, never for a
   guest or a banned account; the 402 message; `SHOP_FREE` never applies; the ledger entry.
2. The first daily crate's key for a new account (`XP.firstDailyKeys`, op `dailykey:<id>`): once per account ever, not farmable by
   delete and sign up again, nor by a second device.
3. `SHOP.discount` 0 and `SHOP.limited` []: nothing on screen still says "limited time", strikes a price or shows a clock.
4. Eric's rules on the Shop's new pop-up (nothing hidden or shifting, phone-first, writing.md) and the e2e mapping.
Output: review.md on an orphan branch `review/keys-for-coins` (Musts, Shoulds, Nits; each with file:line and its probe); push and report.

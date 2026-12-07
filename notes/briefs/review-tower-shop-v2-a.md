# Independent review: PR #1316, tower shop v2 phase A (the shop's rules)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: tickets, odds, stored data. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1316, branch `claude/tower-shop-v2-a`, head f3f74b7f.
Its brief: `notes/briefs/tower-shop-v2-build.md`; the design: `docs/ideas/tower-shop-v2.md` (in the PR). The earlier shop reviews:
`notes/review-tower-shop-1.md` and the Dice Block's (`notes/review-dice-block*.md`), all on `claude/director-notes`.

## Look hardest at
1. **Tickets and items stay exact:** the buy (hold 3 and `holdMax` checked in the buy's own statement; two quick taps or two tabs can't
   overspend or overfill); selling (pays half rounded down exactly once, refused mid-floor, op ids can't be replayed); the new ticket
   base (5, +1 every 20 floors) on every path that pays a floor, paid once.
2. **The counter:** the weighted draw can't be steered or re-rolled by the client (reload, replayed result, a second tab); the free
   refresh is once a visit, server-side; the counter moves on every floor's end except a free leave; `ready: false` and locked items
   are refused by the server, not only hidden in the app.
3. **Items into a floor:** every held item goes in (`Fight.items`, one use op each); a free leave gives each back once, in one batch;
   `KeptFloor.used` as a list reads old saved floors without breaking (resume, history, download).
4. **Stored data:** the `tower_shop.refreshed` column's migration (existing rows fine), download and erase include it.
5. **Screens:** the seal's page, Sell, the God King's menu and the chip at every key size (stills in `notes/assets/tower-shop-v2/`);
   nothing hidden or shifting (docs/rules/eric.md); text per docs/rules/writing.md.
6. Calls the helper made (PR body; decision note `docs/decisions/2026-12-07-tower-shop-v2-rules.md`): flag any that break an Eric
   rule or the design, including "a new player sees the Extra Pawn alone until phase B".

## Output
Write `notes/review-tower-shop-v2-a.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report.

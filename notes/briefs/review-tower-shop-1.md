# Independent review: PR #1276, tower shop step 1 (Tickets)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: a new wallet in D1. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1276, branch `claude/tower-shop-tickets`, head 35a47576.
Its brief: `notes/briefs/tower-shop-1-tickets.md`; Eric's design: `notes/briefs/tower-shop-design.md` (both on `claude/director-notes`).

## Look hardest at
1. **Money correctness:** a floor pays exactly once per account (solo retries, a party's room and its retry, a reload mid-result, two
   tabs); a loss, draw or leave pays 0; the migration (existing wallets gain `tickets: 0`, nothing lost); the ledger ops and the static
   guard cover the new asset kinds; sign-in merge, erase and download include tickets and `tower_items`.
2. **The buy path** (no item is buyable yet, but step 2 switches them on): tickets can't go negative under two quick taps or two tabs; the
   guard re-checks inside the same statement; carry 1 holds; PAUSE_SHOP stops it; an item not `ready` or still locked is refused by the
   server, not just greyed in the app.
3. **The re-roll:** it can't be re-rolled by reloading or by replaying a result; the seed can't be steered by the client.
4. **Screens:** the card and the result-screen stack at every key size (stills in `notes/assets/tower-shop-1/`); nothing hidden or
   shifting (docs/rules/eric.md); the stack's space is held so nothing moves when the server answers.
5. Calls the helper made (PR body, "Calls made"): flag any that break an Eric rule or the design.

## Output
Write `notes/review-tower-shop-1.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER FIXES /
BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a short
report.

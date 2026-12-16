## Friend trades: server and core (off; admins only). Screens follow from Eric's pick.

Eric, Dec 14 and Dec 16 ("let's start the build"). Shape: notes/briefs/friend-trades.md. Decision: docs/decisions/2026-12-16-friend-trades.md.

**What changed**
- Friends can trade locker copies, both ways or as a gift, through `/api/trades` (GET/POST, GET/PUT `/:id`, `/:id/ready|confirm|cancel`). `TRADES.enabled` is false: only admins can trade, on both sides.
- The copies move in one guarded ledger batch with op `trade:<id>:<version>`: no dupes, no lost items, no double runs. It's guarded on each copy still being its giver's, the version, both Ready, both confirms, still friends, and neither closed nor banned. Every offer change bumps the version and clears Ready and confirms.
- Holds: an email on the account; a 72 h device; 7 days after a new way in; 30 days for copies got after a coin purchase; 7 days before a traded copy moves on.
- Never tradeable: admin copies, Welcome/HunChess/Weekly Cup items, residents' items, shop items, coins/crates/keys.
- Open trades expire after 72 h. Records go after 400 days. Deletion cancels and re-keys them. The download includes them, and the privacy page has a Trades item.
- New tables `trades` and `trade_items`; new columns `items.got_at` and `users.way_in_at`.
- Belgium: buying crates and keys with coins is refused (403).
- Area pages: shop.md, accounts.md.

**What players see:** nothing new while it's off, except the privacy page's Trades item, and in Belgium a refusal line on buying crates or keys with coins.

**Checks changed (old → new)**
- account-data.test SCHEMA_COLUMNS gains the new tables and columns.
- playwright.config ADMINS gains a trades admin.
- e2e/areas.json gains a "trades" area; new e2e/trades.spec.ts and server trades.test.ts (15 cases).
- No eric.md guard test changed.

**Lane:** full (stored data, items with paid value). Independent review on this head; a delta review once the screens land.

**Before the switch goes on:** the Terms line saying items "can't be ... traded" gets rewritten (with the screens); a PAUSE_TRADES kill switch; Eric checks Stripe's restricted-business list.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

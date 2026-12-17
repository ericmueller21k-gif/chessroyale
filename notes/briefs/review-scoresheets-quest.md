# Review: PR #1444, Scoresheets part 4, the Item Forger quest and the Forge Crate (Opus, xhigh; full lane; read-only)

Branch `claude/scoresheets-quest` (head e76121c9, main merged in by the director). Review `git diff origin/main...origin/claude/scoresheets-quest`,
about an hour. The design: `notes/briefs/scoresheets-build-4.md` and `notes/briefs/item-trackers.md` (Eric, Dec 17) on `claude/director-notes`;
the PR's decision note `docs/decisions/2026-12-17-item-forger-quest.md` and `docs/areas/scoresheets.md` give the author's calls. Eric's
calls (don't re-argue): play 5 games, +250 XP, a Forge (random tier) and the Forge Crate, no coins; every account gets it once, existing ones
too; the crate's item is non-tradeable; a finish pop-up with "Go there".
Look hardest at:
- **Paid once:** the quest's deal (once ever, races between two GETs, only where scoresheets are open, existing accounts), its completion
  (one op, a retried or doubled result write, two games finishing at once), the Forge's tier rolled and stored, the guard on "has no Forge Crate".
- **The Forge Crate:** opened once (two opens racing, a retry with the same request id), its pool (forgeable, not a ride, not the Banana
  Suit, no Welcome items), the 25% etching roll, `no_trade` holding everywhere a copy can move (trades, gifts, any admin or market path).
- **Stored data:** `forge_crates` and the quests 'once' period on a full table; account download and deletion; the ledger's new kind
  and the daily holdings check; `TRACKERS.enabled` off really meaning admins only (the deal, the quest's counting, the open).
- **Screens:** the quests card now has 4 rows plus the weekly. In the key-size sheet (`stills/scoresheets-quest`, `sheets/forger-quest-light.png`)
  "Got it" looks cut off at the small phone (360×640) and the laptop (1366×768). Check whether the card scrolls or overflows, and whether
  it did before this PR; if it's new, give the smallest fix. Home's pop-up ordering (one pop-up per visit), Go there's walk into the shop.
Run what you need (`npx vitest run <files>`; typecheck). Probes in your scratchpad; push nothing.
Report with send_message to "@parent": "can merge" or findings ranked High/Medium/Low/Nits with file:line, the failure and the smallest
fix. Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond that report, or
read auth/config files. Never touch the real database or the Cloudflare account. American English.

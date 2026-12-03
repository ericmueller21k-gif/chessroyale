# Fable audits, Dec 3: fresh eyes on five built systems (QUEUED, one at a time)

Eric, Dec 3: "have it do a pass through ... a solid just total review of something that's built into the game that could use a fresh
pair of Fable at like high setting ... see if it notices any gaping issues. Or ... queue up a few different audits, for a few different
spots ... with the usage for today and tomorrow, these are the kind of things to do."

**Model:** Fable (`model: fable`), effort high, read-only, one at a time (Eric's rule): start the next when the last reports.
Don't hand it our conclusions (Eric, Dec 1): the code and docs, never earlier review branches or verdicts.
Each: `review.md` on orphan branch `review/fable-<key>`, at most two pages, report in 5 lines. Findings become a fix helper's
brief (director), Musts first.

## Order (money and accounts first; the 50 v 50 after #1183 and #1186 merge, so it reads the final rules)
1. `money`: coins, wallets and the ledger; purchases, refunds, chargebacks, closed accounts; the shop, crates and their odds; rewards
   that pay coins or items. Pages: docs/areas/payments.md, shop.md; code under packages/server (search coin, ledger, wallet,
   purchase, refund, crate, reward), packages/core settings for odds and prices.
2. `accounts`: sign-in, sessions and tokens, guests, account deletion and closure, admin pages and their gates, rate limits, privacy
   and retention against what the privacy page promises, and what a public repo exposes. Pages: accounts.md, ops.md; the legal pages.
3. `crowd`: the 50 v 50 match from queue to results: scoring, cuts, votes (pre-game and mid-game), misses, timeouts and removal, the
   server's authority over what clients send, reconnects. Pages: crowd.md, matchmaking.md. Start only once #1183 and #1186 are on main.
4. `online`: online play's trust and resilience: the Durable Objects (lobbies, squads, events, town), reconnects, a restart or deploy
   mid-match, alarms, and the engine split where players' devices judge moves and check each other (engine.md "hybrid"): what a
   modified client can get away with. Pages: engine.md, ops.md, squads.md.
5. `ranked`: ratings, ranks and rank points, rank protection, seasons, queues and skill matching, leaderboards. Pages: ranked.md,
   matchmaking.md.

## Brief to send (fill <SYSTEM> and <SCOPE> from the list above, then as is)
You're looking at one part of HunChess with fresh eyes: <SYSTEM>. HunChess is a chess game where real people play each other (1 v 1
ranked, a 100-player crowd mode where each side votes a move, 2 v 2 squads, raids against bosses), on Cloudflare Workers and Durable
Objects, with a Preact app. Start with CLAUDE.md, docs/areas/README.md and the pages named here, then read the code: <SCOPE>.
Then, as an outsider who has to trust this with real players' accounts and money, answer in at most two pages:
1. The gaping issues: what breaks, loses a player's data or coins, pays twice, lets someone cheat or in, or crashes a match,
   worst first. For each: how to trigger it, file and line, and a probe (a failing test or a short script) if you can write one
   without touching the code under review.
2. What's promised (on screen, in the Handbook, the legal pages, the area page) that the code doesn't do.
3. What's built that doesn't earn its place (complexity or fragility for little gain), and what's missing that would.
4. The one change you'd make first.
Be blunt and specific. Don't change any code outside your review branch. Write `review.md` (and any probes) to an orphan branch
`review/fable-<key>` and report in 5 lines. American English. Commits end with only `Claude-Session: <your session URL>`.

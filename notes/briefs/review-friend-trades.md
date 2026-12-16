# Independent review: PR #1438, friend trades server and core (Opus, xhigh, alone; full lane; read-only)

Branch `claude/friend-trades` (head 370d94bd), on main 0cc6769f. Read the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1438
--jq .body`), docs/decisions/2026-12-16-friend-trades.md, notes/briefs/friend-trades.md (branch claude/director-notes) and
docs/areas/shop.md, accounts.md, payments.md. The screens aren't built yet (they wait for Eric's pick); review the server and core only.

Review for correctness and security bugs, about 60 minutes, without fix loops or fuzz marathons. Focus on:
- **Item safety:** any way to duplicate, lose or double-move a copy. Races: two trades on one copy, both confirming at once, a confirm
  racing an offer change, a copy sold back, gifted, worn, opened or deleted mid-trade, a retry with the same op id, the ledger leg pair
  and the daily balance check. The D1 batch's guards: can any statement run while another's guard failed?
- **Who can do what:** the switch off (admins only, both sides); not friends or unfriended mid-trade; banned, closed, deleted or guest
  accounts; one account touching another pair's trade by id; offering the other side's copies; offering copies you don't own.
- **Holds:** email, the 72 h device, way_in_at (set on both add paths?), the 30-day bought hold (how `got_at` is set for every way a copy
  arrives: crates, tower, rewards, shop, events, old rows with no got_at), the 7-day traded hold. Never-tradeable kinds can't slip in.
- **Stored data:** the migration on an existing database (ensureSchema / the fingerprint), indexes, pruning, deletion and the download.
- **Belgium:** the crate and key refusal can't be bypassed through another buy route (bundles, gifts, the town shop, the coin pop-up).
- **API edges:** input validation (readOffer), rate limits, sizes, unknown ids, stale versions, expiry.

Run the tests you need (`npx vitest run <files>`; typecheck). Write probes as small tests in your scratchpad; push nothing.
Report with send_message to "@parent": findings ranked High, Medium, Low and Nits, each with file:line, a concrete failure and the
smallest fix, or say plainly it's clean. Helpers never list processes, inspect /proc or the environment, print env vars, call
session/agent tools beyond that report, or read auth/config files. Never touch the real database or the Cloudflare account. American English.

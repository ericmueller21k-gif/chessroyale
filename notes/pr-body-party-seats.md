A party's seats are for its members' accounts, in Squads and 50 v 50 (a Battle Tower party's room already works this way).

**What changes**
- A party asks the matchmaker for its seats with its members' accounts. The lobby keeps them beside the party's pass and seats those accounts together. Anyone else comes in as a single player.
- One function, `modeRefusal`, answers whether an account may take a seat, for PLAY, a party's ask and the lobby.
- A member who signs in to another account on their device shows as that account in a Squads party at once. The search under way keeps the first account's seat, and the next PLAY counts the new one.
- `party-seats.ts` holds the check both modes share.

**No new text, and nothing looks different.**

**Changed checks:** none changed or removed.

**New checks:** `packages/server/test/party-seats.test.ts`, 21 test runs, most in both modes: a member's account, another account, a member with no account, a second device, a lobby and a party in line from before the deploy, a member who leaves or changes account in line, a single player coming back to their seat, a private lobby, a lobby closing meanwhile, and the matchmaker handing the accounts on.

**Stored state,** all optional, nothing to migrate:
- the party's record: `queue.accounts`
- the Squads lobby's: `parties[].accounts`
- the 50 v 50 lobby's: `crowdParties[pass].accounts`

A party in line, or a lobby waiting, from before the deploy has none. Its members sit by the pass as before, for that one search and lobby. An old server ignores the new field.

**Tests:** with main merged (the Battle Tower's parties, #1927): typecheck, all of `packages/server/test` (4,089) and the party tests of Squads, 50 v 50, Boss Battle and the Battle Tower on phone and computer pass. `packages/app/test` passed before the review's fixes, which are server only.

**Lane:** full (the `full-e2e` label), with an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBr99L6cV4K8k8Uje

A party's seats are for its members' accounts, in Squads and 50 v 50 (a Battle Tower party's room already works this way).

**What changes**
- A party asks the matchmaker for its seats with its members' accounts. The lobby keeps them beside the party's pass and seats those accounts together. Anyone else comes in as a single player.
- One function, `modeRefusal`, answers whether an account may take a seat, for PLAY, a party's ask and the lobby.
- A member who signs in to another account on their device shows as that account in a Squads party at once. The search under way keeps the first account's seat, and the next PLAY counts the new one.
- `party-seats.ts` holds the check both modes share.

**No new text, and nothing looks different.**

**Changed checks:** none changed or removed.

**New checks:** `packages/server/test/party-seats.test.ts`, 8 tests, four of them run in both modes (12 runs): a member's account, another account, a member with no account, a member on a second device, a lobby and a party in line from before the deploy, a member who leaves or changes account in line, and the matchmaker handing the accounts on. 10 of the 12 runs fail on main. The other 2 are the lobbies from before the deploy, which must stay as they were.

**Stored state,** all optional, nothing to migrate:
- the party's record: `queue.accounts`
- the Squads lobby's: `parties[].accounts`
- the 50 v 50 lobby's: `crowdParties[pass].accounts`

A party in line, or a lobby waiting, from before the deploy has none. Its members sit by the pass as before, for that one search and lobby. An old server ignores the new field.

**Tests:** typecheck, all of `packages/server/test`, and 17 party tests on the phone (Squads and 50 v 50) pass. `packages/app/test` passed before the last move of code between two server files.

**Lane:** full (the `full-e2e` label), with an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBr99L6cV4K8k8Uje

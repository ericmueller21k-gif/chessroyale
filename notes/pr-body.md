## Squads: Mercenary off the players' Mode vote

Targeted lane (shared Squads vote rules, server and screen).

**What changed**
- A players' lobby no longer offers Mercenary. Its card becomes a second "Coming soon" card in the same place and size, so nothing shifts.
- The server holds the rule. Outside a test lobby, a vote for Mercenary is refused, bots vote Classic, and a result there counts as Classic.
- Test lobbies (admins, and `SQUADS_TEST` locally) still offer Mercenary, and the `mode=` link still works.

**Player-visible:** the Mode vote shows Classic, Coming soon, Coming soon.

**Checks changed (old → new)**
- `packages/chess/test/squads-mercenary.test.ts`: "is the first vote: Classic, Mercenary, Coming soon" now runs on a test lobby's vote; a new test covers the players' vote (Mercenary's place disabled, counts as Classic, bots vote Classic). The rulesFromVotes Mercenary checks pass `mercenary: true`.
- `packages/chess/test/squads-lobby.test.ts`: the three-votes test reads a test lobby's votes; `rulesFromVotes({ mode: 1 })` → mercenary with `mercenary: true`.
- `packages/server/test/squads-lobby.test.ts`: Ann voted Mercenary in a players' lobby; now that vote is refused, she votes Classic, and the result is Classic.
- New: `packages/server/test/squads-mercenary-lobby.test.ts` "a players' lobby never offers Mercenary".
- New: `e2e/squads-mercenary.spec.ts` "a players' lobby: Mercenary isn't offered" (phone and desktop, passing locally).

Area page: `docs/areas/squads.md` (The Mode vote). Decision: `docs/decisions/2026-12-02-squads-mercenary-hidden.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvYfmqfPVo3W5sQUTx

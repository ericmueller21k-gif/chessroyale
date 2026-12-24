# Squads counts each person's own moves

**What changed**
- In Squads, a person's XP, coins, quests, daily reward and day streak count the moves they played themselves, and their time ends at their last one.
- A placement's crate and coins go to someone still in their seat who played at least half of its turns. Their own moves, a bot's in their seat and missed ones all count as turns, each once. Exactly half is theirs, and no moves of their own means none.
- Scoresheets already left a bot's moves out. Both now use the same list of seats a bot played each half.

**What a player sees**
- New line on the Squads results, at a place that pays a crate: "No crates: you played fewer than half of your moves." No other words changed.

**Lane:** full (coins, crates, XP). A second reader has it.

**Tests**
- New `packages/server/test/squads-own-moves.test.ts`: whole lobbies (back in the final for one move, away for three turns, a turn missed now and then, one played in three), the rule's edges, and the placement's coins.
- `packages/app/test/squads-reward-line.test.ts`: one check added for the new line.
- Checks changed or removed: none.
- Run locally: typecheck, and the Squads, XP, coins, scoresheets and language unit tests. No e2e spec was run locally.
- The results page was looked at in every key size.

**Docs:** `docs/areas/squads.md`, `docs/decisions/2026-12-24-squads-own-moves.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRszeNx42VuNdKpCEXi

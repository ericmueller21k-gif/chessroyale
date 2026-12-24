**Squads counts each person's own moves** (job 12, `pay`)

**What changed**
- In Squads, a person's XP, coins, quests, daily reward and day streak count the moves they played themselves, and their time ends at their last one. Moves a bot plays in their seat are counted apart.
- The placement's crate goes to someone still in their seat who played at least as many of its moves as a bot did. A tie is theirs, and a short match played whole keeps its crate.
- Scoresheets already left a bot's moves out. Both now use the same list of seats a bot played each half.

**What a player sees**
- New line on the Squads results, at a place that pays a crate: "No crates: a bot played more of your moves than you did." No other words changed.

**Lane:** full (coins, crates, XP), with a second reader.

**Tests**
- New `packages/server/test/squads-own-moves.test.ts`: back in the final for one move (paid for that move only, no crate); away for three turns and back for the rest (their moves, and the crate); the crate's rule for a short match, a tie and one move more.
- `packages/app/test/squads-reward-line.test.ts`: one check added for the new line.
- Checks changed or removed: none.
- Run by the author: typecheck, and the Squads, scoresheets and language unit tests. The browser specs run here.
- The results page was looked at in every key size, light and dark.

**Docs:** `docs/areas/squads.md`, `docs/decisions/2026-12-24-squads-own-moves.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRszeNx42VuNdKpCEXi

**What changed**
- One test only: `e2e/town-tags.spec.ts`, "name tags show only near you by default…". No player-visible change.
- It counted the names on the screen and needed at least six more in "Everyone" than in "Near you". The town's 50 guests wander, and in one run (PR #1615, shard 12) 16 of the 19 on the screen stood near you, so it failed and passed on the retry.
- It now places three test players of its own, walks you nine squares away from them and faces them. It checks those three by name.

**Changed checks (old → new). This test guards a rule in `docs/rules/eric.md` (names show only near you), so it needs Eric's OK before it merges.**
- "Near you": three figures past 5 squares have no name (new).
- "Everyone": more than 5 extra names → each of the three far figures has its name.
- After a reload: more than 5 extra names → each of the three has its name.
- Back to "Near you": more than 5 fewer names → none of the three has its name.
- Everything else is as it was.

**Tests**
- Run locally three times on phone and three on desktop: 6 of 6 pass.

**Lane:** targeted (a test only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

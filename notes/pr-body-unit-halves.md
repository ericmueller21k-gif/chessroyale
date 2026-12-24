# CI: the unit tests in two halves

The `unit` job took 9 to 14.5 minutes on Dec 24, and #1786's was cut off at the 15-minute limit with every test passing so far.

**What changed**
- `check.yml`: `unit` runs on two machines, packages/app and every other package but packages/chess. `check` still needs all of it green.
- `docs/areas/ops.md` and a decision note.

**What a player sees:** nothing.

**Checks**
- vitest's own file lists: 326 + 237 files are the same 563 as before, each once.
- No test and no limit changed. This PR's own run shows the new times.

Light lane: the workflow and docs only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

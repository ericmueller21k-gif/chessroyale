# The impact map names files e2e/areas.json doesn't place

Two pull requests today (#1668, #1670) failed CI's `unit` job at its first step because a new source file wasn't in `e2e/areas.json`. Each cost a second full run.

- `node scripts/impact.mjs`, run before starting and before pushing, now names such a file and what to add, with the rule CI itself uses (`unmapped` in `e2e/ci-select.mjs`).
- Players see no change.

**Checks:** one added in `packages/server/test/impact.test.ts` (a new file is named; a placed one isn't). None changed or removed. 8 of 8 pass there.

**Lane:** light (tooling). Decision: `docs/decisions/2026-12-22-impact-map-unplaced.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

# The impact map names files e2e/areas.json doesn't place (Dec 22, 2026)

Two pull requests in one day failed CI's `unit` job at its first step for the same reason: a new source file wasn't in `e2e/areas.json`
(`DockWords.tsx` in #1668, `called.ts` in #1670). Each cost a second full run. CI caught it, but nothing said so before the push.

`node scripts/impact.mjs`, which every helper runs before starting and before pushing, now names such a file and what to add, with CI's own
rule (`unmapped` in `e2e/ci-select.mjs`). The helpers' common rules ask for it too.

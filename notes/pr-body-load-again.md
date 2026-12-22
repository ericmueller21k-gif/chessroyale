A screen that didn't load tries again by itself once the device is back online. Targeted lane.

**What was wrong:** opened into a live match and cut off before the match screen had loaded, the app said "This screen didn't load" and stayed there after the connection was back, until a tap on Try again. The match went on without the player. Found while fixing #1630's test.

**What changed**
- `lazy.tsx`: the browser's `online` event does what the Try again tap does. Nothing else about the notice changes.
- The admin's coins grant (#1640's review): a count that can't be read again after the grant no longer shows as an error, and the button's number comes from `BOSS_TOKENS.coinsGrantMax`.

**Player-visible changes:** the notice goes away by itself once you're back online. Its look is the same, so there is no size sheet.

**Changed checks, old → new:** none changed or removed. New: one test in `e2e/install.spec.ts` (cut off while a screen loads: it says so, and back online it loads with no tap). No guard of `docs/rules/eric.md` touched.

Decision: `docs/decisions/2026-12-22-load-again-online.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

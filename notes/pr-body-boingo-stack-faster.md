## Boingo's Big Top Tower: the rows get much faster after the first

Eric, Dec 15, after trying it live: "way, way, way too easy ... The start one can stay slow ... the last one needs to be like super fast, like 4 times what it is now."

**What changed:** `BOSS_POWERS.boingoStack.stepMs` (ms a square), from 240, 215, 190, 170, 150, 135, 120, 110 to 240, 175, 130, 95, 70, 52, 38, 28. Row 1 is unchanged. Each row after it is about 27% faster than the one before. The top row is about 4x the old top's speed. The internal handbook was regenerated.

**What players see:** the sliding rows speed up sharply after the first, and the last single-square rows fly.

**Checks changed:** none. The unit tests read the speeds from settings (chess and app boingo-stack, internal-handbook, tower-shop: 147 passed). e2e boss-powers' stack tests compare the height to the taps, whatever the speed.

**Lane:** light (one settings list).
**Decision:** docs/decisions/2026-12-15-boingo-stack-faster.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

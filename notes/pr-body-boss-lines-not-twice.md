**Bosses: a moment's line is never the one it said last**

**What changed:** every boss battle moment (powers, ultimates, captures, Dash's taps, the Stranger's Cyclone, the Dice Block's Freeze…) picked its line by a hash of the moment, so the same line could come twice in a row (about 1 in 3 for a 3-line pool). One shared picker, `notTwice` in characters/said.ts, now moves to the next line when the pick would repeat the last one. Each moment keeps its own pick, so re-renders keep the same line. `pickLine` (every beat but the entrance) and 20 per-boss pickers use it. Once-a-game lines, town lines and the tower's reaction lines are left alone. Eric, Dec 13 ("a no-repeat follow-up after").

**The call** (docs/decisions/2026-12-18-boss-lines-not-twice.md): the pick stays keyed to the moment, so devices that saw the same moments still agree. A late joiner may differ after a repeat; nothing judged reads it. The last-line memory survives a rematch and clears on a new visit. docs/areas/bosses.md "Lines said once a visit" is updated.

**Player-visible:** a boss never says the same line for a moment twice running. Nothing on screen moves or resizes, so there's no key-size sheet.

**Lane:** boss (content wiring, app only, no protocol or server). A quick read-only review runs.

**Tests:** typecheck green. packages/app vitest: 261 files, 3776 passed. e2e on phone: boss-speech and boss-powers, 12 passed, 2 skipped. battle-tower.spec:1319 still holds, because a pool's first pick is the plain hash pick.

**Changed checks (old → new):** none removed or changed. Added: boss-character.test.ts "never say a moment's line twice running, and keep each moment's pick (Eric, Dec 13)". It fails on main's picker.

**Review fixes (Dec 18, 39046be):**
- A beat's line is now picked only where it's said. `bossBeat` returns `talks`, and `beatLine` picks in BossCharacter's say effect, so a quiet power moment can't become "the line said last".
- A power tip still advances the shared pick.
- Boingo's funhouse and the Stranger's poof use `notTwice` with the battle's pick.
- The cache is keyed by pool (a WeakMap).

Changed checks from the fixes:
- pig.test.ts "his meter full…": `bossBeat(...).line` → `beatLine(kit, bossBeat(...))` (same check, new API).
- Added three tests to boss-character.test.ts:
  - "pick a moment's line only where it's said…" (fails on the old pick)
  - "remember the line said last through a rematch, and forget it with a new visit"
  - "Boingo's funhouse: by the battle's pick…"

Tests: app vitest, 18 files: 345/345. e2e boss-speech on phone: 7/7.

Note: commit e5c069ae's Claude-Session line has a typo. The second commit carries the right line, so no force-push was needed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

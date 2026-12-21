# The Storm Wizard, made whole

Branch `claude/storm-wizard-2`. Lane: targeted. Note: `docs/decisions/2026-12-21-storm-wizard-whole.md`. He was the test champion, with the
God King's name, lines and sounds. He's now a full one. Only testers can pick him: Settings, Testing, "Champion", or `?champion=storm-wizard`.

- **His name** is "Storm Wizard" on banners and in texts.
- **His lines:** an old battle mage, dry and a little grand. As many for each cue as the God King, within the same length limits.
- **His 16 sounds** are made in code (thunder, crackle, wind, an old man's grunts), at the Ninja's loudness cue by cue.
- **All 14 animations are redrawn** on his same figure: wind in his beard, robes and cloak, a small cloud he raises over his palm as he
  waits, a storm over his staff, a whip of lightning for the strike, a cyclone for his Last Stand, and his hat knocked off as he falls and
  put back on as he gets up. The times, cues, frame and sizes are the God King's, as before.
- **His chromas** are unchanged.

**With the God King on, nothing changes:** `champions.test.ts` still matches every frame of his to main's pixels and times.

**Still to come on this branch:** his own effects on the board and his `cant`, on the `fx` slot; the key-size sheets; the perf specs.

**Shared code touched:** `ninja-sounds.ts` exports its building blocks, the identical change to the one on `claude/champion-baboon`.

**What a player sees change:** nothing. Only a tester can turn him on.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard's strike banner says "God King" → "Storm Wizard".

**Run locally:** typecheck; `champions.test.ts` (33 passed, 2 skipped).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrPGNaBz8VbGfop7Zi

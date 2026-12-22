# The Storm Wizard, made whole

Branch `claude/storm-wizard-2`. Lane: targeted. Note: `docs/decisions/2026-12-21-storm-wizard-whole.md`. He was the test champion, with the
God King's name, lines and sounds. He's now a full one. Only testers can pick him: Settings, Testing, "Champion", or `?champion=storm-wizard`.

- **His name** is "Storm Wizard" on banners and in texts.
- **His lines:** an old battle mage, dry and a little grand. As many for each cue as the God King, within the same length limits.
- **His 16 sounds** are made in code (thunder, crackle, wind, an old man's grunts), at the Ninja's loudness cue by cue.
- **His animations** are all redrawn on the same figure, with the God King's times, cues and frame, plus his own `cant`.
- **His own effects on the board:** a storm cloud gathers over the square and branching lightning comes down out of it, with rain and a scorch
  mark that fades. Play move brings one cloud and the strike brings three.
- **His twelve chromas** work with every new picture, Royal and Stained Glass too.

**With the God King on, nothing changes:** the tests still match his frames and his bolt and slashes to main's.

**Shared code touched:** `ninja-sounds.ts` exports its building blocks, the identical change to the one on `claude/champion-baboon`.

**What a player sees change:** nothing. Only a tester can turn him on.
**Stills:** `stills/storm-wizard-2`: six sheets of the eight key sizes, clips of a real battle (phone, laptop), GIFs, chromas, lines and sounds.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard's strike banner says "God King" → "Storm Wizard".

**Run locally:** typecheck; `champions.test.ts` and `champion-fx.test.ts` (46 passed, 5 skipped); the boss-dock champion test; every line in its
bubble at the eight key sizes (1,448 checks, none over). No frame over 20 ms in his strike or Play move at normal speed. Slowed 4x, his strike
matched the God King's; Play move had a longer frame in 2 of 6 runs (67 and 100 ms, against 50).

**Seen, not changed:** at 1024 × 768 with touch, every champion's effects land 128 px low, the God King's too.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrPGNaBz8VbGfop7Zi

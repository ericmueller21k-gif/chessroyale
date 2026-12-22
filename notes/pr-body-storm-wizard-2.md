# The Storm Wizard, made whole

Branch `claude/storm-wizard-2`. Lane: targeted. Note: `docs/decisions/2026-12-21-storm-wizard-whole.md`. He was the test champion, with the
God King's name, lines and sounds. He's now a full one. Only testers can pick him: Settings, Testing, "Champion", or `?champion=storm-wizard`.

- **His name** is "Storm Wizard" on banners and in texts.
- **His lines:** an old American battle mage, dry and a bit grumpy. As many for each cue as the God King, within the same length limits.
- **His 16 sounds** are made in code (thunder, crackle, wind, an old man's grunts), at the Ninja's loudness cue by cue.
- **His animations** are all redrawn on the same figure, with the God King's times, cues and frame, plus his own `cant`.
- **His own effects on the board:** a storm cloud gathers over the square and branching lightning comes down out of it, with rain and a scorch
  mark that fades. Play move brings one cloud and the strike brings three.
- **His twelve chromas** work with every new picture, Royal and Stained Glass too. His own secondary is
  silver now, because the charcoal it was looked too close to Pearl's.

**With the God King on, nothing changes:** the tests still match his frames and his bolt and slashes to main's.

**Shared code touched:** `ninja-sounds.ts` exports its building blocks, as on `claude/champion-baboon`.

**What a player sees change:** nothing. Only a tester can turn him on.
**Stills:** `stills/storm-wizard-2`: thirteen sheets of the eight key sizes, each cell checked by eye (battle, strike, a hit, Last Stand's
banner, blows and fall, two boards, Santa, the Hidden Boss's phase 2, solo's party, a tower floor, the raid with bots, Settings), clips of a
real battle on phone and laptop, GIFs, chromas, lines and sounds. No sheet: an online raid with other players, and a tower party.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard's strike banner says "God King" → "Storm Wizard"; his
hits are the God King's bolts → his own scorch, and none of the King's bolts; with no charges left, the King's shake → his own `cant`. No
browser test covers a champion without his own effects now; `champion-fx.test.ts` does, except for the shake.

**Run locally:** typecheck; the champion, art and sound tests (187 passed, 4 skipped); the boss-dock champion and tablet tests; every line in
its bubble at the eight key sizes (1,448 checks, none over); three `@perf` tests on the phone with him on. The fourth, the Hidden Boss's
phase 2, fails on and off on this machine with the God King too, before and after this merge.

**Seen, not changed:** in the raid at 900 × 700 the crowd's list covers part of his bubble, as it does the God King's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrPGNaBz8VbGfop7Zi

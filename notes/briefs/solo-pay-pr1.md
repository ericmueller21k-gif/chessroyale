# Solo pays little (PR 1 of notes/design-solo-pay-server-bosses.md)

Effort xhigh, **full lane** (money): `full-e2e`, an independent review. Branch `claude/solo-pay-server-bosses-1` from main.
Build section 3 of the design (`git show origin/claude/director-notes:notes/design-solo-pay-server-bosses.md`) as written: `SOLO_PAY`
in settings.ts (coins 0, tokens 0, levels wait); device-reported results pay no play coins (the strip's line), spend no boost minutes,
drop no boss token (`endSoloBattle`), and leave level rewards owed to the next room game (`grantXp` skips `payLevels` for a
device-reported game). XP, the daily reward, quests and the Welcome count are unchanged.

## The director's calls (section 14)
1. **Boss Battle parties (friends, no checker) and online raids with one person** go under `SOLO_PAY` too (one line in `lobbyXpGame`,
   keyed to those room kinds, not to `unvouched` in general: an honest room that lost its checker to a blip keeps today's rule). They
   are the same farm with a second account. Eric is asked separately whether he wants them server-played later.
2. **Levels wait** (section 3's reasoning) is taken.
Words per docs/rules/writing.md: the strip line, the level toast, the Handbook's XP lines. Decision note, payments.md, shop.md,
accounts.md (XP), bosses.md where the party's pay is described. Tests: the money review's probe 1 becomes a test that passes; a level
reached in a device game pays at the next room game, once.

Push at each step; `notes/pr-body-solo-pay-1.md` on claude/director-notes; report in 5 lines. Commits end only with a
`Claude-Session:` line (no Co-Authored-By).

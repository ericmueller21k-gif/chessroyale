# Bosses, phase 1 job A: steps as data in the runner (Nov 29, 2026)

From the boss architecture's design (`DESIGN.md` on `claude/boss-architecture`, 2 a). Nothing a player sees changes.

- Each boss's turn steps are on his sheet (`BossRules.steps`); the runner's `nextStep`, `playStep`, `applyStep` play them. The kit,
  the parity test's solo and the sims have one branch and name no boss. The old runner methods are aliases until jobs B and C.
- The calls: a timed step's stand-in input (nobody at the screen) is nothing for Lights out and the Rush, the safe square for the
  Dodge (a miss there ends the battle), as the kit played them. The parity test's host now answers the pass guard and Double hop as
  `net.ts` does. Not steps: work beside his move (hoops, crease, beam, storm), Dash's stall skit, Hollow's dark tries.
- Proof: every kit and parity battle replayed before and after (`boss-steps-trace.ts`): the same, line for line.

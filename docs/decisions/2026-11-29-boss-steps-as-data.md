# Bosses, phase 1 job A: steps as data in the runner (Nov 29, 2026)

From the boss architecture's design (`DESIGN.md` on `claude/boss-architecture`, 2 a). Nothing a player sees changes.

- Each boss's turn steps are on his sheet (`BossRules.steps`), played by the runner's `nextStep`, `playStep`, `applyStep`; the kit,
  the parity solo and the sims have one branch and name no boss. The old methods stay as aliases (a no-op for another boss).
- Calls: a timed step's stand-in is nothing, or the Dodge's safe square. `passGuard` and `wholeTurn` go by kind (Alfil's: the fusion
  only); `passGuard` is the request's `pass`, tied to `lobby.ts`. The kit fails a step that never clears (a live match would hang).
- Proof: every kit and parity battle replayed before and after (`boss-steps-trace.ts`): identical.

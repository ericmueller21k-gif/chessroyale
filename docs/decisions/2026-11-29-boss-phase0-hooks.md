# Bosses, phase 0: the screen's hooks (Nov 29, 2026)

From the boss architecture's design (`DESIGN.md` on `claude/boss-architecture`, 2 b and c). Nothing a player sees changes.

- Each boss's `turnHoldMs`, summed once (`bossTurnHoldMs`) for solo and the server; the boss kit checks it against the old sum.
- `BossUi` gains `turnMoments`, `shownBoard`, `jolt`, `prewarm`, `reset`; `Boss.tsx` and `BossCharacter.tsx` import no boss's file.
- The call: `BOSS_UI` keeps the old chain's order (tested), but the Saw Swap now answers at Sawyer's place, and the last-move mark
  is the shown board's own. Both matter only where two bosses show a board at once.
- What has no hook yet comes through `BossPowers.tsx` until later phases.

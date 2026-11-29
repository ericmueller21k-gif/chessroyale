# Bosses, phase 0: the screen's hooks (Nov 29, 2026)

From the boss architecture's design (`DESIGN.md` on `claude/boss-architecture`, 2 b and c). Nothing a player sees changes.

- Each boss's `turnHoldMs`, summed once (`bossTurnHoldMs`) for solo and the server; it gets the timing module as an argument,
  since boss-timing reads every boss's numbers as it loads.
- `BossUi` gains `turnMoments`, `shownBoard`, `jolt`, `prewarm`, `reset`; `Boss.tsx` and `BossCharacter.tsx` import no boss's file.
- The call: `BOSS_UI` keeps the old chain's order, but Sawyer's Saw Swap now answers at his place (after Big Boy, not after Don
  Dough), and the board's last-move mark is the shown answer's own (Dash's "Hang on" lends his to no other). Both only matter on a
  floor where two bosses show a board at once.
- What has no hook yet (the timed steps, the snack, the God King's lines) comes through `BossPowers.tsx` until later phases.

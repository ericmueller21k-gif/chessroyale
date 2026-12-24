# Squads counts each person's own moves (Dec 24, 2026)

- **What counts:** a person's XP, coins, quests, daily reward and day streak in Squads come from the moves they played themselves, and their time
  ends at their last one. The moves a bot plays while it has their seat are counted apart (`botPlayed`). Scoresheets already worked this way
  ([docs/areas/scoresheets.md](../areas/scoresheets.md)); both now use the same list of seats a bot played each half.
- **The placement's crate** goes to someone still in their seat who played at least as many of its moves as a bot did. A tie is theirs. The director's
  call: a share rather than a flat 10 moves, so a short match played whole keeps its crate.
- **What they're told:** "No crates: a bot played more of your moves than you did." No line we had fit.

Tests: `packages/server/test/squads-own-moves.test.ts`.

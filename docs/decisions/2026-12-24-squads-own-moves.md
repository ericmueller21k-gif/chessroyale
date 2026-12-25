# Squads counts each person's own moves (Dec 24, 2026)

- **What counts:** a person's XP, coins, quests, daily reward and day streak in Squads come from the moves they played themselves, and their time
  ends at their last one. A bot's moves in their seat are never theirs. Scoresheets already worked this way
  ([docs/areas/scoresheets.md](../areas/scoresheets.md)); both now use the same list of seats a bot played each half.
- **A placement's crate and coins** (`PLAY_COINS.bonus.squads`) go to someone still in their seat who played at least half of its turns. A turn is
  one of their moves, a bot's or a missed one, each once. Exactly half is theirs; no moves of their own means none. The director's call: a share
  rather than a flat 10 moves, so a short match played whole keeps its crate. Without the placement's coins there is no win's bonus in their place.
- **What they're told**, at every place, as each pays a crate or coins: "No placement rewards: you played fewer than half of your moves." It travels as its own field
  (`underHalf` on `placed`), so an app from before the change shows no line.

Tests: `packages/server/test/squads-own-moves.test.ts`.

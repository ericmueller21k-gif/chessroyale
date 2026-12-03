# A player in review is rated like anyone (Dec 3, 2026)

The ranked audit (`review/fable-ranked`, issue 1; the director's brief): two throwaway reports froze any 1 v 1 player's rank, and the
frozen side paid its opponents without limit (50 thrown games: Paragon V to ladder 2868). Changed:
- `recordDuel` has no hold: a player in review's games, dodges and leaves move their rank as anyone's. `LEFT_OUT` keeps them off the
  ladder while the case is open, a person's ban repays their victims (Rank Protection), and a cleared player keeps their games.
- A cheating report counts toward a review only from an account that shared a match with the player (a 1 v 1 game, or a result of the
  same lobby within `RANK_PROTECTION.crowdMatchMs`); a stranger's is kept and opens a watch. 1 v 1 games count toward "new".
- Every new ranked account starts at 1500 (`RANKED_1V1.rating.start`), never `users.rating`, which let a rowless account seed up to 2400.
- Left as it is (out of this brief's scope): the mode ranks' own hold (50 v 50 and Squads, off for players) and coins while in review.

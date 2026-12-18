# Farming rank points between accounts (Dec 3, 2026)

The ranked audit's issue 3 (and the online audit's 6): nothing limited rank points between the same two accounts or from throwaways.
- **The same pair** (`RANKED_1V1.pair`): past 3 rated games against each other in 24 hours their games are unranked (kept for fair play,
  `ranked_1v1_games.unrated`), and neither gains more than 40 RP from the other in that window. Unranked, the player knows the game moved
  nothing ("Unranked game"); the Handbook says the limit. The matchmaker still pairs them (a quiet queue keeps playing).
- **New accounts** (`newAccounts.winShare` 0.5): an established player's win over an account with fewer than 10 games gains half, as a
  loss to one already cost half.
- `packages/sim/scripts/farm-estimate.ts`, a Paragon V player winning every game for 400 games: one 2400 account throwing went from
  Radiant II (2695) to Paragon IV (1345, 9 rated); throwaways at 4 games each from Radiant IV (2505) to Sublime II (2310), 10 each from
  Sublime I (2368) to Illustrious II (1842). Throwaways at 1 game each barely move (Radiant III 2589 to Radiant IV 2519): the ladder
  follows the hidden rating, which climbs against accounts that always lose. Each of those needs its own signed-in account and device,
  and a busy queue pairs new accounts with new accounts first. Left for the director: a collusion signal in fair play, if it shows up.

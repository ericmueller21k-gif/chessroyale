# "Est. rating" counts only the moves made while the game was open (Dec 24, 2026)

- **The problem:** a new player's won boss battle read far too high. In a won game almost any move gives nothing away, and those moves counted.
  Over 12 test games by Stockfish set to 1500, 71% of its moves came with the game at 99% or more, and the line read 2,724 (the median).
- **Now** the line on a boss battle's result page counts only moves where the best move left you a 10% to 90% chance (`EST_RATING`). Fewer than 3
  of them shows "—", as 2 of the 12 games would.
- **Still high:** the same Stockfish at 1500 still reads about 1,900. A real player's 1500 may read differently.
- **Numbers removed:** "Most dangerous players this match" shows names alone on boss battles, same order and row sizes. Its numbers count every
  move, so yours could differ from your Est. rating on the same page. The 50 v 50 and Classic keep theirs.
- **Online,** the reveal says if the game was already decided (`decided`), worked out with the boss's rules in, and the match keeps it for a
  reload. A match without it shows the old number.
- Nothing else that uses a rating changed.

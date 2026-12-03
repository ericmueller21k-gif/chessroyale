# The timeout move's remaining gap (Dec 3, 2026, director)

Eric (Dec 2): a timed-out move should be safe and mid-tier, never strong, so that doing nothing never pays.
After the review's fix round the timeout move skips the top 3 and picks a move losing 6 to 15 points that keeps the game: a mean loss of 3.3 points against a 900 player's 6.1 (1,547 positions).
The judge scores only its top 8 moves, which rarely hold a 6-point loss; reaching further spoils 13% of games.
Call: ship it as is. Having the judge also score a few safe moves outside its top 8 on a turn nobody picked (mean 4.3, nothing spoiled) is a protocol change for about one point, so it waits until playtests show players leaning on timeouts.

Closed by the timeout limit (Eric, Dec 3): docs/decisions/2026-12-03-timeout-limit.md.

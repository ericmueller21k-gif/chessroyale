# A draw offered to a bot (Dec 2, 2026)

Eric, Dec 2: "I just offered a draw against a bot, like one of the boss's bots, and it's just sitting here doing nothing. Like I'm
completely locked out of the game while I wait for it to accept a draw that it can't accept."

What we found: the bot game (`BotDuel`, town bots and sidekicks included) did answer, after 0.7 to 1.5 s, but a decline showed
nothing (the "Draw offered" line just went), and a bot whose engine erred or hung never moved again (`think` kept its ply and
never retried), which sits exactly like a game locked waiting. Residents in ranked already answer every offer in 1 to 4 s.

What changed: the bot answers from its ticker `RANKED_1V1.bot.draw.answerMs` after the offer, by `botTakesDraw` on its
Stockfish's quick look or, with none in time, the material (clearly worse: yes; level or worse past ply 30: yes; about level with
4 or fewer pieces: yes; else no, so it plays on in the opening). A failed or hung engine move gives way to a random legal move
after `bot.stallMs`. A declined or lapsed offer, from a bot or a person, says "<name> declined the draw" in its place until
your next move. The call: a bot clearly worse takes a draw at any point, as a person would (the brief said decline otherwise).

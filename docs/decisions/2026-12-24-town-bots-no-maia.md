# Bots without Maia are as strong as they say (Dec 24, 2026)

Eric, Dec 23: easy town battles should be really easy. A town bot or the 1 v 1 queue's bot plays Maia at its rating. While she loads, or
where she can't, it played Stockfish at that rating, 1320 at least. Measured, the 700 bot was a little too strong (58% against Maia at
700) and every bot from 900 up too weak (8% at 1300).

- **`BOT_STAND_IN`:** up to 2500 the bots now draw as the bosses' stand-in does (`easyDraw`, one function), with a draw table of their own.
  The bosses' table is set against their powers and is far too loose for plain chess at 700 to 900. The bosses' numbers don't move.
- **40,000 nodes a move,** not the bosses' 250,000: it has to fit a bullet game on a phone.
- **Maia late:** past 1.5 s (`BOSS_BRAIN.timeoutMs`), or the bot's think if longer, the stand-in answers. It was a random legal move after 4 s more; that is left
  for when no engine answers.
- Maia still takes over from the bot's next move once she's loaded.

These games move no rating and pay nothing. The Colosseum's bots are only shown and stay as they were.

Numbers: [town-bots.md](../../reports/town-bots.md).

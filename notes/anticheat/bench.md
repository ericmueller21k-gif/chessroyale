# The bench: a real person's seconds, on their own and copying by hand

**Handoff (Jan 1)**
1. Branch `claude/anticheat-bench`: the page `/bench` (admins only), its reader `scripts/bench-read.ts`, the tester's guide `docs/fairplay-bench.md`.
2. **No real measurement yet.** Nobody has played it. The 4 s by hand (decoy) and the 3 s cut (beyond the moves) are still guesses until files come in.
3. What we need: five people or more, each with at least 10 plain take-backs by hand (4 games or so). With ten minutes only: the by-hand game first.
4. A tester must be an admin today. Volunteers from outside need another way in: the director's call.
5. Read the files with `npx tsx scripts/bench-read.ts <folder>`. Files never go on a branch.
6. Helper D (`claude/opt-in-checks`) adds its try-out as a section of its own (`bench/CheckTry.tsx`) and uses BotDuel's `preset` argument. This branch goes in first.

## What a file holds
A random six-digit number, phone or computer, where the second board was, their level in three steps, about how many moves weren't passed along. For each game: the whole
game, and for each of their moves the ms the game counted (the device's clock), their clock before it, the first touch of the board and how many, dragged or tapped,
premove or not, how long the page was left, and the round trip to our server as the move was made. A live game's time is about `ms` + `line`.

## Choices
- Blitz 5+3, 25 of their moves, the practice bot at their own hidden rating, the same color in all games, and which kind comes first at random.
- The bot takes every even trade that can be taken back. Two Stockfish players at a set level, 8 games each way, 25 moves, counted from move 7 on: take-backs a game 0.6 → 2.0 at 1500, 1.0 → 2.9 at 2000. Few
  games: a direction. It also makes the bot's games a little unlike a person's.
- The reader keeps take-backs, only legal moves and ordinary moves (10 legal or more) apart, and counts moves within 2, 3, 4 and 5 s with over a minute left.

## What it can't tell
- The testers know they're timed and have nothing to win, so somebody practiced at it may be faster. Read the fastest tester, not only the middle one.
- Copying by hand only: a program that reads the board, or a friend calling out moves, isn't measured.
- One person's games are a first idea and can't set a number.

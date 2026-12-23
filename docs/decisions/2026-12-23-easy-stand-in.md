# A weak boss without Maia plays weakly too (Dec 23, 2026)

Eric wants the easiest levels "stupid easy". While Maia loads, or where it can't run, those bosses played Stockfish, and nobody won floor 1 (40 games).

- **The easy stand-in** (`BOSS_STAND_IN`): a boss meant for Maia 1000 or under draws loosely from Stockfish's scores, raids and Crowd bosses
  too. Above 1000 nothing changes.
- **Maia takes over** from the boss's next move once loaded. Its files are fetched as Boss Battle, the tower's clerk or the dungeon opens.
- **Moo's Full Moon** played the engine's best moves for ten turns. On Very easy and floors 1 to 10 it plays at Maia 1000 (`fullMoonEasy`).

Numbers: [easy-stand-in.md](../../reports/easy-stand-in.md).

**Not done:** the town's bots without Maia (`duel.ts`) still play Stockfish at 1320 or more.

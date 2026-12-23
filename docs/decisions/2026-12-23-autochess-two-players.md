# Auto Chess between two people: the server's half (Dec 23)

The rules are the bot game's own (`@chessroyale/chess/autochess`).

- **The server works out every fight** and sends both players its moves; devices only play them back. The result has to be beyond either
  player's reach, and Safari and Chrome can't disagree. It costs little: about 1.5 s of computing a fight. It works a few moves at a time and
  sends them as they come, so nobody waits.
- **No seeds.** The bot game rolls everything from one seed. A player could work a seed out from their own shop and read every later offer, so
  online each roll is drawn fresh.
- **A drop:** the game goes on, and 60 s away loses. Pausing would let a player buy time to think.
- **Every game ends:** three rounds in a row of doing nothing counts as away, and round 25 is the last (137 bot games took 6 to 11).
- **Quick chat only, in the meeting,** under 1 v 1's rules (signed in, old enough, no chat ban, its limits). A block keeps two people from being paired.
- **Fair play's silent pool is not used here:** the server decides everything, so an engine helps nobody. A ban still refuses the search.
- **Cost:** a counted 7-round game made 250 stored rows, 316 messages and 100 alarms over 7.5 minutes: about $1 for 1,000 games.
- **Beta testers** get in with their own check once their PR (#1686) is merged.

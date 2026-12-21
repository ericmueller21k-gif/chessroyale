# The 1 v 1 search starts once its stage can be drawn (Dec 21, 2026)

- **Found by** the ranked 1v1 "stage" e2e flake (#1587's full run, phone): Bo's page never showed the stage. `/1v1` (and home's 1 v 1
  button, and a town table's Ranked) started the queue at the same moment as the load of the match's chunk, where the stage lives. With an
  opponent already waiting, the match was made in one round trip and the server's 2.5 s versus moment ran behind the plain loading screen:
  measured with the CPU slowed 8×, Bo saw 1 to 1.7 s of it; on a busy CI runner none, and the game opened on the vote.
- **Changed:** App.tsx `searchOnceDrawn`: the search's first ask waits for the chunk (`game.preload()`), so the search stage is up before
  a match can be found and every player sees the whole versus moment. A chunk that fails to load starts the search anyway, as before.
- **Cost:** none to see: the chunk was loading anyway, and the search couldn't be drawn without it.

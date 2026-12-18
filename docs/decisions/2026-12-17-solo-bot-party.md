# Solo's party is bots on your device (Dec 17, 2026)

- **Eric:** "if you want to play with friends, it should have to be in the Battle Tower, because that makes solo mode always a local
  thing. You could invite 2 bots ... little sliders for their skill level ... Whatever you think." Also: "you can just change the
  switch on that" (the random boss with other people).
- **Now:** a circle brings a bot; its slider under your name sets its rating (`SOLO_PARTY`), grayed until a bot sits there; both
  remembered on the device. START plays the party's battle on the device. The line under START points friends to the Battle Tower.
- **Calls:** the bots use the game's rating-calibrated bot pick (`BOT_LOBBY.skillAt`), not Maia (too slow for a team turn on a
  phone). You fight the boss you picked. Only your picks are re-checked, so a bot's never reaches the engine server, and a move only a
  bot picked never scores above the best. A party win moves "Play 2 Boss Battles" but never "Win a Boss Battle" (bots can carry it).
  No party with the Hidden Boss (his fight is Boss alone's): the seats show grayed and START goes alone.
- **Old online parties (director's call):** an old party link (`/boss/party/CODE`) opens Boss Battle with the floating "That party
  has closed." note, and a party this device remembers shows that note once on Boss Battle and is forgotten (`forgetParty`). No
  server call, since every such party is closed now. Guard: `e2e/lobby-close.spec.ts` (unchanged).

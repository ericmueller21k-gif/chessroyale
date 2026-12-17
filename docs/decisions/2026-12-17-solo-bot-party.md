# Solo's party is bots on your device (Dec 17, 2026)

- **Eric:** "if you want to play with friends, it should have to be in the Battle Tower, because that makes solo mode always a local
  thing. You could invite 2 bots ... little sliders for their skill level ... We can use Maia for that probably ... Whatever you think."
  Also: "before, we had it where you play a random boss when you have other people, but you can just change the switch on that."
- **Before:** the stage's two circles made an online party with a link for friends (admins could add server bots); START played a
  private online raid, against the leader's pick.
- **Now:** a circle brings a bot; its slider under your name sets its rating (`SOLO_PARTY`), greyed until a bot sits there. Both are
  remembered on the device, and a tap on a bot removes it. START plays the party's battle on the device. The line under START reads "To play with
  friends, use the Battle Tower in Chess Town."
- **Calls:** the bots use the game's own rating-calibrated bot pick (`BOT_LOBBY.skillAt`), not Maia, which settings.ts already calls
  too slow for a team turn on a phone. I read the random-boss line as: you fight the boss you picked, with no random switch. The
  server's party routes stay, unused.

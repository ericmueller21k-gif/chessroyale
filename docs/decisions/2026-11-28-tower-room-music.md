# The Battle Tower plays its own music again (Nov 28, 2026)

Eric, Nov 28: "I said strip all the music and make it all the town music when you go into buildings, but that's only true for the
bosses... the shop can be the town music still, but the battle tower, the moment you walk in, it should switch to its own soundtrack."

What changed: `ROOM_OWN_MUSIC` (settings.ts, `["tower"]`) lists the buildings that play their own theme as you walk in while
`ROOM_BOSS_MUSIC` stays off; `shops.ts` `roomMusicOn` reads both. The tower's lobby and floor room play `tower` again (Nov 19's
behavior); every boss's home and shop keeps the town's music.

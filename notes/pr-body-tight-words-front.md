**Words cut from home, the queue, the end pages and the pop-ups.** Light lane: words, their markup and two CSS rules. One commit a screen, so any line can come back. Stills, and every key size: branch `stills/tight-words-front`, commit 4701cdd96.

| Screen | Before | After |
|---|---|---|
| Home, 50 v 50 | Solo queue *join a lobby*, Party *up to 7 friends*, Bots *99 bots, now* | The three titles (the line above PLAY says what each does) |
| Home, Squads | Solo queue *join a squad*, Party *up to 3 friends*, Bots *Soon*; "Solo queue: bots fill any empty seat after 60 s" | Solo queue, Party, Bots *Soon*; "Bots fill any empty seat after 60 s" |
| End page, you resigned | "Out in 100th place of 100. A bot plays your seat." and "It counts as a loss." | "Out in 100th place of 100." (the Resign question has just said the rest) |
| End page, in at the end | Victory! and "Your team (White) won the game: a win on your record." | Victory! (cut before the end, the line stays) |
| End page, table of 100 | "All 100" and "Out at · a move" over the columns Out at and Lost | "All 100" |
| End page, you left after a cut | "Out at move 26", "23rd of 100", "You left before the end. Your place stands." | "Out at move 26", "23rd of 100" |
| A raid's end page | "Ginger defeated!" and "The crowd beat Ginger!" (also "Ginger won.", "A draw with Ginger.") | "Ginger defeated!" |
| Move-by-move review | "e4 · best a3" over the board, "Best was a3." under it | "e4 · best a3" |
| Review, its last line | "Scores compare your move with everyone who picked that turn. Close calls are re-checked with a deeper search before every cut." | "Scores compare your move with everyone who picked that turn." |
| Bot level box | "Pick the bots' average rating" under "Bot level" | Gone |
| Play with friends | "Makes a lobby and copies its link: send it to your friends. Empty seats fill with bots when you start." | "Empty seats fill with bots when you start." (the lobby says the link is copied) |
| Queue, a computer | "Your pawn is gold-ringed in the grid" | Gone |
| Party queue, no one in yet | "Tap + to invite friends, then Find match" and "Tap a + to invite a friend" | The first; your card says "Just you" ("Your party" on a phone) |
| Weekly Cup pop-up, live | "Live now · Round 3 of 7", "LIVE Round 3 of 7", "Watch the games as they're played." over Watch games | The event's day, "LIVE Round 3 of 7" |
| Weekly Cup pop-up, called off | Why it was called off, twice | The event's day, and why once |
| Weekly Cup, check in | "You're registered. Check in now so you're paired in round 1." | "Check in now so you're paired in round 1." |
| Day streak note | "Missing a second day within 7 days, or two days in a row, starts it again." | "Missing a second day within 7 days starts it again." |
| Welcome Crate notice | "It's in your inventory's Crates: see what's inside now ..."; "The crate is under Crates and the capsule is under Champions. ..." | "See what's inside now ..."; "The capsule is under Champions. ..." (Go to inventory opens on Crates) |

**Checks changed, old → new:** `home-ranked`, `matchmaking`, `front-door`: the options' texts with sub lines → titles only, and "Solo queue: bots fill" → "Bots fill" (also `squads-play`). `resign`: shows "It counts as a loss." → doesn't; "… of 50. A bot plays your seat." → "… of 50." `crowd`: "You left before the end. Your place stands." → no line; `.team-result` always shows → only when you were cut. `champion-capsule`: the notice's new words. The `home-ranked` checks are in "home, said once (Eric, Oct 28) … titles only"; the test guarding the options panel's rule is unchanged.

**Keys gone:** `home.joinALobby joinASquad upToFriends botsNow botLevelAbout lobbyInfoBoss`; `queue.goldRinged tapAPlus yourPartyInvite`; `events.liveRound youPlay watchThem`; `results.outAtAMove leftEarly crowdBeat bossWon bossDrawLine bestWas wasBest`. **English changed:** `home.lobbyInfo squadsHint`, `results.scoresAbout`, `events.registered`, `quests.streakMiss`, `notices.inCrates inCratesLevel bothLocked bothWhere`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5tybvjeyX3QmBcrm

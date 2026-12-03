# Solo pays only on a game the server replays (Dec 3, 2026)

The money review's issue 1: `/api/xp/solo/start`, a wait, and `/api/results` paid a day's solo XP, coins, crates and keys with no chess
played, and `/api/boss/solo/start` + `/finish` a boss token. Now a solo result and a boss finish carry the game (`SoloMatch.soloLog`), and
the server (chess's `checkSoloLog`, `SOLO_CHECK`) pays nothing unless every move replays legally, the mode is the one the start named, and
its clock allows a second a turn; moves count up to what the boards hold, and a win stands only where a board shows your mate or the cap.
**Calls:** a move count past the boards is capped, never refused, so an odd honest game can only lose XP it couldn't prove (the boss kit
plays every boss's battle through the check to keep it so). Classic keeps the device's win (no boards; it's being reworked). **No server
spot-check of the boss's moves:** his brain runs on the device with its own randomness and deliberate slips, so only a loose band could
never refuse an honest win, and anyone who can make plausible boss moves can run the app's own boss; it would buy little for engine calls
on every win. A made-up but legal game still pays like a real one; the real limits are the daily caps, and fair play's boss results guard.

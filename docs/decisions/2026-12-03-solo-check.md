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
**Changed the same day by the review of #1192** ([2026-12-03-solo-check-tied.md](2026-12-03-solo-check-tied.md)): turns count only where
a board holds their position, a base never counts as a move, a board's game ends where the runner ends it, Classic never pays a win, and
a solo token waits for the server's 5 minutes again. **What the check stops** is a record that isn't shaped like a game. Any record
that passes, made up by a chess program or recorded from a real game, can be sent again and pays each time up to the daily caps, so no
stricter check closes that: it stays open before PR 12 (payments.md, Open items). Classic's check stays as it is until its rework.
Changed again by the delta review ([2026-12-03-solo-check-delta.md](2026-12-03-solo-check-delta.md)).

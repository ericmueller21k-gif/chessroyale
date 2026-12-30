# Independent review: 1 v 1's clocks, and coming back into a game

Read `notes/briefs/rules-common.md` first. Read only: push nothing to the code. Branch `claude/1v1-clocks` at `ac5b289d7`, compared with `origin/main`. PR text: `notes/pr-body-1v1-clocks.md`. Build brief: `notes/briefs/1v1-clock-fixes.md`. Lane: full (chat bans are stored moderation; an optional field in the 1 v 1's protocol).

About 45 minutes. Prove a suspected fault by making it happen, in a unit test or a local game; don't report a guess as a fault.

1. **Chat bans** (`duel-do.ts`, `duel-room.ts` `ch.unread`). Can any line, typed or quick, from a banned player or one with chat switched off reach the other side: while the reads are running, after a failed read, after the object is evicted and wakes, with two sockets of one account, on a hello sent again, in a rematch? Can an honest player be left unable to chat for the rest of a game after one failed read? Does a watcher or a guest get anything new?
2. **The game before the chat.** Between the two messages: a move, a resignation, the end of the game, the other side's chat line, a dropped socket. Are lines lost, doubled or out of order? Does the chat's place on screen move on a phone or a computer?
3. **`finish()` for every ending** (`rules.ts`): resign, agreed draw, abort, no first move, flag, flag against bare king, mate, draws made by a move, a cup forfeit, the test ladder's buttons. The clocks shown, the stored game, and anything that reads the clocks afterward (fair play's times, the end page, the profile's game, the finisher). Does a changed final clock change any stored number something else depends on?
4. **Server times converted as they're read** (`localView`, `shown`). Everything in `duel.ts` that still mixes a server time with a device time: the pending move, the flag's guess at 0:00, the chat's line times, the vote's flash, the countdown's sounds, a rematch, a game left and joined again. Can a clock jump up or down visibly when the difference is corrected in the middle of a turn? Screens that compare the snapshot's object for sameness.
5. **`accept: true`.** Every mix of old and new app and server, and the practice players' program. An accept sent again after a dropped socket. Can a real offer's accept ever be dropped while the offer stands?
6. **The bot game** (`wake`, `sleptMs`, `stallMs`). A phone locked on your turn, on the bot's, in the vote, in the countdown, during a draw offer; a slow device whose page hangs for over 2 s in the middle of play; a town bot's game loading its engine. Can the bot freeze, move twice, or play after the end?
7. **The queue's lost ask** (`res.ok` with a body that isn't ours): the first ask, Cancel during the wait, a real refusal from our server.
8. **The tests.** Do the new ones fail on the old code for the reason they name?

Any fair-play or account weakness: by message to the director only, never on GitHub or in a file.

Report by `send_message` to session_01JuCWRvS8s1R844zXALBNfq: blockers first, each with how you made it happen, then small things, then what you checked and found fine, and what you didn't check. Don't wait on CI.

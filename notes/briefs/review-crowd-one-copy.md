# Review: the 50 v 50 stores one copy (Opus, high, read-only)

Branch `claude/crowd-one-copy` at a742be3b193ac594158a60f17f75638b1bb0a8a5. Read only its own two commits (a81e5dae7 and a742be3b1), and
`notes/pr-body-crowd-one-copy.md` for what they claim. Finding it comes from: `notes/hunt/crowd.md`. You don't push, comment or change anything.
1. **Nobody misses a message.** The cached list of sockets: every way a socket joins, leaves, changes who it is, is refused, errors, or comes
   back after the room slept (hibernation). Could a player, a watcher or an ex-player get what isn't theirs, or a seated player get nothing?
2. **Nothing is lost when the room restarts** between any two writes: a vote, a clock change, a cut, the final, the results, rank points.
   Every place that reads the kept message now gets the newest clock and board, for someone who joins or reloads mid-turn as well.
3. **Old and new code read each other's stores** (a deploy lands mid-match, and may be rolled back).
4. **Pre-game votes close 1 s after the last vote:** a late joiner, a player who drops before voting, someone changing their vote, bots only,
   a party, a raid. Can one player end the vote early for the others?
5. The boss raids, parties and the tower use the same room: same behavior as before?
6. Do the new tests fail when their part is removed? Try the main guards.
Report to the director by send_message: MERGE, or FIX FIRST with each finding (file:line, how it goes wrong, the smallest fix), worst first.

# The solo check holds a record to a game the runner could have played; a made-up legal game stays open (Dec 3, 2026)

The review of #1192, Must 1: the first solo check let through records with no chess (Classic: one position and one move 30 times; a boss
board put back to the start by a base at every ply; the test helper's knights out and back), paying a day's 216 coins, 1,900 XP, 3 crates
and 2 keys. **Calls** (`checkSoloLog`): each turn counts only where a board holds its position (one turn a position, your pick legal
there); a base never counts as a move; no move after the board's game ended (the third repetition, fifty moves, too little material,
counted as `gameEndWith` counts them, through a Revision's `from`); a power's change of the pieces never brings back a position of the
game since the latest base, and a Revision must be the position it names; Classic sends no boards, so no position may come three times
among its turns (the third repetition ends a game) and it never pays a win. The boss kit plays every boss's battle through it with the crowd's real picks, to the move cap.
**Classic** stays as it is until its rework: its record is any list of positions with a legal move in each and none three times,
and its minutes pay on it. **Still open:** the check stops a record that isn't shaped like a game. Any record that passes can be sent
again, whether a chess program made it up (the test helper does exactly that) or it was recorded from a real game. Closing it needs the
server to play the bosses' moves, or solo paying no coins, crates, keys or tokens past a small cap: Eric's call before PR 12 opens sales.
The delta review's fixes: [2026-12-03-solo-check-delta.md](2026-12-03-solo-check-delta.md).

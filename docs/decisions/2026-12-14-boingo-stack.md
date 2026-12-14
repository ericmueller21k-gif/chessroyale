# Boingo's second ultimate: the Big Top Tower (Dec 14, 2026)

Eric, Dec 14: "Like in the arcade... those tower stacking games... a few blocks and they go left and right... as you get taller and
taller, they get down to 2 blocks and 1 block, so we can actually recreate this on the chessboard. He does his normal Funhouse ult, but
then this will be another one of his ults... you stop it just tapping anywhere on the board." Then: the board freezes and the pieces
clear while you play; the row travels off the board past each edge before it comes back; arcade sounds that get faster; on a Battle
Tower floor, tickets every time ("1,000 is the grand prize, and then 250, 100, 50, 25, 25"). Brief: `notes/briefs/boingo-stack.md`.

## What was built

- **Rules** (core `stack.ts`, chess `bosses/boingo.ts`): a run is a person's taps (ms from each row's start). Each row slides one square a
  step from its own width off the left edge to its own width off the right and back; a tap keeps the tiles over the row below, the rest
  fall, and the next row is that wide at most (3, 3, 3, 2, 2, 2, 1, 1). All off is a miss; so is a row not stopped in `rowMs` (9 s).
  The height decides: all 8 rows, he loses one of his pawns; 6 or 7, nothing; 3 to 5, one of your pawns; 0 to 2, a rook, bishop or
  knight of yours (none he can take: a pawn; none: nothing). The piece comes off through `stackTake` (never a king, never a check given
  or left on the side not to move, never a promotion handed over, never a position Stockfish refuses), with a base on the board. Every
  number is in `BOSS_POWERS.boingoStack` and `TOWER_SHOP.stackTickets`.
- **A timed step** on his sheet (`stack`, inputs `taps`), solo (`solo.ts` `stackTurn`, kept through a reload by `moment()`) and online
  (`server/src/bosses/boingo.ts`: the lobby times it, takes one run a person, checks it, and judges once everyone still in has sent theirs
  or the longest a tower can take has passed).
- **On screen** (`components/BoingoStack.tsx`, `Boingo.tsx`): a layer on the squares fades over the pieces (a dark arcade grid, tiles in a
  fixed cool blue, #38c8ff); a tap anywhere on the board, or Space or Enter, stops the row; then the pieces come back and the verdict's
  own moment plays (`stackResult`: a banner, his line, his pie on the piece taken, which stays on the board until it hits).
- **Sounds**, his own pack (`clown-sounds.ts`): a blip each square (so they speed up with the rows), a lock, a drop, a top jingle and a
  sad slide for a miss.

## Calls made (the brief's, and mine where it left one open)

- The name: **Big Top Tower** (our own, a circus word for a clown; not any arcade cabinet's name).
- Which ultimate: his first in a battle from the seed (50/50), then they alternate (`boingoUltimate`). The warning names the one coming.
  Test switches: `?power=stack`, `?power=funhouse` (each every time); `?stack=N` plays your run for you, N rows then a miss.
- Odd rows come in from the left, even rows from the right, and nothing in a run is drawn from the seed: so the server works out a
  run's height from its taps alone, solo floors included (where it never knows the battle's seed).
- A crowd counts the median height of those who **tapped** (an even count: the lower middle). Someone who sent a run with no tap at all
  didn't play; if nobody tapped but someone was there, it's 0. Nobody there at all (the sims; the test kit's stand-in plays seeded runs):
  nothing happens. Boss alone and 1-on-1: yours.
- The server's check: a run the rules can't have (a tap past its row's time, taps after a miss, too many taps, not a list) or one that
  claims to have run longer than the time since the tower's start (1.5 s of grace for the clocks) counts as a miss on row 1. One run a
  person; one sent after the verdict is ignored. A device that hears of a tower after its 2.6 s intro (a reload, a late join) watches.
- The tower's turn counts as a power turn once it took a piece off (fair play's `powerTurn`).
- Tickets on a tower floor are paid with the floor's end in the floor's own tickets op, **won, lost or drawn** (never on a leave, free or
  counted: the director's call in the fix round, [2026-12-14-boingo-stack-fix-round.md](2026-12-14-boingo-stack-fix-round.md)), on
  top of the floor's own: solo by the heights the server works out from the taps the result sends (the device's word, as a solo
  result is); a party by the room's own count. At most `runsMax` (4) runs a floor are paid, only on a floor Boingo is on. The result
  records them (`last.stack`), so a retry answers the same split of floor, best moves and tower.
- PR #1411 (the Stranger's floor ultimates) was still open when this started and shares settings.ts, boss.ts and the docs; this branch
  started from main and merges main in when it lands (different sections, no rebase).

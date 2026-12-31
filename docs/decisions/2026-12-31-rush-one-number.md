# Rush: a piece costs what it's worth, and turned pieces come back (Dec 31, 2026)

- **One number for each piece** (the director's ask): it costs what it's worth when it crosses, from 1 for a pawn to 9 for a queen.
- **A turned piece turns back by itself** after 4.25 seconds (`RUSH.turnedFor`), walks back at 64% of its speed until then (`turnedSpeed`), and is
  never turned twice. The queen still comes back after 2 seconds. Without this, a jester's touch sent knights off their own side and gave the
  other side the points.
- **A jester turns a knight even with a hop left.** This replaces the line about it in `2026-12-31-rush-tap-to-send.md`.
- **The fork is the answer to a crowd of one kind.** Its zap jumps two squares and clears three pawns.
- **A clock's burst no longer clears pawns.** When it did, clocks were the answer to nearly everything.
- **A stopped piece gives no resistance to a push,** so walls can be broken. It still never disappears by itself.
- **A rook no longer holds a queen, and a fork beats a rook.** A rook costs 5 now, which doesn't buy that much life.
- **The computer counts two pieces worth 2 or more as a crowd** (it was four of any kind), and hard makes no wrong picks.

Still short: the clock as a main piece (38%), and a good player wins 66% on hard. [The report](../../reports/rush-balance.md) has the tables.

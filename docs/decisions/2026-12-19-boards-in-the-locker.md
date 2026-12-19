# Boards in the locker, tradable crate boards and the Christmas Board (Dec 19, 2026)

**Eric:** "make it so chessboards are tradable ... a Christmas, like a red and green, with possibly even tiny lights ... a 5% chance ...
remove it from the settings and put it in your locker ... this Santa one would be an example of a tradable one."

**Built.** Settings' board list is now the locker's Boards tab: the free three, then every board you own. The free three and the board
keeper's boards say "Not tradeable" (`boardNeverTrades`). The Christmas Board is a Mythic crate item in a new "board" slot: red and green
squares in a frame of tiny lights (`CRATE_BOARDS`).

**Claus Crate odds:** Santa's Sleigh 10, Christmas Board 5, a Mythic 20, a Legendary 65.

**Calls made.**
- The board you use stays in the shop's `board` row, which can now name your crate board's copy, so one board is on at a time and no
  look others see carries it.
- One color, "Red & Green"; purity is still rolled. The lights stay still: a twinkle would animate every board on screen.
- The Claus Crate stays locked except the board (`TRADES.lockedCratesExcept`). Its row and page still say "Not tradeable".
- A farm of accounts could pool these boards in one account. The trade holds limit it: each account needs an email, a three-day-old
  sign-in and a week since a new way in, and a traded board waits a week before it trades again.

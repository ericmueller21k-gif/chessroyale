# Three browser checks that failed once and passed on the retry (Jan 1, 2027)

All were races in the check, not in the game. What each checks is the same.

**`matchmaking.spec.ts`, "Bots off: people only…"** ran out of its 3 minutes on #2004's run. Since Dec 31 it waited for the third player's connection
to finish closing. That took 18 s on the retry, and more than the test had left on the first try. What it needs is the goodbye sent, so the seat is
free: it now waits for that alone, and the third player's page stays open until the test ends, so nothing cuts the goodbye short (the Dec 31 fault).

**`crowd.spec.ts`, "the players' list keeps the ✓'s room"** failed on #2001's run. At the second window size it read the board just as the turn
changed, so its pick was for a board already gone and went nowhere; the match then waited for it ("49/50 picked"). It now picks on the board of the
moment until the pick is in.

**`boss-dock.spec.ts`, "a battle with others on a phone…"** failed on #2000's run. It measured the chat's typing row right after the window's new
size, before the dock was laid out again, and then compared it with the row after. It now measures once the row has held still (`settled`, from the helpers).

Played here: the first four times (18.4 to 18.6 s), the second twice on a phone and twice on a computer, the third twice.

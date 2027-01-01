# The queue's "Bots off" check waits for the goodbye, not for the connection's close (Jan 1, 2027)

`matchmaking.spec.ts`, "Bots off: people only…", ran out of its 3 minutes on #2004's run and passed on the retry. Since Dec 31 it waited for the third
player's connection to finish closing before closing that page. The close is the browser's and the server's own business: it took 18 s on the
retry, and more than the test had left on the first try.

What the test needs is the goodbye sent, so the seat is free. It now waits for that alone, and the third player's page stays open until the test ends,
so nothing can cut the goodbye short (the Dec 31 fault). What it checks is the same.

Played four times here: 18.4 to 18.6 s each.

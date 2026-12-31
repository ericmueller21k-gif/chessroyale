# A search's first ask is answered at once (Dec 31, 2026)

**What happened.** On main, `autochess-online.spec.ts` needed its retry: Bob was paired, and Ann stayed on "Finding opponent…".

**Cause.** The server held a search's first ask for up to 2.5 s, and the app learned its ticket only from that answer. A Cancel pressed
meanwhile couldn't be told, so the canceled search stayed in line. Bob was paired with it, the late Cancel then ended that game, and Ann's
new search was alone in line. Ranked 1 v 1 asks the same way. There, a player who had canceled could also be charged a dodge.

**Change.** In 1 v 1 and Auto chess, the first ask waits only for the pairing it starts, then answers with the game or the ticket. The
asks after it are held as before. It is one more request per search.

**Calls made.**
- Fixed in the server, so apps already open get it too. A Cancel naming only its search could arrive before the ask and be lost.
- What is left is one round trip: a Cancel pressed before the first answer is told as soon as the answer comes.

# A host whose scores don't hold together is counted (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (PR #601's review, minor 4): a host whose boards fail `hostBoardOk` had them scored as nobody could (every
pick the same), round after round, and nobody was told. Now each such round is noted against the host (`LobbyRecord.hostFaults`; a
board left out counts too). At `JUDGES.hostFaultRounds` another device hosts while one can, and the notes go on the host's account's
fair-play record with its result (a watch case by "judges", as a judge's strikes; nothing more).

**Calls:** 2 rounds, not 1: an honest app never sends one, but a power whose moves a new app version scores differently could, and one
more flat round is cheap. A host passed over still hosts when it's the only device left (else every round waits out the timeout for the
same flat scores). The match already pays as a solo game when a host scores alone (Nov 10), so this adds no reward rule.

## Neon round 1

- Every app is told when another device hosts (`setHost`, the lobby's message). Before, a host passed over as a round locked stayed
  the host on every app.
- A host that misses a score request scores after the others until it answers one (`hostMissed`), and a request is asked
  `JUDGES.hostAsks` (3) times at most: two silent devices traded it forever. A miss is never a fair-play note; the boss's moves are
  hosted as before.

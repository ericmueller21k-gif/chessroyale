# A host whose scores don't hold together is counted (Dec 17, 2026)

ROADMAP, "Launch readiness" 7 (PR #601's review, minor 4): a host whose boards fail `hostBoardOk` had them scored as nobody could (every
pick the same), round after round, and nobody was told. Now each such round is noted against the host (`LobbyRecord.hostFaults`; a
board left out counts too). At `JUDGES.hostFaultRounds` another device hosts while one can, and the notes go on the host's account's
fair-play record with its result (a watch case by "judges", as a judge's strikes; nothing more).

**Calls:** 2 rounds, not 1: an honest app never sends one, but a power whose moves a new app version scores differently could, and one
more flat round is cheap. A host passed over still hosts when it's the only device left (else every round waits out the timeout for the
same flat scores). The match already pays as a solo game when a host scores alone (Nov 10), so this adds no reward rule.

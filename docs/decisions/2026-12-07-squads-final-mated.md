# The Squads final test checks the clocks before a mate can come (Dec 7, 2026)

- Brief: `e2e/squads.spec.ts` "a test lobby straight at the final" failed once on #1324 (and on main d68874aa, Nov 26): no team clock carried the final's key.
- Cause: the final is one board, so a mate on it ends the match at once (`matchResultOf`, how "boards"), and the lobby goes to its results with the clocks. Tess picks at random, so the fool's mate at ply 4 can come; the test waited for ply 4.
- Fix: the final starts from the normal position (`?fen=`, whatever the Start vote says), the test waits for ply 2, so two more halves must be played before any mate, and checks the final is still live before reading the clocks.
- It also checks that Next round really ended the final: its result is "admin" (decided by material), never a mate of its own.

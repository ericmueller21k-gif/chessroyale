# Independent review: the Control Room's player tools (part 2)

Read `rules-common.md`, then `control-room.md` (what Eric asked and the limits we set) and `../pr-body-control-players.md`. Branch claude/control-players at aaafed41327005d1564b339337a1cf916ec5b37f; it contains claude/control-lock aeb5d46f5,
which has had its own review (fixes coming): review only what part 2 adds (`git diff aeb5d46f5...aaafed413`). Full lane: it gives and takes items and coins. Review our own code; you look for mistakes, not for ways into accounts or servers.
Work with tests on local D1, probes on branch review/control-players (never for merging). Findings about protection go by message only, never on a branch.

Look hardest at:
1. `control-acts.ts`: undo and put back. Can an undo ever take more than was given, take something the player bought or won, run twice, or leave half done when a write fails? Given coins already spent; a given item equipped, etched, in a trade or deleted since.
2. Two at once: two taps, two devices, Eric and Claude's key together, a limit reached by two gifts at the same moment.
3. Given crates and their contents (`ledger.ts`, `locker.ts`, `boss-tokens.ts`): locked against trading unless ticked, on every way out (trade, gift, forge, etching, chest). Every existing player's path unchanged.
4. Limits: Eric 50 gifts, 50,000 coins, 25 items or champions, 100 crates, keys and tokens a day, then his passkey again; Claude's key far lower. Counted over a real day, and can't be reset by an undo.
5. The log: append-only, names nobody it shouldn't, and every act in it. Account deletion and the data download still right. The privacy line true.
6. Speed: the story and the count check read an account's whole ledger; say from how many rows that hurts.
7. The new line players see, "We gave you this, so it can't be traded.": true wherever it shows, American English, fits at the 8 key sizes, its five translations sensible.
Run typecheck and the touched test files; CI does the rest. Report: SHIP, SHIP AFTER FIXES or DON'T SHIP, findings with file:line, a failing test and the smallest fix, to the director and the author (session_01JuCWRvnfejwFLtatpKUX5z).
At 02:40Z (Jan 1) send what you have; at 02:57Z you're paused and resumed later.

# Independent review: the room record's watch (50 v 50)

Read `rules-common.md`, then `../anticheat/crowd.md` and `docs/areas/fairplay.md`. Branch claude/anticheat-crowd at commit 6354bbae0. It stands on the full file (claude/anticheat-full-file) and on simulation files: review only what the watch adds, commit 6354bbae0 itself (`git show 6354bbae0`). Full lane: new stored data.
Review our own code: you look for mistakes and for anything that wrongs an honest player. Probes on branch review/anticheat-crowd (never for merging).

Look hardest at:
1. It opens a watch and nothing else: no review, no pool, no lock, no deep check, no change to rank or pay, on every path through `setCase` and the jobs that read cases. The author found one such path late; look for others (the weekly digest, releases, the contact form, "Needs you").
2. The lobby's saved size: each position's answers stored once. A match in progress when this deploys, a save and restore mid-round, a player who leaves and comes back, a party, a raid.
3. What is stored per match and for how long; account deletion and the data download still right; no names or ids of other players in it. Is the privacy page still true?
4. The numbers read: a small room, a room of house bots, everybody picking the same move, a room where most people are strong. Never a division by zero or a reading from too few people.
5. Speed at a match's end with 100 people (the author says about 5 ms a player).
6. Today's one-match rule unchanged, and the two reasons told apart on the case page.
Run typecheck and the touched test files. Report: SHIP, SHIP AFTER FIXES or DON'T SHIP, findings with file:line, a failing test and the smallest fix, to the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRsxLEWTcmfGWm5e5nJ).
At 02:40Z (Jan 1) send what you have; at 02:57Z you're paused and resumed later.

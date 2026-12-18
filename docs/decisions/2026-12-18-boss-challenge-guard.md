# The town's boss-challenge guard moves to the room flow (Dec 18, 2026)

Eric, Dec 18, asked whether the guard may change: "it sounds like it's something we need to do, right?" With Sawyer's room (#1478) and
Moo's (#1492), every boss in the town has a room with his own intro, so no boss's challenge leaves for the Boss raid screen any more
(only the Hidden Boss and the Battle Tower have no intro). The guard `e2e/town-leave.spec.ts` "a boss's challenge from the town…" now
checks Challenge alone → "Challenge Sawyer?" → Fight → his Woodshed, still with no "Leave Chess Town?" question; `e2e/town.spec.ts`'s
boss card test follows (Stay keeps you, Fight goes into his room). The rule in `docs/rules/eric.md` ("boss challenges… don't ask") stands.

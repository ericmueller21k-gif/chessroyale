# Four guard tests that needed a second try (Dec 30, 2026)

Each rule they check stays word for word. Only how the tests get there changed.

- **The Freeze** (`boss-powers.spec.ts`): in some positions no move makes sure the freeze can come on turn 7 (the boss's checks can leave
  only the king to move). The test now plays the engine's best there, and if no piece can take the freeze it checks that none came and
  looks for it on the next turn, as the rules give it. The battle has room for that: `bossMoves` 7 → 12.
- **The languages guard, Chess Town:** a boss or kid spoke in the town chat while one language's page was slower to be measured. They're
  kept quiet while it measures.
- **The languages guard, Crates:** a page could be measured before the boss tokens' pictures were in. A token without its picture now
  counts as still loading.
- **The coach marks on three boards** (`squads-three-boards.spec.ts`): the test holds the jump's 600 ms timer, but it set which wait to hold
  one step after it began holding. A timer with no wait, which starts the page's own waiting work, could be held in between, and the jump
  then started too late to be let go. The wait is now known from the start.

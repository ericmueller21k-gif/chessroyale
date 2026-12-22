# A screen without its styles, and a minion's fight resumed from home (Dec 22, 2026)

- **A screen whose CSS file alone fails** opened without its look until a reload: Vite reports the failure once, opens the screen anyway
  and never asks for the file again. Now the file counts as part of the screen. It's asked for once more at once; still failing, the player
  gets what a failed code file gives ("This screen didn't load", Try again), by `stale.ts`'s rules. Screens loaded through `lazyGroup`
  only: the town's and the Colosseum's pages have no such notice, so they'd show an empty page instead.
- **A minion's fight resumed from home's card** went home with its result, and the maze then started the fight again. The kept game
  now names its minion, so the result goes back to the maze as it would with no reload.

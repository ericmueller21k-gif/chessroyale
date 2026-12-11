# Screen wake lock in queues and matches (Dec 11, 2026)

Eric, Dec 4: his iPhone dimmed while he waited about 60 s in a Squads queue. The screen now stays awake (the Wake Lock API, `wake-lock.ts`)
in any queue, even stepped out of it, since a found match pulls you in; in a lobby waiting to start; and in any match or game played or watched.
**The result screen keeps it until you leave**: App.tsx knows every mode's game but not every mode's end (1 v 1 and watching end inside
their own screens), and one rule for all is simpler; a result is one tap from home. No API or a refused request: nothing happens.

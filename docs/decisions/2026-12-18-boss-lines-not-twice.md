# A boss never says a moment's line twice running (Dec 18)

Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it gets stale." #1399 gave every moment several
lines, with "a no-repeat follow-up after". This is that follow-up.

**What changed.** A moment's line was its key's hash into its pool, so the same line could come twice in a row. One picker, `notTwice`
in `packages/app/src/characters/said.ts`, keeps the hashed line unless the pool gave it last, then takes the next one. It keeps each
moment's pick. `pickLine` and every boss's own power-line picker use it. Lines said once a game,
the town's, and the tower's filtered reaction lines are left as they were.

**The call.** The pick stays by the moment's key, so devices that saw the same moments say the same lines. A late joiner may differ after a
repeat; nothing judged reads it. The memory survives a rematch and clears with a new visit.

Guard: `packages/app/test/boss-character.test.ts` ("never say a moment's line twice running").

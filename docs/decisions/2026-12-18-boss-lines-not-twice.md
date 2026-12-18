# A boss never says a moment's line twice running (Dec 18)

Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it gets stale." #1399 gave every moment several
lines, with "a no-repeat follow-up after". This is that follow-up.

**What changed.** A battle moment's line was the key's hash into its pool, so two moments in a row could land on the same line (about
one time in three for a three-line pool). Now one picker, `notTwice` in `packages/app/src/characters/said.ts`, takes the same hashed
line unless it's the line that pool gave last, in which case it takes the next one. It keeps each moment's pick, so drawing it again
gives the same line. `pickLine` (every beat but the entrance, which already picks an unsaid line) and every boss's own power-line
picker use it: Boingo, Dash, Dash's stall, Hopper, Moo, Pig, Sawyer, Smudgy and `kitLine`.

**The call.** The pick stays by the moment's key, so every device that saw the same moments says the same lines. A device that joined
late may pick a different line after a repeat; nothing judged or scored reads it, as with the entrance (Dec 5). The memory of the last
line survives a rematch (a new battle's first power doesn't repeat the last one's) and clears with a new visit.

Guard: `packages/app/test/boss-character.test.ts` ("never say a moment's line twice running").

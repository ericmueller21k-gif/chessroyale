# Brief: Chandy on a slow phone misses its frame budget (Dec 30)

`rules-common.md` first. `e2e/perf.spec.ts:482` "Chandy on a slow phone" (line 538) fails on plain main; CI leaves `@perf` out, so nobody saw when it began. Branch `claude/chandy-perf` off main.
1. Run it three times alone on the phone project and write the numbers down. Find when it started: bisect with the built app over merges since it last passed (its notes in docs/decisions and docs/areas say when it was measured), or show that this machine is simply slower than the one that set the limit (compare another boss's `@perf` on the same machine).
2. If the game got slower: find what costs the frames (a trace, not a guess) and fix it with the least code, his looks unchanged to the eye. Then the Dodge-beams limit, and Ninja's and Turtle's `@perf`, which were near their limits.
3. If it's the machine: say so with the numbers, and propose what the test should compare against. Don't raise a limit yourself.
Never loosen a check to pass. PR body to `notes/pr-body-chandy-perf.md`, sha to me by send_message.

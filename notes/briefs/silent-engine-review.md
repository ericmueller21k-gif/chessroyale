# Review: a dead or silent chess engine starts afresh

Read-only, independent, about 40 minutes. Branch `claude/silent-engine` (if it isn't there yet: `claude/sweep-boss` at 94a54f57d). Read `notes/briefs/rules-common.md`, `docs/areas/engine.md`, the change's decision note, then the diff against main.
It lies on the path every score and every boss move takes, so look for:
1. **A healthy engine taken for a dead one:** any search kind whose wait is too short (every "go" the game sends: list them with their limit), a page asleep and back, a page whose timers the browser slows down, several searches queued in one engine
   (does the wait count from when THIS search starts?), the first search while the engine is still loading, a slow phone with all its engines busy.
2. **Different numbers:** a search done again on the fresh engine must give the same score: options set again, cleared hash, same limits; partial lines from the first try mixed with the second's; a caller that heard progress lines from the first try.
3. **A search answered twice or never:** late "bestmove" after the restart, cancel during the restart, close during the restart, two callers on one engine, the pool handing a gone engine out again.
4. **The refusal's path:** solo (next engine, then the Reload page; the kept battle; its clock meanwhile), the online judge, Squads' bot work, the 1 v 1 bot and its check after a game, hints. Anything that treated "never answers" as normal?
5. **Leaks:** old workers really ended (memory on a phone), timers cleared, no restart loop that eats a battery.
6. Node's engine and the sims unchanged.
Prove a finding with a failing test or a clear trace; no fuzzing marathons. Rank: must fix / should fix / small. Send it by message. Don't wait on CI.

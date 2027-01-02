# Brief: a lobby's saved copy never passes 2 MB (Jan 2)

Read `notes/briefs/rules-common.md` first (this branch), then CLAUDE.md, `docs/areas/README.md` and the pages it names for the lobby and ops.

**The problem (an estimate to confirm first).** A lobby (`packages/server/src/lobby-do.ts`, `store()`) keeps its record in Durable Object
storage under a few keys: "lobby", "last", "fair", "etch", "moves". One stored value may be 2 MB at most (Cloudflare, SQLite-backed objects: key and value
together). With 100 real people in a 50 v 50, every pick kept, one of these values was estimated at 1,929 KB at 60 picks each and about
2,570 KB at the full 160 turns (`notes/PAUSED.md`, Crowd, 6 and 7: made-up rounds, never a real lobby). If a put is refused, the match can't be saved.

**Your job**
1. Measure it, no guessing: a unit test or script that plays a full-length 50 v 50 of 100 people through the real lobby core and sizes each
   stored value (`node:v8` serialize is close to what the object stores). Say which value passes the limit, when, and by how much. Also size the Classic and
   Squads lobbies and a boss raid at their longest. What happens today when the put fails (read `persist`)? Write that down.
2. If any value can pass about 1.5 MB, fix it the simplest way that loses nothing: for example the big value written in parts of a fixed
   size (finished rounds never rewritten, which also writes less), or each pick kept in a shorter form. Choose the least code and the fewest writes.
   No pick, score or fair play number may change: the same match must come out the same, byte for byte, in the finished record.
3. A lobby saved by today's version must load after the deploy (a deploy restarts every live lobby), and a closed lobby must delete all its keys.
4. Cost: say how many storage rows a match writes before and after (rows are billed). It must not go up by more than a few percent.

**Not in this job:** any anti-cheat rule, bar or level (Eric wants a say first), Classic's design, D1 tables.

**Proof:** tests for the size at the longest match, for load of an old save, for an eviction in the middle of a match (the object rebuilt from
storage) with the same results, and for the delete. Typecheck and the server, core and chess unit tests. No fuzz marathons.

**Lane:** full (stored data): I add the `full-e2e` label and an independent review. You push to your outcome branch only, no PR. At the end
send ONE message to session_01JuCWRvS8s1R844zXALBNfq: what you measured (before and after), the full sha, tests run with results, the PR body (40 lines or fewer, the
template's headings if the repo has one), anything to weigh. Update the area page and add a decision note (250 words or fewer).
If you measure that nothing can pass 1.5 MB, stop there and send me the numbers: a test that guards the size is then the whole job.

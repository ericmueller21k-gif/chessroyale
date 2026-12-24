# The staging run: the load test and the practice restore

`staging-run.sh` makes a copy of the game, sends it 1,000 simulated players, practices a database restore and deletes the copy. Each run needs Eric's yes to that run. It ran once, on Dec 24 ([report](../../reports/load/staging-1000-dec24.md)); its wait for a steady address is newer and has only been tried with stand-ins.

```sh
set -o pipefail; scripts/load/staging-run.sh 2>&1 | tee staging-run.log
```

It needs `CLOUDFLARE_API_TOKEN` (DEPLOY.md, Load testing). Keep the pipe: without it, `staging.sh up` starts a plain log file over. In a session, run it in the background with a time limit of an hour.

| Step | What it writes at Cloudflare | Time |
| --- | --- | --- |
| Look first | Nothing. It stops if a staging Worker or database is already there | seconds |
| `staging.sh up` | Creates the database `hunchess-staging`, the Worker `chessroyale-staging` and its stats key. Then waits for the address to answer steadily | about 4 minutes, up to 12 |
| `staging.sh run 1000 60 300` | The players' rows, in the staging database | about 6 minutes |
| Wait, note the time, one guest plays | One guest's rows, in the staging database | about 2.5 minutes |
| `restore-db.ts`, a dry run | Nothing | about 5 s |
| `restore-db.ts --go`, then its undo | Replaces the staging database, twice | 17 s, then 12 s |
| `staging.sh down` | Deletes the Worker, its Durable Objects and the database, then checks | about 6 s, up to a minute |

It checks the names before each step that writes after `up`, and `up` stops if the staging address doesn't answer steadily. A failed step or Ctrl-C goes straight to `down`, which is tried twice. It never writes to the live site or its database.

**Expected cost:** about 5 cents in all (Dec 24).

**If it dies partway** (the machine stopped, so `down` never ran):

1. Run `scripts/load/staging.sh down`. It works from a fresh checkout too, by name.
2. It ends with "Staging deleted and checked". If it says "NOT fully deleted", run it again.
3. If that fails, delete the Worker `chessroyale-staging` and the database `hunchess-staging` in the Cloudflare dashboard. Touch nothing else.

**Save for the report:** `staging-run.log`, and `reports/load/staging-1000-*.md` and `.json`. Look for:

- How many got into a match: the number of `playToLobby`, and `neverGotIn`. "done" in the log only means their time was up. Compare with `reports/load/staging-1000-dec24.md`.
- The two "took … s" lines, and the accounts before and after the restore (one fewer) and after the undo (one more).
- The last lines, which show that the Worker and the database are gone.
- The rows read and written, from D1's analytics, for the cost.

Don't commit the log, or `.wrangler/restore/`, which lists account ids. Delete `.wrangler/restore/` afterward.

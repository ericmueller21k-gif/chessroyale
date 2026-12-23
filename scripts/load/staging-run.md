# The staging run: the load test and the practice restore

`staging-run.sh` makes a copy of the game, sends it 1,000 simulated players, practices a database restore and deletes the copy. Run it once, and only with Eric's yes to that run. It has only been rehearsed with stand-in tools.

```sh
set -o pipefail; scripts/load/staging-run.sh 2>&1 | tee staging-run.log
```

It needs `CLOUDFLARE_API_TOKEN` (DEPLOY.md, Load testing). Keep the pipe: without it, `staging.sh up` starts a plain log file over. In a session, run it in the background with a time limit of an hour.

| Step | What it writes at Cloudflare | Time |
| --- | --- | --- |
| Look first | Nothing. It stops if a staging Worker or database is already there | seconds |
| `staging.sh up` | Creates the database `hunchess-staging`, the Worker `chessroyale-staging` and its stats key | not measured, a few minutes |
| `staging.sh run 1000 60 300` | The players' rows, in the staging database | about 6 minutes |
| Wait, note the time, one guest plays | One guest's rows, in the staging database | about 3 minutes |
| `restore-db.ts`, a dry run | Nothing | not measured |
| `restore-db.ts --go`, then its undo | Replaces the staging database, twice | the script prints both times |
| `staging.sh down` | Deletes the Worker, its Durable Objects and the database, then checks | about a minute |

It checks the names before each step that writes after `up`, and that the staging address answers. A failed step or Ctrl-C goes straight to `down`, which is tried twice. It never writes to the live site or its database.

**Expected cost:** about 2 cents (Dec 17's run of the same size), and well under a cent for the restore.

**If it dies partway** (the machine stopped, so `down` never ran):

1. Run `scripts/load/staging.sh down`. It works from a fresh checkout too, by name.
2. It ends with "Staging deleted and checked". If it says "NOT fully deleted", run it again.
3. If that fails, delete the Worker `chessroyale-staging` and the database `hunchess-staging` in the Cloudflare dashboard. Touch nothing else.

**Save for the report:** `staging-run.log`, and `reports/load/staging-1000-*.md` and `.json`. Look for:

- How many of the 1,000 got into a match, and the errors and "busy" answers. Compare with `reports/load/staging-1000-dec.md`.
- The two "took … s" lines, and the accounts before and after the restore (one fewer) and after the undo (one more).
- The last lines, which show that the Worker and the database are gone.
- The rows read and written, from D1's analytics, for the cost.

Don't commit the log, or `.wrangler/restore/`, which lists account ids. Delete `.wrangler/restore/` afterward.

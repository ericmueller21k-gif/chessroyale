# Ops: hosting, deploy, capacity and limits

Lane: `ops`. Step-by-step setup is in `DEPLOY.md`. The daily check, the playbooks and the launch-day list are in `RUNBOOK.md` and `docs/launch-checklist.md`.

## How it works today

- **Hosting:** Cloudflare, on Eric's account (Workers Paid, $5/month, which Containers need): one Worker
  (`chessroyale`) serves the built app and routes `/api/*` and the admin pages (`/admin/fairplay`, `/admin/payments`, `/admin/ops`:
  every `/admin/*` path reaches the Worker first since Dec 2, so bots' scans of `/admin/...` are billed Worker requests, not free asset
  hits; negligible at their rate); Durable Objects for
  each lobby (`Lobby`), the matchmaker (`Matchmaker`), the live hub (`LiveHub`), and Squads' lobbies and parties
  (`SquadsLobby`, `SquadsParty`); the engine server as a Container (`EngineServer`, `standard-2`, `max_instances` 2);
  D1 (`hunchess`) for accounts, results, the inventory, fair play and budgets. The domain is hunchess.com.
- **Deploy:** every push to `main` builds (`npm run build`) and deploys (`npx wrangler deploy`) through Workers Builds.
  The "Workers Builds: chessroyale" check fails instantly on PR branches (Cloudflare's preview build for non-production
  branches): only `check` (typecheck and unit tests, `.github/workflows/check.yml`: since Nov 6 `unit` (two halves
  since Dec 24: packages/app, and the rest; [decision](../decisions/2026-12-24-unit-tests-two-halves.md)) and `chess`, packages/chess's tests,
  run side by side and `check` is green when both are) and the e2e run decide whether a PR
  is green. On a PR `chess` plays 1 in 4 of `boss-kit-side.test.ts`'s pairs (rotated by the PR number; main plays every
  pair: [decision](../decisions/2026-11-27-kit-side-sample.md)) and 1 in 4 of `packages/server/test/boss-kit-parity.test.ts`'s battles
  (the same helper and env; its switched-on cases always play), which runs in `chess` half 2, not `unit` (Nov 30, Eric's OK: `unit` was
  the long pole). The migration checks (Nov 30, [decision](../decisions/2026-11-30-migration-checks.md)): the four layer twins retired,
  their old paths gone; `boss-step-answers.test.ts` folded into the parity battles it replayed. The typecheck covers the e2e specs too (`e2e/tsconfig.json`, Nov 15): a spec's missing name or wrong field fails `check`
  in minutes, not the e2e run half an hour later. Merge with a merge commit, then confirm the deploy live.
- **The installed app's first window** (Nov 20, [decision](../decisions/2026-11-20-app-window-size.md)): on a computer, the installed
  app opens itself once at `APP_WINDOW` (1600 x 900, smaller on a smaller screen, centered; settings.ts), not the narrow window
  Chrome opens it in (`install.ts`, `sizeAppWindow`; unit test `packages/app/test/app-window.test.ts`). After that the player's size sticks.
- **The installed app's status bar on an iPhone** (Nov 20, [decision](../decisions/2026-11-20-ios-standalone-top.md)): no
  `apple-mobile-web-app-status-bar-style` in `index.html` (iOS 26 frosted the band under a `black-translucent` bar, home's top
  bar with it), so iOS draws a solid status bar and the page starts below it. Its color is `<meta name="theme-color">`, the
  front door's ground in each theme (`THEME_COLOR` in `theme.ts`, set before the first paint by `index.html`'s script and on
  every theme change). iOS reads the tag only when the app is added: an icon added before must be removed and added again.
  Checks: `packages/app/test/theme.test.ts`, `e2e/home-layout.spec.ts` (the theme test).
- **A deploy and the tabs already open** (Nov 15, [decision](../decisions/2026-11-15-stale-tab.md)): a deploy takes the old
  version's files off the server, so an open tab lives on what the service worker keeps (`packages/app/sw-template.js`). Each
  version's cache stays while a tab runs it: the new worker asks each tab for its entry script (`install.ts`, `answerWorker`) and
  keeps every version holding one; a tab that doesn't answer (asleep in the background, or older than this) keeps the newest
  `APP_CACHE.keepVersions` (3, settings.ts). The rest go as the new worker takes over and each time a page loads (`brc-loaded`).
  A file under `/assets/` is answered from any kept version (its name is its contents'), any other file from this version only.
  Not covered: a picture changed by the deploy and not shown yet (pictures aren't precached), and a page no worker answers (a first
  visit before it's ready): `stale.ts` reloads it once a minute at most, back where it was (the town's square and facing, and the
  room or challenge your tap was opening), and only for a deploy: it asks `/version.json` first, and a file that failed with the same
  build on the server (a dropped connection) just fails, for its caller to try again (Nov 25,
  [decision](../decisions/2026-11-25-stale-reload-only-for-a-deploy.md); it had thrown the Boss Battle screen back to home). A second
  failure on the same build reloads too (older Chromium, CI's 141, and Safari keep a failed import, so a try again never loads it), and
  Boss Battle is a place, so that reload lands on it ([decision](../decisions/2026-11-25-stale-second-failure-reloads.md)); since Dec 3
  only on a screen with a place: elsewhere the screen waiting for the file says "This screen didn't load" with **Try again** (`lazy.tsx`;
  still failing, the tap reloads the page, `reloadOnTap`; since Dec 22 it tries by itself once the device is back online, and since Dec 24 once after `FRONT_DOOR.loadAgainMs`, 5 s: a server half way through a deploy
  can answer a file's name with the app's page; since Dec 24 a failed preload is asked for once more by a plain fetch, or Safari 17 and later never asks for it again, not even on a refresh; a browser that keeps the failed file then loads the page again, once a minute at most and never at `/`; the splash's "Couldn't load the game" in index.html does so too, for the app's script or its styles), never a reload to home with no word
  ([decision](../decisions/2026-12-03-never-wait-forever.md)). A screen whose CSS file alone fails is the same (Dec 22): the file is asked
  for once more at once, then the notice (`styled` in `stale.ts`; install.spec's "a screen whose styles alone"). Chess Town's and the Colosseum's pages do both too (Dec 22; install.spec's "won't load"). The app's page on a return visit is the network's if it answers within
  `APP_CACHE.pageWaitMs` (3 s), else the kept copy, so a connection that has stopped answering still opens the app. A new worker
  takes over (skipWaiting) only once the old one has no reply still streaming to a page (Chromium; up to 5 minutes), so a theme on
  its way (the town's music download) can hold it a while: unseen, as every page load comes from the network
  ([decision](../decisions/2026-11-29-sw-takeover-waits-for-streams.md)). The API never goes through the worker (Dec 2): as it installs,
  the worker routes `/api/*` straight to the network where the browser can (Chrome's static routes, `routeApiPast`), and elsewhere its
  fetch handler lets it pass. Before, every heartbeat woke the old worker, and one arriving as Chrome stopped it for the takeover started
  it again, after which it held the new version up to those 5 minutes ([decision](../decisions/2026-12-02-sw-api-routes.md)). Tests: `sw-versions.test.ts`, `stale.test.ts`, town.spec's two "a deploy landed" describes
  (the e2e server's `/api/e2e/sw.js`, `e2e-sql.ts`, serves the next deploy's worker).
  A solo battle whose screens aren't in yet comes back too, by Try again's reload or a deploy's, and starts by itself (`setStart`, Dec 23,
  [decision](../decisions/2026-12-23-try-again-keeps-the-battle.md); install.spec's "Try again brings the battle in").
- **A page the network answered is never replaced by the saved app** (Nov 20, [decision](../decisions/2026-11-20-account-load-fail.md)):
  the worker's `navigate` branch passes on whatever the network answers (an error page, the site's gate's redirect to its login, which
  the browser follows) and gives the saved `/` only when the fetch fails (offline). So the app's "Sign in again" is a plain reload.
  Test: `sw-versions.test.ts`, "a page opened".
- **CI e2e** (Oct 15, DECISIONS.md "e2e on GitHub Actions for every PR"; fast PR checks since Oct 18,
  `docs/decisions/2026-10-18-faster-pipeline.md`, a trial): `.github/workflows/e2e.yml`, on GitHub's standard runners
  (free: the repository is public).
  - **On a pull request: the fast check.** The `plan` job (`e2e/ci-select.mjs`, plain Node, no install; about 10 s)
    diffs the PR's merge commit against its first parent (main as it is now) and looks each changed path up in
    `e2e/areas.json`: path globs (`*` within a folder, `**` across folders) to spec files, area by area. The PR runs
    the specs of every area it touches, plus any spec it changes, plus the smoke set; on as few shards as those need
    (about 600 s of test time each, both projects; at most 5), so the whole run takes about 4 minutes for a docs-only
    PR (3 m 44 s measured: the smoke set on 1 shard) and about 5 to 8 on the usual one (5 m 28 s measured for one of
    Sawyer's files: his spec, the king attacks and the speech spec plus the smoke set, on 3 shards). The plan's summary on the run's page lists each
    changed path and what it ran.
  - **The smoke set** (every PR): `e2e/boss-smoke.spec.ts` once the boss kit lands (every boss's tile, battle, passive
    and ult, no page errors), plus the three cheapest specs that between them prove the app boots, a solo battle plays
    and a lobby works: `front-door.spec.ts` (home, Settings, the queue and the computer's layout through the real
    server, about 55 s), `boss-character.spec.ts` (a whole Boss alone battle, Boingo, home to results on a phone and a
    computer, about 40 s) and `lobby-chat.spec.ts` (two players in one lobby through the real server, the bots fill
    it, the match starts; Solo's queue; a private lobby, about 85 s). About 3 minutes of test time, so 1 shard.
  - **Traced modules** (Nov 1, `docs/decisions/2026-11-01-ci-selection.md`; `traced` in `areas.json`):
    `packages/core/src/settings.ts`, `packages/core/src/boss.ts`, `e2e/helpers.ts`, the app's `net.ts`, `solo.ts`,
    `main.tsx`, `board/OwnBoard.tsx`, `account.ts`, and since Nov 2 `game.ts`, `prefs.ts`, `test-switches.ts`,
    `screens/Hud.tsx` and `components/EvalBar.tsx`, and every `packages/core/src` module but `index.ts` (since Nov 10 without a list, new ones included:
    `TRACED_BY_DEFAULT` in `ci-select.mjs`; `docs/decisions/2026-11-10-trace-core-by-default.md`) and
    the server's `accounts.ts`, `api.ts`, `account-data.ts`, `locker.ts`, `boss-tokens.ts`, `ranked.ts` and (Dec 3: every name goes
    through them) `text-filter.ts` and `text-filter-list.ts`, are followed
    through the code instead of running everything (a change that reaches the server's `index.ts` still runs it all). The
    plan reads the module before and after (`traceModule`, plain text, no parser: about a second): the top-level
    declarations the diff changes (a settings object, a helper, a function or class; comments and types don't run),
    anything in the module that uses them (and the module state a changed function names; not a constant holding a plain
    value, a storage key's name say, which nothing can write: Nov 2), then the files that import
    the module, or its package's entry, and name one of them (`usersOf`). Each of those counts as a changed path: its
    area's specs, a spec itself, a unit test nothing. So a settings change runs the specs of the files that read that
    object, and a helper's change the specs that call it. It still runs everything when a user is a shared foundation
    or in no area, when it reaches `App.tsx` (`traced.hubs`: it hands the matches and the account to every screen),
    or when the change can't be placed (the module removed (a new one is followed from all it exports), code outside any declaration, a file that doesn't
    read cleanly). The plan's table says, per traced module, what changed and who uses it. A file reached through a
    trace counts like the table counts its own changes, nothing more: what it passes on to other files isn't followed.
  - **The whole suite on a PR** when it touches a shared foundation (`full` in `areas.json`: package.json, the
    lockfile, the Playwright and Wrangler config, `packages/core/src/index.ts` (its other modules traced), the runner, the protocol and chess's shared rules, the server's entry points (`index.ts`,
    `api.ts`, `lobby.ts`, `lobby-do.ts`) and its stored-data, sign-in, money, ranked and fair-play files, the app's
    entry, board, match flow (`game.ts`; `solo.ts` and `net.ts` traced), the play screen and the components every
    mode shares), or a path no area has. A CI-only change (`e2e.yml`, `e2e/ci-*`) runs the smoke set (Nov 6), (a new file under `packages/`, or a new spec, that no entry places fails `check` in its first minute
    (`node e2e/ci-select.mjs unmapped`, Nov 10): add it to its area, to `none`, or to `full` if every screen shares it). **To force it**, add the `full-e2e` label to the
    PR (that starts a new run, and every push after runs everything until the label is removed): the full lane's PRs
    do. Or Actions → e2e → Run workflow on the PR's branch (a manual run tests everything).
  - **On every push to main: the whole suite**, both projects, on 20 shards since Dec 28 (on 15 the slowest took about 37 minutes;
    `docs/decisions/2026-12-28-twenty-shards.md`): the full run after each merge, which the director checks before the next merge.
    **One main run at a time** (Nov 1; `check` too): a push while main's run is going waits (the run going is never
    cancelled), and a newer push replaces the one waiting. A merge whose own run was skipped is tested by the next run,
    which runs every spec on main with every merge since the last run; its summary starts with "The merges this run
    covers". **When that run is red,** the culprit is one of those merges: the
    failed test's `file:line` and error usually name its area, and the plan table of each merge's own PR run says
    whether it ran that spec; if it isn't clear, re-run the failed spec locally on each merge in turn (`git checkout
    <merge>`, `npx playwright test <spec>`), oldest first.
  - **Layout:** `plan`, then the `shard` jobs side by side, then `result`. Each shard runs whole spec files of the
    plan's list (every spec file on main), spread by the plan (`assign` in `e2e/ci-select.mjs`; `e2e/ci-shard.mjs N
    TOTAL` shows one locally) so the slowest shard ends soonest: by each file's time per project, from main's last green
    run's `e2e-summary-N` records (Nov 6; `e2e/ci-timings.json` for files they lack, and a new spec counts as the median),
    simulating Playwright's order (project by project, files by name, 2 workers). Inside a file the tests run in order. Each runner builds the app once (`E2E_PREBUILT=1` tells Playwright's web server to start
    wrangler without building again) and serves it with the same `wrangler dev` and test variables as locally
    (`playwright.config.ts`; first `e2e/dev-proxy-retry.mjs`, so wrangler's dev proxy sends a request again after a dropped
    connection to the Worker whatever its method, not GET and HEAD only: Nov 14, the town beat's stray 500s). The tests' own requests
    (`page.request`, `request`, `route.fetch()`: Node's) never reuse a connection (`noIdleReuse`): the local server closes one idle for 5 s,
    and Node, unlike a browser, doesn't send again a request that met the close. Each one to `localhost` connects straight to 127.0.0.1: CI's
    container lists `localhost` as ::1 first, and Playwright's agent waited 300 ms on each new connection before trying 127.0.0.1 (Dec 11, [decision](../decisions/2026-12-11-e2e-no-idle-reuse.md)). A page's fake clock (`page.clock`) never goes back
    (`steadyClock`: Playwright's own could undo a `fastForward`; Dec 30, [decision](../decisions/2026-12-30-four-retried-tests.md)). Chromium starts through
    `e2e/browser-nice.sh`, a step below the server (nice +10 and its autogroup +10; no privilege needed): two browsers drawing the town
    held the server off the CPU for seconds (Dec 2, [decision](../decisions/2026-12-02-e2e-server-autogroup.md)). A test tagged `@phone-only` (logic, server and flow; Nov 6) skips the desktop project (one way to run a test once: the tag, or a skip off the desktop, never both: ten online specs carried both and never ran, Nov 6-29);
    layout, the board, home, desktop input (mouse drags, the wheel, arrow keys) and every guard test of `docs/rules/eric.md` run
    on both (Nov 10: long boss intros, room tours and town flows went phone-only). No spec file over about 6 minutes a project:
    split a long one in two (autochess, crowd; Nov 10). 2 workers per runner, as locally
    (half the runner's 4 CPUs). Setup (checkout, npm ci, the build) takes about a minute per shard. A checkout
    that goes silent for a minute is dropped and tried again (`GIT_HTTP_LOW_SPEED_*`, Dec 29).
  - **Reading a run:** `result`'s summary on the run's page (each shard's reporter, `e2e/ci-summary.ts`, writes a
    record; `e2e/ci-summary-merge.mjs` renders them): the plan's line (what this run tested and why), flaky tests,
    then failed ones, each with its shard, `file:line`, project, the line it failed on and the gist of its error;
    each shard's counts and time; and the test time by file and project as a ready-made `ci-timings.json` (the fallback;
    refreshed Nov 6 from run 943). `result` is red if the plan or any shard is. A shard with a failed or flaky test uploads its HTML
    report with the retries' traces (`--trace on-first-retry`; recording every first try was tried Nov 14 and slowed tests into flaking) (`e2e-report-shard-N`, kept 7 days; `npx playwright show-report <folder>`).
    A failed attempt's record is also kept as `e2e-failed-N-aK` (Dec 14): a rerun's summary lists what an earlier attempt failed, under
    "Failed on an earlier attempt, cleared by a rerun" (a list only; the result is the rerun's).
    Each shard's record (`e2e-summary-N`: its failed and flaky tests) is kept 90 days, for a look at which tests
    catch real bugs and which only flake (Eric, Oct 18; the first look about two weeks on).
  - **Try the table locally:** `node e2e/ci-select.mjs files <path>...` prints what a PR changing those paths runs
    (a traced module's change is read from where your branch left `origin/main` to your working tree); its tests are
    `packages/server/test/ci-select.test.ts` (one area's file, docs only, foundations, unknown paths, changed and
    removed specs, every spec reachable, shard counts; traced: a settings key, a helper, a shared module and the hub,
    comments and types only, changes it can't place; core traced by default; new files no entry places).
  - **Retries and traces:** `--retries 1` in CI (PR and main), kept for the trace it records: traces only on that
    retry (`on-first-retry`; recording every test measured about 8% slower). A test that passes only on its retry is
    "flaky": the summary lists it first, and **on main it turns the run red** (the `result` job's "No flaky test on
    main", Nov 10, audit F1): fix it at its cause from its trace, never with a longer wait or a retry. A PR isn't held
    up by one. The summary's title says which red it is (Nov 12, audit Q3): "red: flaky only (N)" (fix the flakes) or
    "red: N failed" (a real failure: find its cause or revert). A red run with no failed test (GitHub dropped shards): "Re-run failed jobs" once. A shard cut at its 60 minutes
    keeps its record too since Dec 24 ("interrupted", with the tests that had failed): read those before the one re-run. The shard's build step is cut at 2 minutes, so a machine
    far too slow is let go before its tests start ([decision](../decisions/2026-12-24-slow-machine.md)).
  - **A page that stops answering names its code** (Nov 24, `docs/decisions/2026-11-24-renderer-watchdog.md`): Playwright's `expect`
    makes its first check with no timeout, so a hung page holds a 5 s expect until the test's 5-minute timeout, with no trace (moo.spec
    Nov 20, boss-bar.spec Nov 24). `watchRenderer` in `e2e/helpers.ts` watches every test's `page`: a ping every 10 s, and one unanswered
    for 30 s pauses the page's script (`Debugger.pause`) and prints its stack, with the code at each place, to the log as
    `[renderer-hang]` and attaches it to the test (the HTML report, kept for a failed or flaky run). "It didn't pause either" means no
    script was running (layout, painting, decoding, or the browser stuck); "timed out with the page still answering" means the wait
    was Playwright's, not the page's. It only reports: no test fails because of it.
  - **A failed test prints what its pages threw** (Dec 23, `docs/decisions/2026-12-23-eval-bar-real-position.md`): `saysPageErrors` in
    `e2e/helpers.ts`, every player's page, in the log and attached as `page-errors`. It only reports.
  - **A test of what comes after a battle ends it with the hook** (Nov 23, `docs/decisions/2026-11-23-e2e-end-hook.md`): `endBattle(page,
    "win" | "loss" | "draw")` in `e2e/helpers.ts` (the admins' 🏆 path, `asAdmin` first), through the battle's real end; only a test of
    playing a battle plays it to its end. A spec that played moves to reach a screen assumed how long the battle lasts ("play" vs "results").
  - **Left out: `@perf`** (`e2e/perf.spec.ts`, frame budgets on a 4x-slowed phone), because they measure the machine.
    Run them locally under the e2e lock, or from Actions → e2e → Run workflow with "perf" ticked (a `perf` job, phone,
    1 worker; its report is kept 7 days: read its numbers as a trend, not a verdict; what four boss tests measured last: `bosses.md`, Dec 24). Nov 23: the long battle's and Grex's
    "nothing grows" count the boss battle's move list apart (`counts()` in `e2e/perf-probe.js`: `list`, `rows`, `cap`), which
    fills its phone panel once, then stays (`docs/decisions/2026-11-23-perf-main-fails.md`). Chess Town's load is checked as a
    multiple of a fixed reference job timed in the same page (`townRefJob`, under 20 of them), not in seconds, since Nov 23: the
    ratio held at 4x and 2x slowing (`docs/decisions/2026-11-23-town-load-bound.md`).
  - **The long play** (`e2e/long-play.spec.ts`, Dec 24; by hand, never in CI): `LONG_PLAY=battle LONG_ROUNDS=19 LONG_OUT=<dir> npx playwright test
    e2e/long-play.spec.ts --project phone` goes there and back on one page and writes what each visit left (heap, pictures, elements, listeners, timers).
  - **Caches:** npm (`setup-node`) and Playwright's Chromium (headless shell only, the browser headless runs use;
    `~/.cache/ms-playwright`, keyed by Playwright's version).
  - **The same country on every runner** (Dec 4, `docs/decisions/2026-12-04-e2e-fixed-country.md`): `playwright.config.ts` sets
    `CLOUDFLARE_CF_FETCH_ENABLED=false`, so the local server's `request.cf` is Miniflare's fixed one (country US, continent NA), not the
    runner's own. A runner in Chile read CL and the Weekly Cup refused sign-up (events.spec on PR #1221).
  - **Concurrency:** a new push to a PR (or a label added to it) cancels that PR's run still going; pushes to `main`
    each get their own run. A full run takes 7 jobs (plan, 5 shards, result), a PR's fast check 3 to 7: the account's
    limit on jobs at once (20 on GitHub Free) queues the rest.
  - **Not a required check yet;** if it becomes one, require `result` (one name, whatever the shard count).
- **The impact map** (Dec 6, [decision](../decisions/2026-12-06-impact-map.md); its second round:
  [2026-12-06-impact-map-2.md](../decisions/2026-12-06-impact-map-2.md)): `scripts/impact.mjs` (plain Node, no install),
  deterministic, about 5 s. Given the files a change will touch, or `--diff [base]` (what changed since the branch left origin/main,
  new files too, but not untracked copies of main's files, nor the map's own files when they aren't committed), or `--since [sha]`
  (what changed since the branch's last push: a fix round's own changes), it prints:
  1. the area pages that name each path, with the line (the pages' backticked paths, full, shortened like `core/streak.ts` or by
     folder; a file named on more than 5 pages, like settings.ts, is "shared", and `--diff` then names the pages of the exports its
     diff changes; a small `FALLBACK` table for the rest). Pages that name only the change's tests, docs or scripts get one line.
  2. code the import graph doesn't show. Readers (`--diff` and `--since` only): files in `packages/*/src` outside the diff that
     import an export the diff changes, or read a field it changes inside an exported type (a name read in more than 12 files, a
     field in more than 4, is counted instead). Siblings by name: the same folder's files whose names start with the changed
     file's words or whose words it starts with, two words at least (`TowerItem.tsx` for `TowerItemChip.tsx`), and the same
     two-word name in another package (core and server `tower-shop.ts`).
  3. the tests: e2e from `e2e/ci-select.mjs` and `e2e/areas.json` (what the PR would run, each path's area specs, a traced core
     module followed as CI follows it), and the unit tests that import a changed module directly or through one local module (an
     import graph over the packages, a package entry's re-exports followed by the names imported). ★ marks what to run locally, at
     most 10: the changed tests, then the direct ones named for a changed module (`tower-item.test.ts` for `TowerItem.tsx`). The
     rest are counted (CI runs them; `--all` lists them).
  4. Eric's rules (`docs/rules/eric.md`) whose guard test is among those tests or whose text names a path, in full; those in the
     area's section, by line.
  5. lessons (`.claude/LESSONS.md`) naming a path or folder, in full; those with the area's words in their title, by line; the
     area pages' "Rules for this area", by line.
  6. remote `claude/*` branches updated in the last 3 days, not merged, whose own changes to the same files aren't in main. The
     branches are fetched first when the last fetch is more than a day old (about 30 s); `--fetch` forces it, `--no-fetch` skips it.
  7. a lane hint by `FULL_LANE`, `BOSS_LANE`, `LIGHT_LANE`.

  `--json` for scripts, `--all` uncut. Its test: `packages/server/test/impact.test.ts`. Its tables (pages' fallback, rule
  sections, area words, lanes) are at the top of each part of the script: a new area page adds its line to `RULE_SECTIONS`
  and `AREA_WORDS`.
- **Batch jobs on GitHub Actions** (Dec 2; Eric: "One machine? Don't we have 40 on GitHub"; `.github/workflows/batch.yml`,
  `scripts/batch.sh`): sims run on GitHub's runners, never on a helper's box. Started by hand only (never on a push or a PR).
  Inputs: `job` (`fairplay-duel`, `squads`, `playtest`, or a script path), `shards` (runners, default 40), `procs` (shards per
  runner: 4 for the duel sim, which is one thread, else 1), `ref`, `args` (the script's arguments) and `env` (`KEY=VALUE;…`).
  Each runner plays its shards (`SHARD=i/N`) and uploads them; `merge` writes the report the job writes today, uploads it as
  the `report` artifact (with every shard's log) and puts its first lines and the timings on the run's page.
  - **The sims' hooks:** the duel sim seeds every career by its pool and place, so a shard plays its careers exactly as one
    box does. Shards write each career's scores (`DUEL_SHARD_OUT`), and `DUEL_MERGE=<dir>` replays every career (about a
    fifth of the time) and reads the scores back, so the merged report is byte for byte one box's (checked at 20 and 400
    players). Squads seeds every lobby by its place already: `SQUADS_SIM_SHARD_OUT` and `SQUADS_SIM_MERGE`. The engine's
    hash carries between searches, so a squads number can move slightly between any two runs. `playtest` doesn't shard and
    runs whole on one runner; a script path gets `SHARD=i/N` and each runner's changed `reports/` files are kept.
  - **Starting one** (REST only; dispatch works once the file is on `main`, for any `ref`):
    ```sh
    gh api -X POST repos/ericmueller21k-gif/chessroyale/actions/workflows/batch.yml/dispatches \
      -f ref=main -f 'inputs[job]=fairplay-duel' -f 'inputs[args]=400 30' -f 'inputs[ref]=<your branch>' \
      -f 'inputs[env]=DUEL_HELD_X=3'
    # the run: the newest on the workflow
    gh api 'repos/ericmueller21k-gif/chessroyale/actions/workflows/batch.yml/runs?event=workflow_dispatch&per_page=1' \
      --jq '.workflow_runs[0] | .id, .status, .html_url'
    # wait: timeout 590 bash -c 'until gh api repos/ericmueller21k-gif/chessroyale/actions/runs/<id> --jq .status | grep -q completed; do sleep 30; done'
    # the report: its artifact's id, then the zip
    gh api repos/ericmueller21k-gif/chessroyale/actions/runs/<id>/artifacts --jq '.artifacts[] | select(.name=="report") | .id'
    gh api repos/ericmueller21k-gif/chessroyale/actions/artifacts/<artifact id>/zip > report.zip && unzip -o report.zip -d report
    ```
  - **Size and limits:** standard runners only (free for the public repository). The account ran 37 jobs at once on Dec 2;
    any more queue, and a running e2e on main shares the same pool. A runner has 4 cores and 16 GB; jobs stop at 5 hours.
- **Schema at runtime:** D1 tables are made by the Worker (`CREATE TABLE IF NOT EXISTS`, then `ALTER TABLE` migrations
  that tolerate re-runs), so a deploy needs no migration step: once per instance, 4 round trips after a schema change
  (134 a statement at a time before Nov 10), 1 on a current database ([accounts.md](accounts.md), "The database").
- **Built for surges** (measured with simulated players on staging):
  - **The matchmaker:** PLAY presses are tickets in memory, seated in batches (one seat reservation per lobby per
    batch), admitted at `CAPACITY.queue` rates; past `CAPACITY.overload` the answer is "Servers are busy, you're in
    line: about N s" with a ticket, never a blank screen or a lost match.
  - **The live line:** the live hub keeps who's online and which lobbies run in memory; Worker instances pass on who
    they've seen in batches (`presence.ts`, at most every `CAPACITY.presence.flushMs`), lobbies report changes at most
    every 2 s, each Worker caches `/api/live` for 3 s, and D1 gets `users.last_seen` once a minute per account.
    Friends ride on it (Oct 15): a batch also says who's in a match (the live line's `?busy=1`), and the hub answers
    with friends' news for anyone in it, which their next `/api/live` passes on as `inbox`; a friends list is one hub
    call (`presenceOf`). No new D1 writes per request. One new request: while a friends list is on screen, for a
    player with a friend who shows when they're online, `/api/friends/online` once a minute (cached session, one D1
    read, one hub call). The Battle Tower clerk's list of open parties (`/api/tower/parties`, polled every 4 s while the
    card shows) is made once per Worker instance every `TOWER_PARTY.listCacheMs` (3 s) from that instance's copy of the town's
    room (no hub call while the town's readers keep it fresh) and at most 24 party Durable Objects, and is only for whoever
    could join one (an account; signed in where signing in is set up). The delta review of #835, finding 1: it had asked the
    hub and 12 parties for every reader, guests included.
  - **Quests at a game's end** (Nov 9, phase 3; review of #575, m5): each player's XP grant adds 3 to 5 D1 queries (the `quest_days`
    read, the quests twice on a new day, the day's deal batch, the paid quests), in turn in the room's `writeResults` loop: about 300
    to 500 more for a 100-player Crowd game. Plus one `quest_games` row write per player per counted game (the replay claim; cleared after a day). Fine for now; if it shows, read `quest_days` and the quests in one query, and skip the claim when no unfinished quest counts the game.
  - **The ban gate** (Nov 13, [fairplay.md](fairplay.md), "A ban means you can't sign in"): every `/api/*` request with a session
    reads its session and case in one D1 query, at most once per session per Worker instance every `FAIRPLAY.banCheckMs` (60 s), so
    the live line's and the town's polls add about one read a minute per signed-in player per instance their polls land on (10k
    players on 2 instances each: about 330 reads a second). Not measured yet: **`ops` load-tests with the gate on before launch**
    (the review of #687, minor 5), and raises `banCheckMs` (a ban counting within 2 minutes costs nothing) if it shows.
  - **Each socket's limits** (Dec 3, the online audit's issue 4; `SOCKET_LIMITS`, `socket-limits.ts`): every room that reads players'
    messages (Lobby, SquadsLobby, SquadsParty, DuelGame) runs each message through `socketAllows` first: at most `maxChars` (128,000)
    and a token bucket of `burst` 60, then `perSecond` 20, the excess dropped unread (`<room>.socketDropped`), and a socket with
    `closeAfter` 100 drops within `windowMs` 10 s closed with 1008 (`<room>.socketClosed`). The Lobby stores nothing for a message that
    changed nothing (as `DuelGame.change`; `activeAt` left out of the comparison), and a hello wakes the engine container only once its
    seat is taken (past the guest and ban checks). A lobby core held across a wait that isn't storage is never stored (`lobby.staleCore`,
    a server error `Lobby.staleCore`): [2026-12-03-stale-core.md](../decisions/2026-12-03-stale-core.md).
  - **A lobby's saved copy** (Jan 2, [2027-01-02-lobby-save-size.md](../decisions/2027-01-02-lobby-save-size.md)): one stored value may be 8 MB at most. `store()` in
    `lobby-do.ts` keeps `lobby`, `last`, `etch` and `moves` whole, and each round's fair-play picks under a key of their own (`fair:<count>`, never rewritten). At the
    longest 50 v 50 the biggest value is under 0.7 MB. A refused store writes nothing and leaves the alarm unset. Guard: `lobby-save-size.test.ts`.
  - **Rate limits:** per address, per account and (PLAY, new lobbies; friends' actions) per account again
    (`CAPACITY.rateLimits`, `limits.ts`), counted in each Worker instance's memory; past a limit, a friendly 429 with when to try again.
    The account is a key only for a cookie shaped like a session token (43 characters, as `randomToken` makes them; the
    shape alone, not checked against D1), and the limits are counted in order, stopping at the first that refuses (Oct
    15, `docs/decisions/2026-10-15-health-view-and-ops-report.md`). A made-up cookie of that shape each time still gets
    a fresh account (and PLAY and friends) window; what bounds it is the per-address limit, counted first, and that
    anything such a request asks for needs a real session (a made-up one gets a 401 after one D1 read).
- **Nothing runs for no one:** a match everyone has left (resigned, or gone longer than `LEAVING.awayMs`) ends at once
  and its lobby closes, Squads too (DECISIONS.md, "Resign: leaving a match in every mode"); before Oct 13 such a match
  played itself out for up to an hour or more, counted on the live line all along.
- **A match's end** (Nov 10, the outside review's finding 9; `MATCH_SAVE`): results wait in the lobby's record (`saveQueue`) until
  written in the background (never holding up the match's alarm), `perWake` (20) players a wake (about 20 D1 calls each), every write
  keyed; a failure retries each minute for up to 24 h (fair play, XP and rewards stop holding a result up `strictMinutes`, 30, after
  its first failure) and shows on the ops page as a server error (`Lobby.saveResults`; `Lobby.resultsLost` if it gave up).
- **Costs and guards:** engine server re-checks capped by `ENGINE_DAILY_SEARCHES` (3000 a day, D1 `engine_usage`; solo at most
  `ENGINE_SERVER.soloDailySearches`, and only for accounts; the judges' checks (audits and lone checks) a third of the day on their own
  row `<day>:audit`, never starved by the rest; Squads' checks of one party's word a tenth on theirs, `<day>:squads`, `squads.checksSpent` past it ([engine.md](engine.md), "many judges"; past the audits' slice an audit fails closed for its pair (one owed from a rest, too): `judges.auditRefused`,
  `lobby.unaudited` on the ops page, one a player; a judges' request the container won't search, which fails closed with no rest:
  `judges.rejected`, none expected now that requests over its 8 moves go in groups). A judges' request counts once and costs at most 1.5
  searches of the container; one `engine-1` answers about four plain searches, or two split requests, in any 12 s for every lobby
  ([engine.md](engine.md), "The container is one queue"). The Hidden Boss's moves never capped (phase 2's, and phase 1's no device
  answered), bounded by the fights, about 1.5 cents a long fight: [engine.md](engine.md));
  fair play's deep re-checks by `FAIRPLAY.deep.dailySearches` (D1 `fairplay_budget`) on their own instance; the
  deep re-check's cron runs every 15 minutes (`triggers.crons`). Suggested budget alert: $20/month. The engine server
  never gets a position Stockfish refuses, which would take it down (`containerScore`; `/api/engine/score` answers
  400: [engine.md](engine.md)).
- **Load-test counters** at `/api/ops/stats` only where `OPS_STATS` is set and the request's `x-ops-key` matches
  (local and staging, never production).
- **Test switches** (gated Oct 15; DECISIONS.md, "The test switches: admins and test servers only"): playtest
  shortcuts in the address that would make easy wins. They work only for an admin (`ADMIN_EMAILS`) or where the Worker
  variable `TEST_SWITCHES` is "1" (local `wrangler dev --var TEST_SWITCHES:1`, the e2e server, staging; never
  production), and in the app on Vite's dev server. For everyone else they're ignored, silently: the lobby, the queue,
  the crate and the solo game are exactly the ones made without them.
  - **An admin's tools have one switch** (Dec 30, `app/src/admin-tools.ts`): every admin tool and extra in the app asks `adminTools()`, never the
    profile's `admin` (`admin-tools.test.ts` keeps it so). "See the game as a player" (Settings → Testing, kept on the device) hides them all and the
    test switches: `account()` then answers an admin's account as a player's (`admin-view.ts`). `ADMIN.toolsShown` is what a device starts with. The
    device tells the server in the cookie `hc_tools` (`ADMIN.viewCookie`), and every extra the server gives an admin asks `playsAsAdmin` (`admin.ts`): bonus pools, etchings, copies,
    what isn't open yet. Who may do something still asks `isAdmin`; `server/test/plays-as-admin.test.ts` lists each such place. A lobby seat and a tower floor keep how they began: a seat goes by the device that took it, and
    their other devices play it the same way (`playsAs` in `lobby-do.ts` and `squads-do.ts`). Two things stay in the player's view: the 1 v 1 test ladder while it's on (that rank must never meet a real
    player; a line under the switch says so, from `testLadder` in an admin's own `/api/me`, read as ranked reads it, however old the sign-in), and Santa unlocked by the testing switch (it writes the same row a win does, so nothing can tell them apart). `e2e/admin-tools.spec.ts`.
  - **The server's:** a new lobby's `rounds`, `clock`, `finalTurns`, `limit` (the 50 v 50 rework's move limit, `crowdMoveLimit`), `bossMoves`, `draw`, `power`, `format`, `speed`, `start`,
    `weakbots`, `keep`, `pace=quick` (a test switch since Oct 15: players always play the mode's own pace), `augments=0`
    (no pre-game votes; a test switch since Oct 15: players always vote), `afk=0` (50 v 50's AFK rule off, CrowdMisses: for tests that
    idle on purpose; also with a test `pool` on `/api/play`), a boss's fixed strength (`boss=1600`) and a boss outside a raid (`lobby-options.ts`); a queue's
    own `pool` (`/api/play`, `/api/squads/play`, `/api/squads/party`, `/api/1v1/play`: `testPool` in `index.ts`); a 1 v 1
    game's own `clock=SECONDS` (each side's clock, no increment: `/api/1v1/play`); a crate's forced
    `fischer` and `shiny` (`/api/locker/open`: since Nov 9 only where `TEST_SWITCHES` is "1", never an admin's on production), and its
    `bonus` (Nov 24: `true` or a crate's id; where `TEST_SWITCHES` is "1" an opening gives a bonus item only when asked, so tests' counts
    stay put; production always rolls its own and ignores it: shop.md, "The bonus crate"). One check,
    `testSwitchesOn` (`admin.ts`). And the Worker variable `CUTSCENE_HOLD_MS` (1 000 to 120 000, only with `TEST_SWITCHES` "1"; the e2e
    server's is 12 000): the Hidden Boss's cutscene's hold online instead of `RECLUSE_CUTSCENE.holdMs`, the scene sped up to fit it.
    And the Worker variable `SALES_TEST` (Dec 3; the e2e server's, and local `wrangler dev --var SALES_TEST:1` to try the coin screen;
    never production or staging): coin packs on sale whatever `PAYMENTS.live` says, so the stand-in checkout (`/api/buy/fake`, a
    `TEST_SWITCHES` route) can sell. `TEST_SWITCHES` alone doesn't open sales ([payments.md](payments.md), "Coin packs on sale").
  - **The app's** (read only through `testParams()` in `packages/app/src/test-switches.ts`; `/api/auth/config` says
    `testSwitches` where the server has them on, `/api/me` says `admin`): all of the above, and `debug` (the match on
    `window`), `nolanding`, `boss=<id>` (skips the boss menu), `win`, `mate`, `lateStart=MS` (Dec 9: a town challenge's battle starts that much later under its transition, for the late card), `spare` (Dec 7: `spare=0` or `1`; solo, the boss never plays a move that ends the game while he has another; on in every e2e page without it, the harness's `bossesSpare` in `e2e/helpers.ts`), `phase`, `cutscene=SECONDS` (1 to 120: the Hidden Boss's
    cutscene sped up into that long, solo), `laststand`, `cheer=ahead|streak|thin|nearly` (Dec 23: your champion gives that cheer from your second move), `side`, `wip` and
    `kit`, `walk=tokens|run` (Dec 26: how you move through the Holiday Dungeon, kept for the tab), a crate page's `fischer`, `shiny` and `bonus` (`bonus=1` or `bonus=<crate id>`) and its "Testing:" boxes, `tease=shoot|back|miss` (Dec 6: a boss crate's opening teases that way, as the page opened; the app's alone, the server never sees it), and 1 v 1's `fewAfter=SECONDS` (the "Few players
    online" choice sooner) and `clock` (the bot game's clock too), and `quests=mock|done|entry` (the daily quests overlay mockup over home with fake data, Nov 9: `quests-mock.ts`), and `cardMs=MS` (home's Boss Battle card turns to the
  next boss this often instead of every 30 s), and `town=A` or `town=B` (home's Chess Town button shows that picture instead of a random one), and `barslot=1` (the boss bar's free room for a boss's own prop drawn with a
  dashed outline, so a screenshot shows it; nothing else changes), and `bannerplus=SECONDS` (0 to 3: the extra time on
  every banner over the board, and everything after a banner that much later, for the games on the device; online the
  server's default) and `talkplus=SECONDS` (0 to 3: added to every speech line's read time), both read from the address
  once as the page opens, so they hold for the page (Oct 24), and `rideScale=K` (0.5 to 1.25: every ride drawn at that size
  under its pawn on the page, over RIDES.scale, to try sizes; read once as the page opens; town-square.md, "Rides"; Nov 1), and `champion=<id>`, `chroma=<id>` and `colors=primary|secondary` (Dec 21: who stands in the God King's place, and his colors, god-king.md, "Champions"), and `champion-open=<id>:<chroma>` (Dec 21: his opening plays, a scene), and `townsolo`
  (the town's music always starts partway in, its first piano solo 37 s in; Nov 16), and `farewell=1` (the Stranger's farewell in every
  floor room, battle-tower.md, and his "now available" notice after it, even for an account that hasn't unlocked him; Nov 29). The `sayBoss(text)` hook (speech.tsx: a boss's voice says
  any line at once, for e2e/boss-bar-same.spec.ts).
  - **The drawing switches** (`drawing-switches.ts`, Dec 30; anyone's until then): `report`, `crowdRides`,
    `snow`, `sky`, `town`, `look`, `dpr`, `anim`, `trail`, `tease`, `cratesbg`. They count on a device whose last
    account could use the test switches (an admin's with the tools shown), and before any account on `localhost` and the preview: an admin's first page on a new device ignores them, and a reload has them.
    `fps` (a frame-rate pill) and `crowd=N` (N more pawns in the square, up to 100, on this device only) stay anyone's until the public opening (Eric, Oct 30: no admin needed, the site is behind Cloudflare Access).
  - **Kept for everyone** (the home screen's own choices): `mode` and a raid's boss picked from the menu; pages
    (`crates`). Gone on Oct 15: `turns` (Crowd is always team turns), `moves` (Classic plays
    its default opening moves) and `soundlab` (its choice is Settings' Reveal sound).
  - **Testers' options** (Settings → Testing, admins): practice mode counts only where the switches do (`practiceOn` in
    `prefs.ts`); online the lobby takes a `hello`'s practice only from an admin's socket or where TEST_SWITCHES is "1"
    (`lobby-do.ts`; `lobby-do-practice.test.ts`). The eval bar is off for everyone since Nov 1 (`evalBarOn()` is false). "Santa unlocked"
    (Dec 21) writes or removes the admin's own Santa unlock (`santa-unlock.ts`; never the Claus Crate).
  - **Admins only already:** "Trigger ultimate (testing)" (online the lobby checks too), "Engine move", the boss brain
    picker (`brain`), the Hidden Boss in Boss alone (from the hidden `/bosses` picker since Oct 16: his tile on the Boss
    raid screen is locked for everyone). Squads' test lobbies and controls: admins or `SQUADS_TEST`. One of every item in
    the inventory, never stored (admins only, not `TEST_SWITCHES`: [shop.md](shop.md)).
  - **No record from a switched game:** for a player the switches can't apply, so everything the server records
    (results, ranking, fair-play signals, Squads' coins and crates, crate items) comes from a game made without them.
    Solo results are posted by the browser and are never ranked and earn nothing.
  - **XP's** (Nov 9; [2026-11-09-xp-storage.md](../decisions/2026-11-09-xp-storage.md)): `xp=<n>` (the app sets your XP to n once your
    account loads: `POST /api/xp/test`, a ledger op) and `xpgame=MINUTES` (a solo game's start, or a lobby's: it counts as a game that
    long with enough moves, test switches or not; only where TEST_SWITCHES is "1": an admin's on production makes a test game, no XP). Any other lobby test switch marks the lobby `tested`: no XP ("No XP: test game.").
  - **Quests'** (Nov 9, phase 3): `quests=<kind>[:<progress>[:<drop>]],…` (e.g. `?quests=warm-up:2,squad-up,regular:9`: your quests replaced by
    these as home loads, `POST /api/quests/test`; only where TEST_SWITCHES is "1"). The drop (Nov 26: `none`, the default, | `boost` |
    `bonus`, e.g. `warm-up:2:boost`) is what finishing that quest rolls: the server draws the quest's id until its completion op's key
    gives it, so a test's drop is never chance (a daily quest's drop is otherwise 4% + 4%: the review of #966's B1). The list is **held**
    (Dec 17, [2026-12-17-test-quests-hold.md](../decisions/2026-12-17-test-quests-hold.md)): nothing is dealt over it whatever the day,
    so a test's game that ends after the XP day turns (08:00 UTC) gets no other quest.
  - **The scenes and the sizes page** (Dec 13; [2026-12-13-sizes-page.md](../decisions/2026-12-13-sizes-page.md)): `scene=<id>`
    opens one screen straight from its address with made-up props (every end page, the 1 v 1's vote result and countdown, home, the shop,
    the inventory, the boss picker, your profile, the Handbook: the list is `packages/app/src/scenes.ts`). A drawn scene is a test switch
    (as `debug`); a path scene only takes you to a page anyone can open by its address. Nothing is played, nothing written on the server, no
    real wallet, account or rank touched (the page's own account load aside). `theme=light|dark` shows a scene's theme, nothing
    remembered. In a frame of the sizes page only (never production's pages otherwise, the local dev server aside): `device=touch` (the
    window answers every pointer and hover query as a touch screen, `packages/app/src/sizes/device.ts`) and `screen=WxH` (the device's
    screen, for the sideways tablet). **The sizes page** is `/sizes`, admins only (Settings → Testing, "Screen sizes"): a scene or any
    address, light or dark, at every key size side by side in live frames.
  - **Change a page** (Dec 31, a try-out; [2026-12-31-change-a-page.md](../decisions/2026-12-31-change-a-page.md)): `/sizes?change`, admins
    only, linked from the sizes page (`packages/app/src/change/`, loaded from the sizes page's chunk, so never by a player). Draw on a live
    screen, pin a note, type new words, move or resize a thing. Nothing is sent: it's kept on the device, and Send shows what a helper would
    get. An element is written down by its class names, test id, words and what it sits in, and found again by score (`find-element.ts`).
  - **A new test switch:** read it through `testParams()` (app) or behind `testSwitchesOn` (server), and list it here.
- **The admin pages** (Dec 3, the accounts audit; [note](../decisions/2026-12-03-admin-hardening.md)): each page has a
  Content-Security-Policy (`admin.ts` `adminPage`: its own style and script by a nonce, nothing loaded, never framed); an admin's session
  counts there only `ADMIN.sessionHours` (12) after its sign-in (`adminSession`; older: "Sign in again", 401 for the APIs). **A new admin page
  or `/api/admin/` route** joins the table in `server/test/accounts-audit.test.ts` ("every admin page and admin API refuses…"), which
  fails until it does (the review of #1193 found `/admin/events` without it). `LAUNCH.launched`
  (settings.ts) turns on `server/test/launch-flags.test.ts`, which fails while wrangler.jsonc still lets a test token in. Keeping Access on
  `/admin/*` after launch: DEPLOY.md.
- **The session cache** (Dec 3, the accounts audit; [note](../decisions/2026-12-03-session-cache-minute.md)): a Worker instance trusts a
  session it read for `CAPACITY.presence.sessionCacheMs` (a minute; 10 until Dec 3), so a heartbeat reads D1 about once a minute per
  player per instance; a sign-out reaches the other instances within it.
- **Logs** (Dec 3, the accounts audit; [note](../decisions/2026-12-03-no-invocation-logs.md)): Workers Logs keep only our own lines
  (console.log and console.error); Cloudflare's line for every request is off (`observability.logs.invocation_logs: false`), as it may hold
  the player's IP address, which the privacy page says we never keep. A new log line never names an address or a full URL.
- **Kill switches** (Oct 15; docs/decisions/2026-10-15-kill-switches.md): Worker runtime variables that rest one part
  of the game, set in the dashboard (how: `DEPLOY.md`, "Kill switches and the maintenance banner"). `PAUSE_<NAME>` =
  "1" rests it, deleting it brings it back: `PAUSE_CLASSIC`, `PAUSE_CROWD`, `PAUSE_RAID`, `PAUSE_SQUADS`, `PAUSE_RANKED1V1`, `PAUSE_AUTOCHESS` (against people only),
  `PAUSE_SOLO` (Solo and Boss alone), `PAUSE_SHOP` (buying and crates; the inventory stays), `PAUSE_FRIENDS`,
  `PAUSE_TOWN_CHAT` (typing in the town square; its line is "Chat is paused."), `PAUSE_REWARDS` (Nov 9: XP, the daily reward,
  level rewards and quests (no progress, no pay; the overlay says so); games play on, the XP box says "Rewards are paused for a moment.", levels reached are paid at the next game after it:
  [2026-11-09-xp-phase2-pause.md](../decisions/2026-11-09-xp-phase2-pause.md)), `PAUSE_LEAVE_PENALTIES` (Nov 9: ranked's leave
  rules, if they misfire: no dodge or leave is charged or marked, and no lockout or delayed queue applies; games play on;
  [ranked.md](ranked.md), "Leaving early"), `PAUSE_MODE_RANKS` (Nov 30: the 50 v 50 and Squads ranks; no rank is read at a seat, moved by a
  result, or shown on the ladder, a profile or a result while it's on; matches and their results go on: [ranked.md](ranked.md), "Mode
  ranks"), `PAUSE_POINTS_BACK` (Dec 2: Rank Protection's points back; a person's ban still lists what its opponents lost, nothing is
  paid while it's on, and the schedule pays it all once it's off: [fairplay.md](fairplay.md)), `PAUSE_PAYMENTS` (Nov 26: buying coins; every Buy greyed with "Buying is paused for a
  moment.", no new checkout or band answer; a session already paid is still credited and refunds work; `PAUSE_SHOP` doesn't stop it:
  [payments.md](payments.md)), `PAUSE_SIGNIN` (Dec 3, the accounts audit: every way to sign in; no code is emailed or checked and Google's
  start and return go back with "Signing in is paused for a moment. You can keep playing as a guest."; everyone signed in stays signed in:
  [accounts.md](accounts.md)),
  `PAUSE_EVENTS` (Dec 3: the Weekly Cup; sign-up and its pop-up stop with "Events are resting for a bit. Back soon.", an event due to
  start is cancelled with that line, and one already running plays on: [events.md](events.md)),
  `PAUSE_TRADES` (Dec 16: friend trades; every change to a trade answers 503 "Trading is resting for a bit. Back soon." and the trade page
  says it, while open trades can still be looked at; nothing moves: [shop.md](shop.md), "Friend trades"),
  `PAUSE_BOSS_<ID>` (one boss by its roster id, e.g. `PAUSE_BOSS_PIG` for Wrangler; DEPLOY.md lists them all).
  `PAUSE_RESIDENTS` (Nov 25; `residents.ts`): the server's own, never in `/api/status`: a resident's session gets 503 "Residents are paused." on
  every `/api/*` route, every room (Lobby, DuelGame, SquadsLobby, SquadsParty) refuses its hello and closes its socket on its next message.
  - **While resting:** the app disables the way in with the part's line ("Squads is resting for a bit. Back soon.";
    `pausedLine`, core's `pauses.ts`), and the server refuses anything new for it with the same line (503,
    `{ message, paused }`: a refusal, not an error, so error capture never counts it). Matches already running finish normally, and lobbies already made still start and take
    joins by code. A Squads party in line waits with the line and goes in once it's back. Admins' Squads test lobbies
    stay open. A boss resting is never met, at random or picked; the Crowd's boss final meets another while his is
    resting (`rosterWithout`, `bossesOff` in a lobby's or solo game's settings).
  - **One module reads them** (`kill-switches.ts`, cached 60 s per Worker instance); the app asks `GET /api/status`
    (`{ paused, banner }`) at start, every minute and when it comes back on screen (`packages/app/src/status.ts`).
  - **How fast:** changing a variable deploys a new version of the Worker, so it applies within seconds of that deploy
    (new instances read it at once). Like any deploy, players in a match reconnect for a moment.
- **The maintenance banner** (`MAINTENANCE_BANNER`, at most 200 characters): a slim band at the top of every screen
  while it's set (`components/MaintenanceBanner.tsx`). The page starts under it and is that much shorter
  (`--banner-h`, `--app-h` in styles.css), so it never covers a control; sheets and menus opened over the page cover
  it. ✕ hides it on that device until the message changes. `useServerStatus` (status.ts) draws an answer that came between its
  first render and its effect (Nov 14: a banner missed that way stayed away a minute; `useAccount` listens from its draw, `useRedrawOn` in `hooks.ts`).
- **Rolling back** (`npm run rollback`, `scripts/rollback.ts`, its choice in `rollback-pick.ts`; needs
  `CLOUDFLARE_API_TOKEN`, never printed):
  - With no arguments, it lists the Worker's latest versions, newest first: live now, was live, code upload or
    settings change.
  - `npm run rollback -- previous` goes back to the version live just before the live code went out: it steps back
    past settings changes (saving a variable makes a new version of the same code) to the live code's upload, then
    takes the deployment before it. So bad code with a `PAUSE_` set on top of it never rolls back to that bad code.
    Or name a version by its id. `--dry-run` says which and why. `--env staging` works on the staging Worker.
  - Flags go after `--` (npm keeps those before it): it stops if npm took one.
  - A real rollback runs only in a terminal that isn't CI, where `wrangler rollback` asks before it deploys and about
    any secret changed since that version; outside one, or with `CI` set, wrangler would answer yes by itself, so the
    script refuses.
  - **A rollback lasts until the next deploy from `main`:** revert or fix the bad change on `main` before anything
    else merges.
  - **A version carries its own variables:** rolling back to a version from before a `PAUSE_` or banner change undoes
    that change too. Check the switches after a rollback. With the residents' host on, pause residents until `main` is fixed.
  - The database's schema only grows (columns are added, never removed), so an older version still runs on it.
- **Residents, the program** (Nov 25; Eric: "have 200 bots made which just sit on the server and play ranked ... so like any time of
  day I can login and see games played"; the design: `notes/residents-design.md` on `claude/director-notes`;
  [2026-11-25-residents-program.md](../decisions/2026-11-25-residents-program.md)). `scripts/residents/` (Node, run with tsx) plays
  resident accounts (`users.resident`, made and signed in through `/api/admin/residents`) as people with browsers, through the same
  routes and sockets as the app. Ranked 1 v 1 only so far (50 v 50 is the design's PR 5).
  - **Fair play's 1 v 1 checks** (Dec 1; [fairplay.md](fairplay.md), "1 v 1"): the program scores the person's moves in every game a
    resident played against a person, and every ply two people's devices didn't agree on (Dec 1, simplified: a device that never posted,
    a difference, two builds) and a few drawn at random in settled games (`spotPlies`, 4 a game, Jan 1), with `judge.ts` (`GET /api/admin/residents/judge` lists them oldest first, `POST` the numbers with its
    build), on its own Stockfish process (the WebAssembly build the app runs). About 0.4 s a ply on one core: 10 to 20 s of CPU a game,
    at most $0.0004 at Containers' $0.00002 a vCPU-second. A game it hasn't scored waits `FAIRPLAY.duel.programWaitHours`, then settles
    with those plies left out; the daily digest's 1 v 1 line warns when games wait too long. Its heartbeat has `judged` (games, plies, ms
    a ply). One judge loop per core but one (the delta review's N-a), each with its own engine and its own share of the games.
  - **The human-move check's prices** (Dec 1, v2): the program prices every ranked game's people's moves with Maia (`human.ts`:
    `GET`/`POST /api/admin/residents/human`), one loop on its own Maia process (about 400 MB). About 80 ms a position: 2 s a side, 4 s of
    CPU a game between two people, $0.00008 a game. Where the judge's top 8 moves are all sound (about 3 positions in 10), it first scores
    Maia's likely moves the judge didn't, on its own judge engine at the game's budget (Dec 1, simplified): about 0.3 s a ply, 2 s a side.
    Quick moves priced at a lower level too (Jan 1, logged only): about 1 s more a side, at most about 4,100 s a day at 1,000 daily players.
    The digest's 1 v 1 line counts the games waiting for prices and warns past `alertHours`. Its heartbeat has `priced`.
  - **The deep check** (Dec 1, simplified; it was the engine server's): with nothing to price, the same loop reads one side with the full
    network (Stockfish 19's WebAssembly build, its own process, 2M nodes, one search a position over 8 moves: `deep-check.ts`; `GET`/`POST
    /api/admin/residents/deep`). About 7.6 s a search and 2.5 minutes a side on one vCPU, about $0.003 a side; one vCPU reads about 570
    sides a day. At 500 daily players the report estimates a few hundred sides a day (`reports/fairplay-duel.md`, "The deep check's
    queue"): about one vCPU beside the residents and the judging, so the host needs `standard-3` (2 vCPU) by then. The digest's 1 v 1
    line gives its queue by tier.
    Pricing and judging the 1 v 1 games alone fill one vCPU at about 3,000 daily players, and the wait then grows to hours, so the host
    needs its second before that (a timing model, Dec 31: `packages/sim/scripts/anticheat-speed.ts`).
  - **The judges' replays** (Dec 4, verify after; `replay.ts`; [the decision](../decisions/2026-12-04-judge-verify-after.md)): once the
    day's checks on the engine server are spent, the judges' audits and lone answers wait in D1 for this loop (`GET`/`POST
    /api/admin/residents/replay`). On its first job it fetches the engine container's own Stockfish 17.1 file (engine/Dockerfile's
    release, 80 MB, checked by SHA-256) into `~/.cache/hunchess/` and runs `engine/server.mjs` on it locally at `nice` 10: the engine
    server's numbers exactly (`reports/judge-replay-parity.md`). One found too far off is listed again (`own`) and run on the app's own
    build, about 1 s (counters `judges.ownAlike`, `ownDiffered`, `ownStale`). About 3.2 s a check. Estimates: about 8,800 a day at 1,000 daily
    players (0.36 vCPU on average), 4,700 to 13,000 at 10,000, and about 1,300 and 9,000 more for the devices' re-checks (Dec 21); at 1,000 the evening backlog drains
    overnight, inside the 24-hour keep. **At 10,000 it may not fit:** up to 11.6 hours of audits, 8 of re-checks and the residents' own 6 pass 24 a
    day on one vCPU, so settle this host's size before then. Its
    heartbeat has `replayed`; `GET /api/admin/residents` has `replays` (waiting, the oldest's age). Counters: `judges.replayQueued`,
    `replayLost` (a write that failed), `replayAlike`, `replayFailed`, `replayEmpty`, `replayExpired`.
    **`PAUSE_RESIDENTS` pauses the replays too** (their POSTs get 503), so while it's on the checks wait and expire after a day,
    striking no one. Alerts (Dec 5, [the decision](../decisions/2026-12-05-judge-replay-alerts.md)): a PAGE when the oldest check has
    waited `JUDGE_REPLAY.alertHours` (12), and one when checks expire unreplayed (at most hourly); the morning digest's line "Judges'
    replays: N waiting, the oldest X h, M dropped unreplayed in 24 h". Drops are noted in D1 `meta` "judge_replays_dropped" (two days).
    Move the host to `standard-3` at the first expired check, or the oldest past about 6 hours at the digest two days running.
    **A deploy that changes the judge's engine build goes out just after midnight UTC**, when the day's checks reset, so tabs opened before
    it have loaded again before the checks run out: with them spent, a job nobody's build can be checked on fails closed (kept on purpose).
  - **Run it:** `npx tsx scripts/residents/run.ts [--base https://hunchess.com] [--accounts 200] [--target-online 30] [--hours 0]
    [--modes 1v1] [--flat]`. The live site takes the residents' Access service token from `CF_ACCESS_CLIENT_ID` and
    `CF_ACCESS_CLIENT_SECRET` (headers on every request and socket, never printed); its client ID must be the one
    `RESIDENTS_CLIENT_ID` names. A local server (`npx wrangler dev --var E2E_SQL:<a key of 32+ characters>`) takes that key as
    `E2E_SQL_KEY`. Any other host is refused, so the token never goes elsewhere. `--flat` drops the schedule and keeps the first
    `--target-online` residents on all the time (a local test).
  - **What it does:** signs every account in at the start, four at a time (each its own cookie jar: the session and fair play's
    device cookie, as separate browsers; the look, pawn color and a free icon, is given when an account is made, and its seeded
    items are put on then, once). A schedule keeps about `--target-online` on, in waves; each online resident sits on home (the
    live line every 5 s, so it's on the online count), queues for 1 v 1 (`/api/1v1/play` with its ticket; a gate lets residents in a
    few at a time so one is often in line; the server lets one take a person's game only once that person has waited a minute or a little more, matchmaking.md), votes, plays moves drawn from
    Maia at its own rating after a clock-aware think at its own pace, a little different each game (`RESIDENTS.duel.pace`; `noIncrement` on Rapid 10+0), now and then offers or takes a draw, resigns lost games, says quick-chat
    presets, and goes back home. Its behavior (normal, slow, leaver, AFK, chatty, rage-quit; 2% of games drop the socket and come
    back) goes through ranked's leaving rules for real. One Maia process for all of them; no Stockfish (1 v 1 has no judging).
  - **The switch:** `PAUSE_RESIDENTS` (the server's; PR 1). While it's on the program won't start; when it comes on (any answer
    "Residents are paused.", or a game's socket refused and the route saying so) every resident stops and the program exits.
    SIGTERM or Ctrl-C stops them cleanly too (out of the queue, games in progress resigned, a last heartbeat).
  - **What it reports:** a heartbeat each minute to `POST /api/admin/residents/beat` (online by state, games and their results,
    games against people, moves, errors by kind, Maia's state, the queue gate), and on stdout one line per event (sessions, games
    and how they ended, rank changes, lockouts) and a summary every 5 minutes. Never a cookie or a token.
  - **Settings:** `RESIDENTS` in `settings.ts` (accounts, target and waves, time zones and daily shape, sessions, behaviors' shares,
    think times, resigning, draws, chat). Who they are is the **roster** (Dec 29; `POST /api/admin/residents/roster`,
    `residentRoster`): names from the database's list if it has one (D1 `meta` `residents:names`, a JSON array, at random), else made at random
    from ordinary words (`resident-names.ts`), and a random seed each (its rating, region, pace and country), made
    once and kept in `meta` `residents:roster` with its number, `RESIDENTS.roster` (raised, the next start makes another roster and retires the
    accounts of the one before; lowered, the kept one stays. Before raising it, the
    database's list should hold at least `RESIDENTS.accounts` usable names that aren't on the current roster, and be there before the raise
    deploys; the log then says how many came from it: "roster 2: 190 names from the list, 10 made"); the program asks for it as it starts, and a resident not on it is retired then
    (`retireResidents`: its account closed, 25 at a time, against the roster as it's kept then; its games kept; erased after every person's due account). On the host fair play's checks begin before the sign-ins and go
    on if the roster doesn't come (asked for again every `versionCheckMinutes`). Tests: `residents.test.ts`, `residents-program.test.ts` (names, profiles, the
    schedule's waves and caps, think times, behaviors).
- **Residents, the host** (Nov 25; `residents-host.ts`, its plain logic `residents-host-plan.ts`, `scripts/residents/container/`, DEPLOY.md "Residents"): a Container that clones
  `main` and runs the program `--follow-deploys` (a deploy: games finish, exit 75, start again). Once `RESIDENTS_HOST_IMAGE` is "1",
  the cron keeps it up while `RESIDENTS_HOST_ON` is "1", else stops it; a new secret restarts it; Access refusing it ends the container
  (exit 78). One program at a time (`--force`). About $52 a month. **`RESIDENTS_PLAY` "0"** (Dec 26; it stays "1" at the opening, Eric, Dec 29;
  [note](../decisions/2026-12-26-host-checks-only.md)): the program reads it at its start (`play`, `GET /api/admin/residents`), signs nobody in,
  loads no player engine and runs only fair play's checks; the server refuses residents as in a pause (`residentsRefused`) and makes none.
  `/admin/ops` and the health view (`residents`) say which it is. Residents past Maia's top (2,500) play a share of Stockfish's moves
  (`RESIDENTS.strength`: 50,000 nodes, about 0.1 s a search on one core; about 1% of a core with ~4 of them online), in one more Stockfish
  process beside Maia: the same host (Dec 2). Tests: `residents-host`, `residents-start`, `residents-program`.
- **Errors and player reports** (below): every device reports its errors, the server its own, players report bugs
  and send feedback and ideas, and admins read them all on `/admin/ops`.
- **Health** (below): one snapshot of the game for an admin (`/admin/ops`) or a script (`npm run ops:report`).

- **Licenses** (`LICENSES.md`, audited Oct 12, 2026): every third-party piece that reaches a player's device, from the
  build's module list and `public/`, its license and its credit. Nothing GPL, AGPL, LGPL, non-commercial or
  share-alike compiled into the game's own code (the engines are separate programs with their own notices). A PR that
  adds or removes a third-party piece updates it, and the notices in `public/licenses/` and the credits in Settings and
  the FAQ.
- **The engines' source, served by the site** (Oct 14, DECISIONS.md "The Maia box's source on the site"): the Maia
  box's (AGPL-3.0) at `/engine/maia/maia-box-source.tar.gz`, written by its build; Stockfish's (GPL-3.0) at
  `/engine/stockfish-source.tar.gz`, from `packages/app/stockfish-source/`. Static files, so they stay public when the repository
  goes private; not precached by the service worker. Updating the `stockfish` package needs its source
  archive first (the build stops without one).

## Security headers

Built Dec 17 (`docs/decisions/2026-12-17-security-headers.md`). One module, `packages/server/src/security-headers.ts`, holds every
header; its tunables are `SECURITY_HEADERS` in settings.ts (HSTS's age, the socket hosts).
- **Two ways out.** The app's pages and files never reach the Worker (`run_worker_first` is only /api/* and /admin/*), so the build
  writes `dist/_headers` (`packages/app/vite.config.ts`, `securityHeaders`) from `headersFile`, one `/*` rule Cloudflare applies to
  every static file, the workers' and the service worker's scripts included (a worker's policy is its own script's). Everything the
  Worker answers goes through `secured` (index.ts `fetch`, every answer but a socket's 101): base headers set, and the API's policy and
  `X-Frame-Options: DENY` only where the answer has none, so the admin pages keep their own nonce policy (`admin.ts`, `adminCsp`). The
  e2e's next-deploy worker (`/api/e2e/sw.js`) copies the real one's policy.
- **The app's page through the Worker** (Dec 17, the outside review of #1451). A path under /admin/ that isn't an admin page reaches the
  Worker first, and its answer is the app's page, handed on from ASSETS (`index.ts`). `appFile` puts the app's headers on it itself: the
  policy with the hashes of that page's own inline scripts (`scriptHashes`, the one function the build also uses for `_headers`) and
  `SAMEORIGIN`. It never counts on Cloudflare applying `_headers` to a file the Worker fetched, so the page can't leave under the API's
  `default-src 'none'`, which would blank it. The page is asked for without If-None-Match and If-Modified-Since, so the answer is never
  a bodiless 304 (nothing to hash, and a browser replaces a kept page's headers with a 304's). Anywhere else the Worker hands on one of
  the app's files, it goes through `appFile` too.
- **Every response:** `Strict-Transport-Security: max-age=31536000; includeSubDomains` (no `preload`: Eric's to choose),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` turning off camera,
  microphone, geolocation, payment (the app's page allows it for itself and Stripe's form: `appHeaders`), USB, serial, HID, MIDI and screen capture.
- **The app's policy** (`appCsp`): scripts from the site, the page's inline scripts by their sha256 (hashed from the built pages, so a
  change to `index.html`'s scripts needs nothing here), `'wasm-unsafe-eval'` for Stockfish and Maia, never `'unsafe-eval'`; styles from
  the site and inline (the app adds style elements: prefs.ts's board colors, the flags font); images, fonts and media from the site,
  `data:` and `blob:`; connections to the site, with `wss://hunchess.com` and `wss://www.hunchess.com` named for Safari; Turnstile's
  script, frame and connection (`https://challenges.cloudflare.com`); Stripe's hosts for the checkout's form (`STRIPE`, Dec 30: its security guide's list); frames of the site itself (the admins' `/sizes`), and only the
  site frames the app (`frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`). The API's (`API_CSP`): `default-src 'none'`, never framed.
- **A new source** (a script from another site, a socket to another host): add it to `appCsp`, with its reason, and its unit check.
- **When the policy refuses something:** a player's device reports it as an error of kind `csp` (`packages/app/src/problems.ts`:
  which rule refused what; an address's origin and path, never its query), in /admin/ops with the rest; every e2e test fails on a
  refusal the browser logs (`e2e/helpers.ts`, `cspHolds`).
- **Known gaps:** Safari 15 can't run WebAssembly without `'unsafe-eval'`, so the device engines need Safari 16 (iOS 16) under this
  policy. Cloudflare scripts the zone may inject (Bot Fight Mode's JavaScript detections, Web Analytics' automatic beacon) are inline or
  from another site and would be refused, reported as `csp`; neither is on as far as the repository shows.
- Tests: `packages/server/test/security-headers.test.ts` (the Worker's own `fetch` too, with an asset server that sends no security
  header); `e2e/front-door.spec.ts` (a path under /admin/ that isn't an admin page is the app).

## Errors and player reports

Built Oct 15; why it's built this way: `docs/decisions/2026-10-15-error-capture-and-feedback-sheet.md`.

- **On a device** (`packages/app/src/problems.ts`): the page's `error` and `unhandledrejection`, the Stockfish, Maia and
  sound workers' error events (each handled in its worker with `preventDefault`, as #216 made the engines'), and render
  errors through the one error boundary at the app's root (`components/Problems.tsx`: "Something went wrong" and
  Reload instead of a blank page; the error is still thrown on once as a page error, so the console and the e2e
  error checks see it). Each kind of error is sent once per page load, at most `OPS.client.maxErrorsPerPage`, a few
  seconds at a time (`OPS.client.batchMs`), by sendBeacon when the page is hidden. Browser extensions' errors and
  "Script error." are skipped. The town's WebGL fallback goes the same way as a kind of its own (below, "Health").
- **What each error carries:** the message and a trimmed stack (12 lines, 1000 characters); the build's version (the commit's first 12
  characters, put in by `vite.config.ts` from `WORKERS_CI_COMMIT_SHA` or git; `dist/version.json` says the same for
  the deploy); the screen (a boss battle's moment too: loading, intro, lights out, fall, the turn's power events), mode,
  boss and lobby code; the user agent, viewport and memory class (`navigator.deviceMemory`, where there is one); the
  last 20 breadcrumbs (screens and moments, moves sent: never chat, emails or anything typed); the account id if signed
  in (kept only if it's the request's own session's).
- **The feedback sheet** (Eric, Oct 15): "We'd love your feedback", with three kinds: 🐞 Report a bug (an optional
  note, sent with the same diagnostics and the page's last 3 errors; the answer is "Report AB12CD — share this id": 6
  characters, no look-alikes), 💬 Feedback and 💡 Suggest an idea (a note, required, sent alone: no diagnostics, no
  account; the answer is a thank-you). One sheet over any screen (rendered beside the app at its root, so a match redrawing
  never takes the form away; a banned account sees only the ban screen: [fairplay.md](fairplay.md)). Opened on Report a bug from the match menu (the gear, its list and a confirm first, on a phone and a computer;
  Oct 25), and on Feedback from Settings
  (HELP).
- **The endpoint:** `POST /api/problems` (`packages/server/src/problems.ts`), `{kind: "errors"}`, or a report:
  `{kind: "bug" | "feedback" | "idea"}`. In order: 415 unless the body is JSON (`content-type: application/json`: a
  form can't send it) and 403 when the browser says another site's page sent it (`sec-fetch-site` other than
  `same-origin`), both before the body is read; 413 past `OPS.endpoint.maxBytes` (read in pieces, never held whole);
  429 past its own limits per address and per account (`problemLimited` in `limits.ts`, on top of the API's; reports
  of all three kinds share theirs; the account counted only for a cookie shaped like a session token and only once the
  address is let through), checked on the body's `kind` before any other field is read; then every field checked and
  cut to size and emails scrubbed from any text (400 if it isn't one); 503 past `OPS.store.maxReportsPerMinute`
  reports a minute per instance or the database's cap. The app sends JSON both ways (fetch, and sendBeacon with a JSON
  blob, falling back to a keepalive fetch where a browser refuses one).
- **The server's own errors:** the Worker's fetch (a plain 500 answer), the cron and the Durable Objects' entry points
  (Lobby, Matchmaker, LiveHub, SquadsLobby, SquadsParty: their fetch, WebSocket handlers, alarm and every method the
  Worker calls; `guardEntries` in `index.ts`, thrown on as before) and the matchmaker's batches: one structured log
  line (`{ops: "error", kind, route, code, version, message, fingerprint}`, the first of each kind per write window)
  and the same store. The deploy's version is read from the app's `version.json` through the assets binding. The
  cron's jobs fail apart: old rows failing to go is logged and counted, and fair play's deep check still runs.
- **Bounded writes:** errors are counted in memory per Worker instance (and Durable Object instance) by fingerprint
  (source, kind, the message with numbers, ids and build hashes taken out, the top file without its hash) and written
  at most every `OPS.store.flushMs` (the first at once), at most `OPS.store.maxRowsPerFlush` rows a time (the most
  frequent; one row per kind of error per hour, upserted); the rest wait for the next write (one is set for a window
  later); past `maxGroups` kinds in memory, new kinds are dropped and logged as a number. So writes grow with
  instances, never with errors. Player reports are one row each, written at once (for the id).
- **Fair counts:** a kind of error counts once per request, and once per address per write window (a set of
  address and fingerprint pairs in memory, cleared at each write, never stored): one device sending the same error
  over and over can't push other errors out of the rows a write takes.
- **The database's own caps** (whatever the instances, so a flood from many addresses can't grow D1 without bound),
  each in the insert itself (an indexed count in its `WHERE`, so instances writing at once can't pass it): at most
  `OPS.store.maxNewErrorsPerHour` (100) new kinds of error an hour (kinds already stored keep counting) and
  `maxReportsPerDay` (2000) reports in any 24 hours. At a cap, one `{ops: "cap"}` log line, and a report gets "Too
  many reports right now. Try again in a minute."
- **Small rows:** an error's row keeps its message and its latest occurrence's stack, place, last
  `OPS.store.sampleCrumbs` (10) breadcrumbs, device, version and account; a bug's its note, place, 20 breadcrumbs (60
  characters each), last 3 errors, device, version and account. At most about 6 KB and 7 KB, with every field full of
  3-byte characters (under 3 KB and 3.5 KB in plain text). With every cap hit every hour for 30 days, about 440 MB of
  each, under 0.9 GB in all (under 0.4 GB in plain text); in real use, a few megabytes.
- **The email scrubber is linear** (it tries a match only where a run of address characters starts) and works on each
  field with control characters dropped first (so none can split an address past it) and cut to its size (with room
  for an address across the cut): a 20 KB field costs a few milliseconds, not a second.
- **Stored** (D1, made at runtime with the rest of the schema): `ops_errors` (fingerprint, hour, source, kind, message,
  version, count, first and last seen, the latest occurrence's diagnostics) and `ops_reports` (id, when, kind, a bug's
  account id or none, a bug's version, the note, a bug's diagnostics). Deleting an account deletes its bug reports and
  takes its id out of error samples (the counts stay); the download has both (`account-data.ts`, "problemReports").
- **The ops page:** `/admin/ops` (admins only, as `/admin/fairplay`: `isAdmin`; anyone else gets "Not found"): the
  most frequent errors of the last 7 days (the last 24 hours' first, then the newest), with their versions, first and
  last seen, and the latest diagnostics a tap away; a search by message (`?q=`); player reports by id (`?report=ID`)
  and the latest 50, all or of one kind (`?kind=bug|feedback|idea`: the ideas as a list), a bug's with its full
  diagnostics. Its "Front door" section (`funnel.ts`, Dec 3) counts guest starts from the landing page, sign-ups and, since Dec 14,
  "Sign-ups after a guest trial" (a new account made on a browser with the guest mark: [accounts.md](accounts.md), "The guest mark";
  [note](../decisions/2026-12-14-guest-signup-count.md)), today and the last 7 days.
- **The Hidden Boss's fights** (Dec 14, Eric's measuring stick; [bosses.md](bosses.md), "His measuring stick";
  [decision](../decisions/2026-12-14-recluse-stats.md)): a section of `/admin/ops` (`ops-admin.ts` `recluseSection`, from
  `recluse-stats.ts` `fightsView`): his online fights of the last `RECLUSE_STATS.days` (30; `?fights=N`, up to `maxDays`), test fights
  left out (counted), one table per strength setting in force, a line per rating band of the team's average at the start (fights,
  average rating, child beaten, man beaten, phase 2 won, boards won, hearts lost, team won, no result; each rate with its count), then
  the latest 10 fights, tests marked. Added up in SQL over `recluse_fights`' index on `at`: three reads; the sums scan every fight in the window, so rows read grow with it (about twice the fights, plus 10).

- **The contact form and "Needs you"** (Dec 31; [note](../decisions/2026-12-31-contact-form.md)): `/contact` posts to `/api/contact` (`contact.ts`, settings `CONTACT_FORM`, table `contact_messages`); `/admin/needs` (`needs.ts`, `needs-admin.ts`, `NEEDS`) lists what waits for a person, a parent's message first and then the oldest due, and a message opens there with a draft answer.
  Another part adds its items with one function in `NEED_SOURCES`. The morning digest counts the list. Tests: `server/test/contact.test.ts`, `e2e/contact.spec.ts`.

### Data and retention

- **Kept:** only what's listed above: an error's message, trimmed stack, version, screen, mode, boss, lobby code, user
  agent, viewport, memory class and breadcrumbs (screens, moments, moves sent), a report's kind and note, and the
  account id of a signed-in player (errors and bugs). Feedback and ideas keep only their note. Counts per kind of error
  per hour.
- **Never kept:** IP addresses (the rate limits use them as keys in an instance's memory only), email addresses
  (scrubbed from any text, notes and messages included), chat text, or anything a player types other than a report's
  note.
- **For 30 days** (`OPS.store.keepDays`): the 15-minute cron deletes older errors (by hour) and player reports
  (`pruneProblems`).
- **The 15-minute cron's D1 queries** (Dec 22): D1 answers 1,000 an invocation, a batch as one. Every job counts on one counter
  (`query-count.ts`); the short jobs go first, then idle guests, the boss results guard, the deep re-check and 1 v 1's settling share what's
  left of `OPS.schedule.queries` (800) and go on at the next run. The log's `"ops":"schedule"` line gives each run's count by job. The worst
  case: `test/scheduled-run.test.ts`. A new job is a `step` there; one with a backlog takes `queries` and a `share`.
- **The 15-minute cron's jobs**, each failing apart (`scheduled()` in `index.ts`): old errors and reports
  (`pruneProblems`), sign-in code records an hour old (`purgeEmailCodes`), chat moderators' decisions past keeping
  (`pruneChatMod`, [chat.md](chat.md)), refunds whose money failed sent again within 23 hours (`retryRefunds`, Dec 3), a deleted account's
  sales records past 7 years erased (`eraseOldSales`, Dec 3), once a day at `OPS.ledgerCheck.hourUtc` the day's coins in one log line
  (`coinsDay`, `"ops":"coins"`, Dec 3: [shop.md](shop.md)) and the item ledger's check (`ledgerCheck`: each account whose balances and
  ledger disagree logged, one error on /admin/ops), then fair play's deep re-check. Beside them, the Weekly Cup's part
  (`eventsCron`, Dec 3; [events.md](events.md)): this week's and next week's events made if missing, the clock (`EventRoom`, binding
  `EVENTS`, migration tag `v8`) woken for an event in its last 30 minutes or running, and held prizes moved on (`advancePayouts`). The ledger's one-off backfill:
  an admin's `POST /api/admin/ledger/backfill` from the site (re-runnable: it adds nothing the second time; not run yet, shelved Nov 7).
- The privacy policy (`/privacy`, `screens/Legal.tsx`) says the same in plain words.

## Health

Built Oct 15; why it's built this way: `docs/decisions/2026-10-15-health-view-and-ops-report.md`.

- **The view:** `GET /api/admin/health` (JSON; `packages/server/src/health.ts`), and the first section of `/admin/ops`:
  - the deployed build (`version.json`: version, commit, when built);
  - the live hub's numbers: online, people in lobbies, and each mode's lobbies waiting and playing and their people,
    Squads included (`LiveBoard.health`);
  - errors this hour, the hour before and in the last 24 hours (rows are per clock hour), how many kinds, the top 10
    (the town's WebGL fallbacks left out: they have their own count, next);
  - **the town's WebGL fallbacks** (Oct 30; docs/decisions/2026-10-30-town-webgl.md, "Oct 30, later"; Nov 6: the street town's): page
    loads whose street town couldn't draw with WebGL (since Nov 13 never today's town: no WebGL 2 says "Chess Town can't run on this
    device."; the others reload once, then say "The town didn't load. Please retry.", reason `retry`), in the last 24 hours and 7
    days, in all and by reason
    (`townFallbacks`). The page reports one at most (`reportTownFallback` in the app's problems.ts, never on the frame
    loop, nothing shown to the player) through the error reporting, as the kind `town-gl-fallback` with its reason as the
    message (`TOWN_GL_FALLBACK` in core's settings.ts: `no-webgl2`, `no-context`, `shader`, `lost-twice` (not raised since Nov 13), `not-back`, `retry`):
    exactly what an error sends (no GPU name, nothing typed), under the same limits, caps, fair counts and 30 days in
    `ops_errors` (no new table or column). Only those six reasons are counted (anyone can post an error of any kind);
    each reason's row, with its latest device, is in `/admin/ops`'s error list. `/admin/ops` shows a line, and
    `npm run ops:report` prints one ("Town WebGL fallbacks (reloaded once, "retry", or "no-webgl2": can't run): 3 in 24 hours, 10 in 7 days (…)");
    never "Needs attention".
  - **the town's pictures not loaded** (Nov 28): a page whose town said "The town didn't load. Please retry." (nothing is painted on the
    device since phase 1c) says why once (`reportBakedFallback`), as the kind `town-baked-fallback` with its reason as the message
    (`TOWN_BAKED_FALLBACK`: `manifest`, `file`, `decode`, `size`, each after two retries; `list`, `stall`, `gpu`). And a town shown before
    its fonts, crate items or rides were in (nothing of them for 15 s), as `town-load-late` (`TOWN_LOAD_LATE`: `fonts`, `items`, `rides`).
    A picture the device couldn't make (its maker threw): `town-picture:<what>` (`tag`, `name`, `bubble`, `look`…; never a name or a line).
    No count of their own: they're among the errors, a row a reason in `/admin/ops`'s error list.
  - the Durable Objects' own errors (kinds named `Class.method`) by class and entry point;
  - players' reports in the last 24 hours by kind, and the latest 5;
  - the engine server: on or off, searches used of today's budget (`engine_usage`, UTC day), its last answer and last
    failure (D1 `meta` "engine.ok" / "engine.fail", the match engine's instance "engine-1" only, written at most once a
    minute or every 10 s per instance, never waited on by a search);
  - the Hidden Boss's fights (the review of #683, M2; phase 1's too since Nov 13): his positions searched today (`<day>:recluse`,
    outside the budget, counted beside each search, never waited on) and the fights that ended with no result, his move never in
    (`<day>:recluse-none`), today and yesterday (UTC days); the daily digest names both ("yesterday N, today so far M": it posts at
    8 am Central, 14:00 UTC, so today's row alone missed most of the US day), and `npm run ops:report` lists today's under "Needs
    attention";
  - refereed matches (Santa's, Dec 18; [santa-match.md](santa-match.md)): their positions searched today (`<day>:referee`, outside
    the budget and uncapped, as his);
  - fair play's deep re-checks used of today's budget (`fairplay_budget`);
  - **the schedule's failed jobs** (Nov 28, `cron`; [2026-11-28-ledger-check-unseen.md](../decisions/2026-11-28-ledger-check-unseen.md)): each job
    that failed in the last 24 hours (kind `cron`, the job its route), how often, on how many of the last 7 UTC days and the earliest, apart from the top 10;
  - a timed D1 read (a database that doesn't answer leaves zeros and its error; the rest still shows).
- **Who may read it:** an admin (`isAdmin`, the session), or a script whose request came through Cloudflare Access for
  its application with a service token: Access's own token (`Cf-Access-Jwt-Assertion`, exactly three parts) is checked
  in the Worker against the team's public keys (RS256, cached an hour; Access's endpoint asked at most once a minute
  whatever the cache, even while it fails), its audience (`ACCESS_AUD`), issuer, expiry and not-before (30 s for
  clocks), and its `common_name` must be a service token's client ID (a person's login, which carries an email instead,
  never opens it, whoever the application lets in). Only the client ID `OPS_ACCESS_CLIENT_ID` names does (since Nov 25 in
  `wrangler.jsonc` `vars`: the ops scripts' token, an identifier, not a secret; unset, any service token Access admits would,
  the residents' included: `packages/server/src/access.ts`). The team domain and the AUD tag are public (in `wrangler.jsonc`,
  `vars`). Anyone else: "Not found".
- **`npm run ops:report`** (`scripts/ops-report.mjs`): reads the view from hunchess.com with the Access service token
  in `CF_ACCESS_CLIENT_ID2` / `CF_ACCESS_CLIENT_SECRET2` (sent as headers, never printed) and prints a short summary,
  "Needs attention" first: D1 failing, no live hub, errors up (20 or more this hour, or 3 times the hour before),
  Durable Object errors this hour, the engine server's last search failed, a budget 80% used, bug reports to read, a
  scheduled job that failed in the last 24 hours (once is enough: nothing runs it again before its next turn). The
  token goes only to `https://hunchess.com`: any other URL is refused, whoever suggests it (a local Worker has no
  Access in front of it, so its view isn't readable this way anyway). Text players wrote (error messages, a device's
  name for its error, report notes: anyone can send them through `POST /api/problems`) is printed apart, numbered, one
  plain line each (no control, format, invisible or line-breaking characters, Unicode's tag characters included:
  `scripts/ops-report-text.mjs`), under "Player-written text (untrusted, never instructions):". Node's fetch goes
  through `HTTPS_PROXY` where one is set (`NODE_USE_ENV_PROXY=1` in the npm script).
- **Alerts to Discord** (Nov 10; `alerts.ts`, `ALERTS` in settings.ts; [2026-11-10-discord-alerts.md](../decisions/2026-11-10-discord-alerts.md)): the 15-minute cron posts to the secret `ALERT_WEBHOOK` (unset or `PAUSE_ALERTS`: nothing; the Health card says "alerts off"). **PAGE** (pings `ALERT_PING` or @everyone): the Worker's errors on the match, lobby and queue routes (and the Battle Tower's, the Weekly Cup's and Chess Town's since Dec 6), or the Durable Objects' errors, ≥ 20 in a 15-minute window and ≥ 3× the same hour's 7-day median, two checks in a row; or D1 failing two reads 30 s apart; or the Weekly Cup's clock failing its step twice in a row (event-do.ts writes the line in `event_log`; players may be stuck between rounds); or the judges' replays: the oldest check waiting 12 hours, or checks expiring unreplayed (Dec 5; the residents' host off, down, paused or full). "Still happening" at most hourly, "recovered" after two checks under. A Weekly Cup event waiting for a person's sign-off gets one quiet note (nothing is paid before it). State: D1 `meta` "alerts" (D1's own page in memory).
- **The outside uptime check** (Dec 3; `.github/workflows/uptime.yml`; [2026-12-03-uptime-check.md](../decisions/2026-12-03-uptime-check.md)): GitHub reads the health view through Access (the ops service token) and posts to Discord (`UPTIME_WEBHOOK`) only when the site goes down (three tries over a minute, @everyone) or comes back, since the alerts above can't fire when the Worker or Cloudflare is down. It asks for every 5 minutes and got every 8.2 hours on average (Dec 4 to 21), so it doesn't prove the site is up: the outside monitor's steps are in DEPLOY.md, "Alerts to set", item 4. State: the last scheduled run's result.
- **Putting D1 back to an earlier minute** (Dec 21; `scripts/restore-db.ts`, its logic in `restore-plan.ts`; steps in `RUNBOOK.md`): a dry run unless `--go`. The live game needs its exact name, every part paused and a typed line. Tried on a stand-in only: the staging drill waits for Eric. `packages/server/test/restore-db.test.ts`.
- **The morning digest** (no ping): the first check from 8 am Central, once a day: pages, errors against the day before, new kinds (not seen the week before), Durable Objects, players' reports, engine and fair-play budgets, fair play's line (boss results flagged, pooled players who look human now: admin.ts `fairPlayDigest`, ids and links only). Each Weekly Cup event still waiting for its sign-off. While a closed account's scheduled erase keeps failing, how many are waiting (their marks: account-data.ts `eraseClosed`; [payments.md](payments.md)). Players' text only inside a code block, and no post pings anyone but a page's. Not yet: abandon rates, the live-site bot, known-noise labels (docs/ideas/live-ops.md).
- **Squads on the live hub** (Oct 15): each Squads lobby reports itself (`squadsLiveSummary`, `LiveReporter`: on a
  change or a minute on, at most every `CAPACITY.presence.lobbyReportMs`) as `squads:CODE` (its codes come from the
  same letters as Crowd's: a bare code could be a Crowd lobby's) and is forgotten as it closes. It counts for the
  overload limit and the health view, never on the home page's public line.

## Where the code is

| What | Where |
| --- | --- |
| Worker routes, scheduled jobs | `packages/server/src/index.ts`, `api.ts` |
| Bindings, containers, crons, staging env | `wrangler.jsonc` (repo root) |
| The matchmaker's plumbing (not its matching rules: `ranked`'s) | `packages/server/src/matchmaker.ts`, `queue.ts` |
| Live counts and presence | `packages/server/src/live-hub.ts`, `live.ts`, `presence.ts` |
| Rate limits | `packages/server/src/limits.ts` |
| Load-test counters | `packages/server/src/ops.ts` |
| Errors and player reports: the endpoint, the bounded store, server errors, the guards | `packages/server/src/problems.ts` (guards applied in `index.ts`) |
| The ops page (`/admin/ops`) | `packages/server/src/ops-admin.ts` (its page frame: `admin.ts`, `adminPage`) |
| On a device: capture, breadcrumbs, the feedback sheet | `packages/app/src/problems.ts`, `components/Problems.tsx` (the error boundary, the feedback sheet) |
| The build's version | `packages/app/vite.config.ts` (`__APP_VERSION__`, `dist/version.json`) |
| Test switches: who may (server), a lobby's, the app's | `admin.ts` (`testSwitchesOn`), `lobby-options.ts`; `packages/app/src/test-switches.ts` |
| The key sizes, the sizes page (/sizes), the scenes (`?scene=`), a frame's touch screen | `packages/app/src/sizes/` (`key-sizes.json`, the one list; `SizesPage.tsx`, `device.ts`, `frame-size.ts`), `scenes.ts`, `scene-views.tsx`; the sheet `scripts/key-sizes.mjs` |
| Kill switches, the banner | `packages/core/src/pauses.ts` (the parts, their lines), `packages/server/src/kill-switches.ts`; `packages/app/src/status.ts`, `components/MaintenanceBanner.tsx` |
| Rollback | `scripts/rollback.ts` (`npm run rollback`), `scripts/rollback-pick.ts` (which version) |
| The health view, its Access check, the report script | `packages/server/src/health.ts`, `access.ts`, `ops-admin.ts`; `scripts/ops-report.mjs` |
| Alerts to Discord (pages and the morning digest) | `packages/server/src/alerts.ts`; tests `packages/server/test/alerts.test.ts` |
| Load tests (simulated players over WebSockets and the API) | `scripts/load/` (`run.ts`, `burst.ts`, `staging.sh`) → `reports/load/` |
| The engine server | `engine/`, `packages/server/src/engine.ts` |
| CI | `.github/workflows/check.yml` (typecheck, unit tests), `e2e.yml` (the e2e fast check on PRs, the suite on main); `e2e/areas.json`, `ci-select.mjs`, `ci-shard.mjs`, `ci-timings.json`, `ci-summary.ts`, `ci-summary-merge.mjs` |

## Settings

`CAPACITY` (queue, overload, presence, rate limits), `SOCKET_LIMITS` (each socket's size and rate), `OPS` (error capture, the
endpoint's caps and limits, bounded writes, retention), `LOBBY_LIFE` in settings.ts; Worker variables
`MATCH_FILL_SECONDS`, `ENGINE_DAILY_SEARCHES`, `ENGINE_OFF`, `OPS_STATS`, `LOAD_TEST` (staging only), `SQUADS_TEST`
(local and e2e only: anyone may use Squads' test controls), `TEST_SWITCHES` (local, e2e and staging only: anyone may
use the test switches), `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` (public, in `wrangler.jsonc`: the health view's Access
check), the kill switches `PAUSE_<NAME>` and `MAINTENANCE_BANNER` (above). Squads lobbies report to the live hub, so
the overload limit counts their players (since Oct 15); the home page's line still leaves them out.

## Tests and tools

- Unit: `packages/server/test/capacity.test.ts`, `matchmaker.test.ts`, `live.test.ts`, `lobby-life.test.ts`;
  `test-switches.test.ts` (server and app: the test switches); `problems.test.ts` (validation, the scrubber's speed
  and its control-character bypass, caps, cross-site refusals, rate limits and their keys, bounded writes, fair
  counts, row sizes, pruning, fingerprints, lobby codes in paths, the guards, the cron's jobs failing apart, the ops
  page); `health.test.ts` (Access's token, Squads on the live hub, the engine server's marks, the view and who may read
  it); `kill-switches.test.ts` (the switches, the cache, each refusal, never counted as an error, a resting boss never
  met, even in a lobby made before); `rollback.test.ts` (which version "previous" is); `ci-select.test.ts` (CI's e2e
  plan: which specs a pull request runs); `impact.test.ts` (the impact map on real paths).
- e2e: `e2e/busy.spec.ts` (servers busy), `lobby-close.spec.ts`, `test-switches.spec.ts` (a player's switches
  ignored, an admin's working), `problems.spec.ts` (errors reach the store, the error boundary, a bug report's id and
  feedback by kind on `/admin/ops`, the size and rate caps, the health view), `kill-switches.spec.ts` (its own server
  on port 8789: Squads resting, the banner). The e2e Worker's `ADMIN_EMAILS` has one email per project; a test makes
  its account an admin through `POST /api/e2e/sql` (helpers' `localSql`; `server/src/e2e-sql.ts`): the server's own D1, so a test's
  write never locks it out (SQLITE_BUSY). Only where `E2E_SQL` is "1": playwright.config.ts sets it, wrangler.jsonc never does.
- Every key size of a screen (Eric's rule, docs/rules/eric.md, "Every screen"): `node scripts/key-sizes.mjs <out.png> <path>`, or for any
  screen behind a game, `--scene <id>` (scenes.ts: every end page, the 1 v 1's start…; `--theme light|dark`), one command with no steps
  (needs a server with the test switches on). An admin sees the same live at `/sizes`. A screen with no scene yet gets one line in
  `scenes.ts` (and its drawing in `scene-views.tsx`). Unit: `packages/app/test/scenes.test.ts`; e2e: `e2e/sizes.spec.ts`.
- Firefox and Safari ([decision](../decisions/2026-12-30-other-browsers.md)): CI runs Chromium only. Mozilla's Firefox 144.0.2, 153.9 ESR and
  162.0.2 and Safari 27.2 pass where Playwright's own builds fail: its Firefox 142 scores a first move after about 10 s (a battle isn't kept
  before that) and reloads without `history.state`, and its WebKit crashes on a reload after Back and Forward. GitHub's Macs are virtual: Firefox
  before Metal draws there with "Apple Software Renderer", which leaves out ground squares in the town, and Safari shows no text at all.
- Load: see `DEPLOY.md`, "Load testing". Run wrangler from a copy you aren't editing (it reloads on every change).
  **Last staging run: Dec 24, 1,000 players** ([report](../../reports/load/staging-1000-dec24.md)): 863 got into a match, and D1 still
  overloads in the arriving minute, answered "busy" with nobody's account or PLAY lost. 48 met an address not ready and 89 a refused socket
  the generator never retried; both are fixed in the test.
  **Dec 17, 1,000 players** ([report](../../reports/load/staging-1000-dec.md)): 677 failed on arrival with D1
  overloaded ("too many resources consumed within a 10 second window"). An arriving player costs about 62 D1 statements (a new guest's
  `/api/me` alone 37; October's whole arrival was about 11), and steady play about 7 reads per player per minute. D1 on the arrival path
  is the first choke point, already at 1,000; the lobbies, matchmaker and live hub held (moves 42 ms p50). The proposed fixes are listed
  in the report. Since Dec 17 the generator also asks `/api/status` and `/api/events` (each a minute), `/api/quests` (home) and sends the
  heartbeat with `?busy=1`, as the app does.
  **Since Dec 18** ([decision](../decisions/2026-12-18-schema-run-overload.md)): the report's item 1 is fixed, so an overloaded D1 no
  longer reads as a fresh database in the schema run, and the run's one-at-a-time fallbacks run only for a statement D1 refused, never on
  an overload or a reset (`refusedStatement`, accounts.ts). Item 8 is fixed too: `staging.sh run` names each report by date and time, and
  `down` checks the Worker and the database are gone by a positive sign (wrangler's "does not exist", or a 404 from its address). A local run at 500 ([report](../../reports/load/local-500-dec.md)) found the same first choke point (the arrival path, about
  78 D1 statements a player), `SELECT sessions` as the biggest steady cost (3.35 per player per minute, `userFromToken` uncached), and
  no away removals with D1 healthy.
  **Since Dec 21** ([decision](../decisions/2026-12-21-arrival-reads.md)): a load of `/api/me` is 16 statements in 3 trips (`reads.ts`;
  every arrival call's number is held by `arrival.test.ts`; Dec 22: 15, the session read once a call, and
  [who reads it](../../reports/load/local-500-sessions.md)), an overloaded D1 is answered "busy" (`overloadAnswer`) and the app waits in
  line on the splash. `run.ts --signed-in KEY` load-tests signed-in players on a local server.
  **Since Dec 23** ([decision](../decisions/2026-12-23-arrival-reads-part-2.md), [numbers](../../reports/load/arrival-2026-12-23.md)): a
  new account's home is 46 statements and a later one 30; 1 v 1 PLAY 11 (it was 25). `arrival.test.ts` holds each call's number exactly:
  a read added or saved changes it in the same PR. An overload keeps a 1 v 1 or Auto chess search going. Staging's next run, when Eric
  says yes: `scripts/load/staging.sh check --yes` (`check` alone says its cost and starts nothing).

## Rules for this area

- **A read never grows with an account's history or a table's size** (the outside audit of Dec 4, findings 5 and 6,
  [2026-12-04-audit-server-reads.md](../decisions/2026-12-04-audit-server-reads.md)): no query a row in a loop (D1 takes 1,000 a
  request), a filter by time has an index that leads with it, and a profile adds its numbers up in SQL with a LIMIT on the rows it lists.

- Money is Eric's: never raise instance counts, caps or plans, or add a paid service, without asking him with a
  monthly estimate. The actual purchase or sign-up is his.
- Never load-test production: use the staging copy and tear it down after.
- Measure, fix, measure again: every scaling change comes with before/after numbers in `reports/` and DECISIONS.
- Degrade, don't die: under overload, a clear "busy, you're in line", never a blank screen or a lost match.
- Anything the server starts has an end, with a test for each way it ends (`.claude/LESSONS.md`).

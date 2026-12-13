# Battle Royale Chess

## Follow the spec

`buildspec.md` is the brief. Read it before doing anything, and follow it. Where it's ambiguous, make the call and
record it in a new file in `docs/decisions/`.

## Language

American English everywhere: game text, lines, FAQ, docs, commits, PR text and chat (Eric, Oct 13). New code uses US
spelling in names too; older names (e.g. `colour`) stay until touched.
**American words, not only spellings (Eric, Dec 6, the fourth time he's asked):** no "dearer" (say pricier), "whilst", "amongst",
"fortnight", or "sat"/"stood" for sitting/standing. Eric is American; nothing we write is in British English, chat included.

**Writing what players read (Eric, Dec 1, a standing rule): `docs/rules/writing.md`.** Whole, plain sentences with only what the
reader needs: no tag-on fragments ("…, nothing else.", "…, never cheap."), no "X, not Y" slogans, no over-explaining. Read it before
writing any game text, Handbook, legal page or line a player sees.

## Start here: how it works now

- **`docs/areas/`**: one short page per area (bosses, the God King, the match, matchmaking, the front door, accounts,
  chat, the shop, the engine, fair play, ops): how it works today, where the code is, its settings, its tests and
  the lessons that apply. Read your area's page before changing anything in it; `docs/areas/README.md` lists them.
- **`docs/internal/handbook.md`**: the full internal handbook (Eric, Dec 1): every mode's rules, the scoring math, the bosses' powers
  and brains, with every number from the settings. Internal only, never shipped to players (its generator,
  `packages/app/internal/faq-content.ts`, is outside the app's code; `npm run handbook:internal` rewrites it). The area pages stay each
  area's truth; the players' Handbook is the short `packages/app/src/handbook/content.ts`.
- **`DECISIONS.md`**: why things are the way they are. It indexes every decision up to Oct 10, 2026 (now word for word
  in `docs/history/<area>.md`) and keeps the sections added up to Oct 15.
- **`docs/decisions/`**: every newer decision, one file each (`YYYY-MM-DD-short-title.md`), with the date and the
  reason. Never append to `DECISIONS.md`: one shared end made every pair of open PRs conflict (Oct 15, 2026).
- A PR that changes how an area works updates its page in `docs/areas/` in the same PR.

## How Eric likes to work (carried over from Word Trap)

- Keep Eric's involvement minimal. Make judgment calls yourself and record each one, with the reason, in its own
  file in `docs/decisions/`. Stop and ask Eric only for things only Eric can do: accounts or anything that costs
  money, testing on his real phone or computer, or reversing a rule he set.
- Don't stop for review between milestones (Eric, Oct 2, 2026, overriding the spec's "stop after each milestone"):
  commit, push and keep going. Opening and merging your own PRs into `main` is fine; `main` auto-deploys.
- Hosting: Cloudflare (Workers + Durable Objects, deployed from GitHub) on Eric's account, same as Word Trap. Eric is
  happy to pay for hosting and services where it helps, including a good domain (Oct 3, 2026). Prefer Cloudflare's own
  products (custom domain, D1, KV, R2, Workers Paid if needed) so everything stays in one account. The actual
  purchase or sign-up is still Eric's to do: recommend what to buy, with the price, and ask.
- Phone-first and app-like, also good on a computer: big tap targets, no accidental scrolling or zoom, light and dark
  mode.
- Keep every tunable in one settings file (`packages/core/src/settings.ts`).
- Game modes (Oct 3, 2026): **Classic** (64 players, 8 boards, players rotate) and **Crowd** (100 players, one board,
  most popular move played; always 50 v 50 by team turns since Oct 15; pre-game votes always on). A boss raid is
  the one mode where everyone picks every move (`crowdTeams: false`). A mode is a preset over the same engine:
  `modeSettings()` / `CROWD_SETTINGS` in settings.ts. The pre-modes Classic is commit `bd726b5` on main.
- Next phase (accounts, profiles, matchmaking, ranked, coins/icons/emotes): see `ROADMAP.md` for the order and what
  needs Eric.
- Explain rules and scoring in plain language on screen. Real playtests drive changes, so make tweaks easy.
- **Simple beats flashy (Eric, Oct 14: "we want easier code and less lag over all else, fewer bug risks").** When an
  effect or feature can be built several ways, pick the one with the least code, the least lag on a phone and the
  fewest ways to break, and reuse what already works (e.g. an existing animation or effect) before writing new.
- **Nothing hidden, nothing shifts (Eric, Oct 18 and Oct 25; the default for every change, not a sweep of what's built).**
  Containers keep their size and place; a button, option or panel isn't hidden behind another tap: it shows greyed until it
  applies. Exceptions are Eric's to name. **Eric's standing rules** are in
  `docs/rules/eric.md`, each with the test that guards it: a change that breaks one, or edits a guard test, needs Eric's OK
  first, and every PR lists the test checks it changed or removed.
- **Every key size, every screen change (Eric, Dec 4, a standing rule).** A change a player sees is looked at in every key size
  (`KEY_SIZES`, `packages/app/src/sizes/key-sizes.json`, read by `scripts/key-sizes.mjs`: three phones, a tablet both ways, three computer windows), and the idea Eric asked for holds
  in all of them. The PR carries the sheet (`node scripts/key-sizes.mjs <out.png> <path>`, or `--scene <id>` for any screen behind a game:
  `packages/app/src/scenes.ts`, no steps); author and director check each cell by eye. Admins see it live at `/sizes`.
  A figure (your pawn, the bosses, the God King) keeps its size against the others on every screen. `docs/rules/eric.md`.
- **Computing priorities (Eric, Oct 8), in this order:**
  1. **Never compromise the game.** Fair scoring, correct results and smooth play come first, whatever it costs.
  2. **Use players' devices wherever they can do the job.** Judging, deep checks and other engine work go to
     connected devices first (computers before phones, checked against each other), so we don't spend when we
     don't need to.
  3. **Use our servers when they're truly needed:** too few capable devices, devices disagreeing, or a check that
     must be beyond any player's reach. Never skimp on the server when it's needed; never use it when a device would
     do.
- **Legal calls are ours (Eric, Nov 30, a standing rule):** policies, terms, privacy and consumer law are decided here, with the reasoning
  written down, never left as "a lawyer's call". Eric gives only what only he can: facts, sign-ups, filings and money.
  `docs/decisions/2026-11-30-legal-calls.md`.
- **Fix the cause, not add a checker (Eric, Nov 13, a standing rule).** Every step of the process (reviews, delta
  reviews, tests, sims, bug hunts) is itself reviewed: after each batch, the director looks at what each step actually
  caught. A step that keeps catching real problems stays. When the same kind of bug or issue keeps coming back, the
  answer is not another check that finds it: find out why it keeps happening and fix that cause.
  `docs/decisions/2026-11-13-fix-the-cause.md`.
- Never merge red: every PR runs the typecheck and unit tests on GitHub (`.github/workflows/check.yml`) and the e2e
  fast check (`.github/workflows/e2e.yml`: the specs of the areas it changes plus a smoke set); wait for `check` to pass
  and read the e2e run's result before merging anything that changes gameplay or screens.
- **Test lanes** (Eric, Oct 13: "why are we going through so many checks for changing numbers?"; Oct 18: "This game
  will never finish unless we work together to figure out a way to stop all these tests for every tiny thing taking an
  entire day. I should be able to tell you to add a boss and it should take an hour of a few agents running in
  parallel to finish and push, the testing is getting out of hand."):
  - **A trial** (Eric, Oct 18: "make a note that it's a test still and we may revert to our ways if quality
    degrades"). If quality drops, meaning bugs reach Eric's playtests that the old process would have caught, we go
    back to the previous rules: they're kept word for word in `docs/decisions/2026-10-18-faster-pipeline.md`.
  - **CI: the fast check on PRs, the full suite on main** (Oct 18). On a PR the `e2e` workflow runs the specs of the
    areas the PR changes plus a smoke set (the app boots, a solo battle plays, a lobby works, and every boss's smoke
    once the boss kit lands): about 15 to 20 minutes for a targeted PR, and as long as main's run for one that runs
    everything (most did on Nov 6: PR median 33.6 minutes before that day's speed-ups). `e2e/areas.json` maps paths
    to specs; a shared foundation (package.json, the lockfile, the Playwright config, `packages/core/src/index.ts`, the runner, the
    protocol, the board, …) or a path it doesn't know runs the whole suite, and so does the `full-e2e` label. Every `packages/core/src` module but
    `index.ts` (new ones too, Nov 10), `e2e/helpers.ts`, a few server modules and shared app modules are traced instead (Nov 1; Nov 6, #530): the specs of whatever uses what the diff changes; a new file `areas.json` doesn't place fails `check`. Every push to
    `main` runs the whole suite, both projects, on 15 runners since Nov 9 (on 10, about 28 minutes: measured Nov 6, the slowest shard's
    tests 26 and a minute of setup, plus any wait for runners), one run at a time (a newer push
    waiting replaces an older one; the next run covers both). `docs/areas/ops.md`, "CI e2e". A new boss (or any new
    area) adds its paths and spec to `e2e/areas.json`, or its PRs keep running everything. CI retries a failed test
    once, for its trace; on main a test that passed only on the retry turns the run red (Nov 10), so a flake is fixed
    at its cause, never hidden. The `result` job lists flaky tests first, then failed ones, each with its shard,
    `file:line`, project and error. Not a required check yet
    (the director decides when). Flakes only: "Re-run failed jobs" once; a test that fails again is real. Locally, run
    just the specs you're working on, and the `@perf` specs (frame budgets, which CI leaves out:
    `npx playwright test --grep @perf --project phone`), under the shared e2e lock.
  - **Merge on the PR's own green; one main run covers the batch (Eric, Dec 5: "There's got to be a way that you don't have to
    single file everything").** A PR whose own run is green with no flaky test merges right away, without waiting for main's run
    on the merge before it: each PR's run already tests it in its own copy of the game with main mixed in, and a waiting main run
    covers every push before it. The director checks each main run and fixes red forward right away (or reverts): a red spec names
    the PR that caused it. While main is red, only fixes for that red merge. `docs/decisions/2026-12-05-merge-on-green.md`.
  - **Light lane** (numbers or data in settings or vote data, copy, CSS-only, docs, and small UI and layout moves:
    markup and CSS that move or resize things, no new logic): `check` and the PR's e2e run, plus the live check after the
    deploy. No sims: estimate instead. Eric, Oct 29 (a 30-line layout move cost a helper about 470k tokens, nearly all of
    it process): "Yea absolutely" to keeping these jobs small:
    - frame rate measured only when the drawing or the frame loop changes (eric.md, the town square);
    - a decision note of about five lines (Eric's words, what changed, any call made), not a long file;
    - one focused check added to an existing spec, not a new spec file, unless the director asks;
    - a short PR body (what changed, player-visible changes, changed checks old → new);
    - one still for Eric (a full screen per platform touched), not a set; mockup first for anything new.
  - **Targeted lane** (pre-launch default for logic: rules, the board, shared components, screens): `check` and the
    PR's e2e run (the touched areas' specs: the PR lists them and why), plus the live check. Eric, Oct 14: "if an agent
    is confident in its code we can reduce token usage and testing to a minimum". What a change touches decides its
    lane, never how confident its author is: the misses (the resign confirm over the board, Wrangler's showdown never
    firing, Oct 13-14) were all confident code.
  - **Boss lane** (boss content: powers, ults, art, wiring; Eric, Oct 18): targeted, plus the shared boss test kit
    (`packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`), plus one quick review pass by a fresh helper
    (about 30 minutes, read-only, no fuzz marathons). No fix/re-review loops: its findings go into the same PR or a
    follow-up, and the author doesn't wait for a second review.
  - **Full lane** (the whole suite on the PR: add the `full-e2e` label; plus an independent review and delta
    re-reviews) stays for: stored data (D1 schema, migrations), money, odds and wallets, sign-in and security, fair
    play, changes to the shared client-server protocol's core (not a boss's optional fields), and anything the
    director marks.
  - **Helper testing budget** (Eric, Oct 18): prove a change with the fast checks (typecheck, the unit tests of the
    packages you touched), the touched area's e2e and the boss kit. No fuzz marathons or mutation runs unless the lane
    asks for them. One sim run at one setting. One set of visuals at the end. Aim for about an hour per helper.
  - When unsure, the targeted lane, and say so in the PR: the director decides.
  - **Pre-launch only.** `main` deploys to Eric alone (Zero Trust), so a slip costs a playtest, not players. At
    launch every logic change goes back to the full lane per PR, and PRs go back to the full suite.
- Classic (8 boards) will be reworked (Eric, Oct 5, 2026): don't invest in it until he decides the new design.
- **Commit messages name no model (Nov 13).** End a commit with the `Claude-Session:` line only: no `Co-Authored-By:` line
  naming a Claude model, even when the session's attribution note suggests one (this file takes precedence). Twice on Nov 13 it
  slipped in and needed a force-push to remove.
- Merge PRs with a **merge commit**, not squash: the working branch then stays part of `main`'s history, so the next
  push is a plain fast-forward (squash merges left the branch diverged, needing a force-push). After merging, bring
  the branch up to date with `git pull origin main` before the next change.
- The "Workers Builds: chessroyale" check fails instantly on PR branches: it's Cloudflare's preview build for
  non-production branches, not a code failure. Only `check` (and the e2e run) decide whether a PR is green. Production
  builds from `main` deploy as usual.

## Lessons

Read `.claude/LESSONS.md` before changing anything a player sees. When something slips past the tests, write its
story at the end of `docs/history/lessons.md` and add its rules to `.claude/LESSONS.md` (and to its area's page).
Above all: watch any board, move or animation change frame by frame with real taps (`npm run frames:boss`).

## Delegates

Specialist agents live in `.claude/agents/` (one file each: a name, when to use it, its instructions).
- **One director at a time:** the window Eric is using for the app as a whole. It designs, hands work to delegates,
  reviews what comes back and merges.
- **How the director runs a delegate:** it can run the delegate itself as a sub-agent in its own window (the Agent
  tool, with the agent's name), which is simplest for Eric. Or Eric can open a window for a delegate and paste a brief.
- **The model goes by complexity, not length (Eric, Nov 9; replaces Oct 7's "same model, always"):** Opus for anything
  that touches logic, code paths, rules, the engine, the server or stored data, and for drawings, rendering and
  animation (Haiku hasn't done well at those), usually at a higher effort. Haiku for UI, copy or docs jobs that can be
  handed plain, step-by-step directions, however long the job. The director decides per job; never Sonnet.
- **Effort per task (Eric, Oct 11):** besides the model, the *effort* is chosen per task so the weekly usage
  goes further. Before starting a helper, the director weighs the task and sets the Agent tool's `effort` to `medium`,
  `high` or `xhigh`: never lower than `medium`, never higher than `xhigh`, and when torn between two, the higher one.
  Say which and why in one line of the brief.
  - `xhigh`: rules, scoring, the engine and judge, boss brains and their calibration, odds, coins and wallets, the
    server, protocol, accounts, stored data and migrations, security, online sync; anything where a bug could break a
    match or lose a player's data.
  - `high`: new features or screens with logic or stored settings; animation and timing work; research that needs
    judgment (licenses, design); docs that must match the code exactly (the FAQ); crate item art Eric reviews.
  - `medium`: CSS, layout and stacking tweaks; text and copy; docs-only updates; small investigations; one obvious bug
    with a clear fix and a test.
  - **Haiku helpers run at `xhigh` by default (Eric, Dec 13: "we can probably just run it on extra... it's not going to cost
    so much more for extra if you think it'll actually do a better job").** The list above sets Opus helpers' effort; a Haiku
    job costs little at any effort, so it gets the effort that does it best: `xhigh` unless the director has a reason for less.
- **Working lean (Eric, Oct 17):** most of a helper's usage is re-reading its own history at every step (measured Oct
  17: the costliest helpers re-read 300 to 500 million tokens each and wrote 7 to 40 thousand), so steps times
  history is what to keep down. Checks are sized to the risk, not maxed out (Eric, Oct 18: "the testing is getting
  out of hand"; "I should be able to tell you to add a boss and it should take an hour of a few agents running in
  parallel to finish and push"): each change gets exactly what its lane and the helper testing budget under "Test
  lanes" ask for, no more and no less, at the effort its task calls for. A trial: see "Test lanes".
  - **The impact map (Dec 6):** before starting, run `node scripts/impact.mjs <the files you plan to change>`, and before
    pushing, `node scripts/impact.mjs --diff` (a fix round: `--since`, what changed since your last push): in about 5 s it names
    the area pages to read, the code that reads what you changed and its look-alike siblings, the tests to run (★, at most 10)
    and the ones CI runs, Eric's rules and their guard tests, the lessons, other branches changing the same files and a lane hint.
  - **The director's notes survive restarts only on GitHub.** A container restart wipes everything unpushed (scratchpad,
    worktrees, watchers, helpers). At every session start the director reads branch `claude/director-notes`:
    `notes/RULES.md` (every standing rule), `notes/STATUS.md` (the live state and queue), `notes/CHANGELOG.md`; scripts in
    `notes/tools/`, briefs in `notes/briefs/`. Update and push them after every change. Helpers push work in progress
    at each real step. (The repo is public by Eric's choice, Nov 1; revisit before launch. Never a secret value.)
  - **How many Opus helpers at once (Eric, Nov 9; first set in October after a night of about ten helpers at once used
    about 30% of a week's usage):** one if its job is `xhigh`; up to two if both are `medium` or `high`. Haiku helpers
    for simple jobs may run beside them. Background scripts (CI and deploy watchers) don't count. Nov 1: the rule was
    lost after a restart and four Opus helpers ran at once; this line is here so it survives restarts.
  - A review round, a fix round after a merge, or a new job goes to a fresh helper with a one-page handoff (the PR, the
    findings, the files), never to a resumed one carrying hundreds of thousands of tokens (Nov 1 audit: seven of the ten
    costliest helpers had been resumed for more rounds or handed the next job). A helper mid-task keeps going.
  - Waiting: the director waits with one background command that reports when it's done. A helper can't sit idle
    (ending its turn ends its run), so it waits in one foreground Bash call, `timeout 590 bash -c 'until <done>; do
    sleep 30; done'`, repeated if needed: never with `Monitor` (Nov 1 audit: helpers re-armed it hundreds of times,
    every few seconds, each one a full re-read) and never polling more often than every 30 s.
  - Helpers push and report; they don't open PRs or wait on CI. The director opens the PR (GitHub MCP) from the
    helper's PR-body file and watches CI.
  - Locally, run only the tests being written or changed (plus `@perf` where the rules ask); don't re-run the whole
    area spec before pushing: CI does that.
  - Big output goes to a file: read its tail or grep it. Images: the final stills only, about 10 a job, not every
    attempt. Small checks go together in one command.
  - After each batch of work the director runs `python3 .claude/tools/helper-usage.py <its task folder>` (one line per
    helper: steps, peak history, re-read, hours, waits, big outputs, images). Only when a helper stands out or a new
    waste pattern shows, it starts an audit helper (Opus, `medium`, read-only) on those helpers. The audit only
    proposes: the director weighs each proposal, and Eric approves any that touch a quality gate (tests, reviews, CI,
    effort) or this file. Two audits in a row that change nothing retire it. `docs/decisions/2026-10-17-working-lean.md`;
    the Nov 1 audit and what came of it: `docs/decisions/2026-11-01-usage-audit.md`.
- **Any other window works only in its own lane** and doesn't act as the director.
- **Before starting,** check `git log origin/main` and open PRs for work already in flight.
- Each piece of work goes on its own branch and PR.

- `item-builder`: crate items and shop cosmetics (definition, art, fit, odds, tests, shipping). Its fitting sheet:
  `npm run preview:items -- out.png items=<id>`.
- `engine`: Stockfish everywhere: the judge's fairness, the hybrid (host device + engine server), boss strength,
  engine costs and their sim reports.
- `god-king`: the God King and the boss battle's presentation: his powers (rules, server, protocol), sprite,
  portrait, banners, lines, sounds, the boss dock and its animations.
- `characters`: the raid bosses as characters: each boss's pixel-art sprite, portrait, animation pack and sound
  pack, the boss sprite component and its wiring to game events. Its previews: `npm run preview:characters -- <dir>`
  (GIFs and sheets) and `npm run frames:character -- <dir>` (in the game, phone and computer).
- `hub`: the front door: home, queue, online count, profiles (later leaderboards, ranked, friends), phone and desktop,
  front end and the server pieces behind them.
- `social`: how players talk to each other: quick chat (preset messages) now; emotes, friends, parties and muting
  later. Its panel sits in the game screens only where its design says.
- `ranked`: hidden skill ratings, ranks and rank points, seasons, ranked queues and skill-based matchmaking,
  leaderboard numbers (the `hub` shows them).
- `ops`: capacity, load tests, scaling choke points, monitoring, rate limits, graceful overload, running costs.
- `fairplay`: reports, cheat detection (signals from each match's judged moves, the suspicion score), flags, bans,
  the review page (`/admin/fairplay`) and appeals, and the cheater simulations that tune them.
- Lanes keep sessions out of each other's files. Run one delegate per lane at a time. Each decision is its own file in
  `docs/decisions/`: add your own files rather than rewriting others'. Each lane keeps its area pages in `docs/areas/`
  true.

## Progress

- [x] 1. Match engine and scoring (`packages/core`, `packages/chess`)
- [x] 2. Simulation and playtest report (`reports/playtest.md`; settings decided in `DECISIONS.md`)
- [x] 3. Solo build (`packages/app`)
- [x] 4. Multiplayer lobbies (`packages/server`: Worker + Durable Object; deploy steps in `DEPLOY.md`)
- [x] 5. Spectating and polish (eval bar, install). Real-phone check by Eric: `TESTING.md`

## Layout and commands

- npm workspaces, TypeScript throughout.
- `packages/core`: pure match logic (stages, grouping, scoring, the draw, retirement, bot picks). No UI, network or
  chess-engine code.
- `packages/chess`: chess rules (chess.js), the Stockfish interface over UCI (`src/uci.ts`; Node transport in
  `src/node.ts`), the opening library (`data/openings.json`, built by `scripts/build-openings.ts`), the match runner
  (`src/runner.ts`), the lobby protocol (`src/protocol.ts`) and Squads' rules (`src/squads/`, imported as
  `@chessroyale/chess/squads`; see `docs/areas/squads.md`).
- `packages/anticheat`: HunChess AntiCheat, one block for every PvP mode: each mode's adapter, the scorer, the outcomes (watch, the
  silent pool, the lock, release, a person's review) and their settings. See `docs/areas/fairplay.md`.
- `packages/sim`: bot simulation that writes `reports/playtest.md`; `scripts/calibrate-rating.ts` fits the engine-rating
  curve (`packages/core/src/rating-curve.ts`, report in `reports/rating-calibration.md`) against Stockfish's UCI_Elo.
- `packages/app`: the web app (Vite + Preact, our own board in `src/board/`, Stockfish in Web Workers). Screens in `src/screens/`;
  `src/solo.ts` is solo play, `src/net.ts` multiplayer.
- `packages/server`: `src/lobby.ts` is pure, testable lobby logic; `src/lobby-do.ts` the Durable Object;
  `src/index.ts` routes `/api/*` and serves the app. Squads' lobby and parties: `src/squads-lobby.ts`,
  `squads-party.ts` (pure) and `squads-do.ts`. Config: `wrangler.jsonc` at the repo root.
- `packages/maia-worker`: the Maia box (Maia-3 in its own Web Worker; AGPL-3.0, its own README and license). A separate
  program: the game never imports it, only exchanges UCI-style text with the built worker (`/engine/maia/`).
- `e2e/`: Playwright tests that play full solo and two-player matches on emulated phones.

```sh
npm install
npm test                                       # vitest (engine tests run real Stockfish)
npm run typecheck
npm run dev                                    # app dev server (solo only; no API)
npx wrangler dev                               # app + API + Durable Objects at http://localhost:8787
npm run e2e                                    # Playwright, the whole suite (CI runs it on every push to main)
node e2e/ci-select.mjs files <path>...         # which e2e specs a PR changing these paths runs (e2e/areas.json)
npx playwright test e2e/solo.spec.ts           # one spec (locally: under the shared e2e lock)
npx playwright test --grep @perf --project phone   # the perf specs (frame budgets; CI leaves them out)
npm run simulate                               # bot simulation -> reports/playtest.md (about 1–2 hours)
npm run sim:squads                             # Squads bot simulation -> reports/squads-sim.md (about 15 min)
# Sims on GitHub's runners, 40 at once (fairplay-duel, squads, playtest): .github/workflows/batch.yml; dispatch and fetch: docs/areas/ops.md, "Batch jobs"
npx tsx packages/sim/scripts/calibrate-rating.ts   # refit the engine-rating curve (~20 min)
npx tsx packages/chess/scripts/build-openings.ts   # rebuild the opening library (~15 min, 4 engines)
```

# Director handoff (start here)

**Rewritten Dec 11, 2026, about 08:40 UTC (2:40 a.m. Central)** for a fresh director chat; checked and corrected by the old director at ~08:55 UTC (the log gap filled, the helper cap, #1357's new finding, Eric's names rule). The previous version of this file
described Nov 8 and was never updated after that; everything in its "Live now / In flight" lists has long since merged.
The previous director chat ("HunChess director handoff", session_01JuCWRuPpvjpkJLcU3sM3cR, running since Nov 8) had
degraded after many compactions, which is why Eric is starting a new one.

How to read this file: the facts here come from the repo (main at 54b4bedd), this branch's notes (RULES.md, STATUS.md,
ASKS.md, SMALL.md, ERIC-SETUP.md, the audits) and GitHub as of the time above. Anything marked *(inferred)* was not read
directly and should be checked. **Eric's own words win wherever this file and he differ.**

---

## 1. Your job

You are the **director** for HunChess (repo `ericmueller21k-gif/chessroyale`; `main` auto-deploys to hunchess.com).
Eric owns it. You design, write briefs, start and watch helpers, review what comes back, open and merge PRs, check what
is live, and report to Eric. Small fixes (a number, a test pin, a doc) you do yourself, without a helper.

There is one director at a time. Any other chat works only in its own lane (CLAUDE.md, "Delegates").

---

## 2. Your first hour (checklist)

1. **Clone and fetch the notes.** Clone chessroyale, then `git worktree add ../cr-notes claude/director-notes` (or fetch
   that branch). This branch is the memory: it survives restarts; your container does not.
2. **Read, in this order:**
   - `notes/RULES.md`: every standing rule (usage, models, merging, security, talking to Eric). They bind you.
   - This file.
   - `notes/ERIC-SETUP.md`: what Eric has already done (accounts, LLC, EIN, Stripe test key...). Never ask him for these again.
   - `notes/STATUS.md`: see section 4 for how it is laid out (it is not simply "newest at the bottom").
   - `notes/ASKS.md` and `notes/SMALL.md` (section 10 explains their state).
   - On main: `CLAUDE.md` (loaded automatically), `buildspec.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`,
     `docs/rules/writing.md`, `docs/areas/README.md`.
3. **Take over the running helper.** One helper is working right now on PR #1357 (section 8):
   session_01JuCWRrPuK1an8jhabaXpg1. It was started by the old director and reports to it by `send_message`; the old director
   told it (08:50 UTC) that its report goes to whichever director messaged it last. Send it one message naming your session,
   and arm a watcher on `origin/claude/ban-test-hangup` for new pushes.
4. **Move the scheduled bloat sweeps to your session** (the old director's one-shot check-ins have all fired; the enabled
   "bc-kb auditor" routine is a different project of Eric's: leave it alone). Two routines are bound to the OLD director session:
   `trig_01RWBevNVB1yk5BTGv5FuMrH` (Mon 05:47 UTC) and `trig_017RWMXXFGjhaAWjaVR1UhmY` (Thu 17:47 UTC). Recreate both bound
   to your own session (same crons, same prompt: run a read-only auditor per `notes/briefs/brief-pipeline-audit.md`, write
   `notes/pipeline-audit-<date>.md` with a Trend table against the previous one, fix the quick wins, queue the rest, send
   Eric a short summary), then disable the old two so a second director never wakes. Next fire: Mon Dec 14 05:47 UTC.
5. **Re-arm the conversation log.** The private repo `ericmueller21k-gif/hunchessclaudetext` keeps Eric's messages and the
   director's replies word for word (`log/<date>.md`). The old director filled the gap on its way out (commit 0d479c0, Dec 11
   ~08:45 UTC): `log/` now runs to Eric's "take a look at the handoff file" message. **Read `log/2026-12-08.md` (after 16:43)
   through `log/2026-12-11.md` once**: they hold Eric's exact words for the Gravity Well sounds, the tower fixes and the
   Hidden Boss conversation. In your own container: `add_repo` it (push), clone it, re-add the UserPromptSubmit hook
   (`nohup sh <clone>/tools/save.sh >/dev/null 2>&1 &`) and run `tools/export.py --new` on your own transcript (never the
   full mode on an old day: it rewrites the day file). See RULES.md, "Remembering what Eric said".
6. **Set your session in the notes tools.** Every script in `notes/tools/` reads its paths and the director's session from
   one file, `notes/tools/env.sh` (Dec 11: the scripts used to hardcode the old container's scratchpad). Edit
   `DIRECTOR_SESSION` there to your own session id, commit and push; `REPO` and the scratch dir (`/tmp/claude-0/director`)
   work in any container.
7. **Check main and open PRs** (`gh api`, section 6) before starting anything, and read the newest main run's result.
8. **Say hello to Eric only if he is waiting on something.** Quiet by default (RULES.md, "Talking to Eric").

Your environment: start the director in the same cloud environment as the old one *(inferred from its session record:
env_01NJwcjLvjo3u6emgWPwiUpG)*. It carries the secrets the tools expect (never print them): `CLOUDFLARE_API_TOKEN`,
`CF_ACCESS_CLIENT_ID2` / `CF_ACCESS_CLIENT_SECRET2` (deploy checks through Cloudflare Access), `CF_READONLY_TOKEN`,
`BOSS_LINES_API_KEY` (API credits; only via `notes/tools/api-helper.sh`).

---

## 3. What HunChess is (today)

A web game (phone first, also good on a computer, light and dark) where players are scored by **how good their moves are,
judged by Stockfish**, not only by winning. It began as Eric's "battle royale chess" idea (Oct 2) and grew into a full game
with accounts, ranks, bosses, an open-world town and a shop. Pre-launch: the live site is behind Cloudflare Access, so
**only Eric plays it**. Eric has floated a release about 30 days out from Dec 2 *(not a firm date)*.

What a player finds (each has a page in `docs/areas/`, which is the truth for how it works now):

- **Crowd / 50 v 50** (`crowd.md`): 100 players on one board, two teams by team turns, the most popular move is played;
  pre-game votes by pawn push (format, speed); endings: team final, boss battle, duel. Ranked by default.
- **Squads** (`squads.md`): 8 squads of 4 in a bracket (Relay, Pairs, Pick and Block, Armageddon). Ranked by default.
- **Ranked 1 v 1** (`ranked.md`): classic chess with an on-board time-control vote, ranks, placements, a rank emblem and
  country flag by names, an "Elo approximation" in the ranks pop-up.
- **Boss battles / raids** (`bosses.md`, `god-king.md`): about 17 bosses, each a pixel-art character with a passive power,
  an ultimate, lines, sounds, a room and an intro. The God King is the players' side. Standing rule: every boss ults in
  every game, never past its cap. **The Hidden Boss** (working id `recluse`, admin only, the Crowd's boss final) is a
  tribute Eric has settled; his name stays out of the game; never raise likeness or legal concerns (RULES.md).
  **The Stranger** (id `stranger`): anime-style swordsman, fire and ice, unlocked by beating him in the tower; every tenth
  tower floor is his, with his Gravity Well on 20, 40, 60, 80 (#1351, Dec 11).
- **The Battle Tower** (`battle-tower.md`; that page's "designed, not built" row in the areas index is out of date): climb
  up to 99 floors against 1 to 3 bosses at once, solo or a party of 4. Tickets (100 at the start of a climb, 30 a floor, up
  to 40 with best moves), a shop run by a seal with items (Dice Block, Freeze, Crystal Ball, Extra Time...), and a fresh
  climb wipes tickets and items. Two bosses play 100 under the floor's line, three 200 under (#1350). Floors stay on the
  device at the 30-coin solo cap until there are real players (Eric, Dec 10).
- **Chess Town** (`town-square.md`, `world-engine.md`): the open world at /town: the street, boss homes (no two neighbors),
  rooms inside buildings, the tower lobby, bots, ranked tables. Since Dec 9 **everything in the town is drawn by one 3D
  world engine** on Three.js (`packages/app/src/world/`); no new 2D rooms (Eric, Dec 9). Loading rule: load everything
  behind the loading card first, never lag after it shows.
- **The shop, crates, the locker, items and rides** (`shop.md`): earned coins, crates with odds, riders, animated items.
- **Events** (`events.md`): the Weekly Cup (free Saturday Swiss).
- **Auto chess** (`autochess.md`): a demo against a bot.
- **Accounts** (`accounts.md`): Google and email codes; guests play bots; a ban locks the whole device.
- **Chat** (`chat.md`): quick chat, typed chat (opt-in), a filter.
- **Fair play / HunChess AntiCheat** (`fairplay.md`, `packages/anticheat`): signals from judged moves, the silent "engine
  pool", reviews; bans are in "review" mode until Eric turns them back on.
- **Payments** (`payments.md`): built without Stripe (coin packs, purchases, refunds, closed accounts); **not live**. Stripe
  is a TEST key only; going live needs Eric's business steps (ERIC-SETUP.md, "Still his").

---

## 4. Where everything is

### On main
| File | What it is |
| --- | --- |
| `CLAUDE.md` | The project's rules: language, lanes, CI, models and effort, working lean, delegates, layout and commands. |
| `buildspec.md` | The original brief. |
| `docs/areas/*.md` | One page per area, how it works today. A PR that changes an area updates its page (small edits; `caps.sh` refuses big growth without `LONG=1`). |
| `docs/decisions/YYYY-MM-DD-*.md` | Every decision since Oct 15, one file each, about 5-10 lines. Never append to `DECISIONS.md`. |
| `docs/history/` | Older decisions and area history, word for word. |
| `docs/rules/eric.md` | Eric's standing rules, each with the test that guards it. Editing a guard test needs Eric's OK. |
| `docs/rules/writing.md` | How player text is written. |
| `docs/internal/handbook.md` | Full internal handbook (every mode's rules and numbers). `npm run handbook:internal` rewrites it. |
| `.claude/LESSONS.md` | Lessons from slips; read before changing anything a player sees. |
| `.claude/agents/*.md` | Lane agents: characters, engine, fairplay, god-king, hub, item-builder, ops, ranked, social. |
| `packages/core/src/settings.ts` | Every tunable. |
| `ROADMAP.md`, `DEPLOY.md`, `TESTING.md` | The Oct roadmap (partly dated), hosting/deploy/kill switches/rollback, Eric's real-phone checks. |

### On this branch (`claude/director-notes`, never merged into main)
| File | State on Dec 11 |
| --- | --- |
| `notes/RULES.md` | **Current.** Every standing rule, newest at the end of each section. |
| `notes/STATUS.md` (3,400+ lines) | **Current but tangled.** The newest lines are at the **top** (prepended since early December; Dec 11 08:05 UTC first), and there is also a dated block at the **bottom** ("## Dec 10, late", running into Dec 11). Read the top ~70 lines and the bottom ~45. The middle is history. Pick one place for new entries and say so at the top. |
| `notes/ERIC-SETUP.md` | Current to Dec 4. |
| `notes/ASKS.md` | **Stale since Nov 28.** The rule (Nov 26) says every Eric ask lives here until live; it stopped being kept. See section 10. |
| `notes/SMALL.md` | Eric's small-changes list (Dec 2). **Don't bring these up unless he says "pull up my notes of small changes".** |
| `notes/CHANGELOG.md` | **Stale since Nov 2.** |
| `notes/briefs/*.md` | Every helper brief. `rules-common.md` is required reading in every brief. `brief-pipeline-audit.md` is the bloat sweep's brief. |
| `notes/pipeline-audit-*.md` | Twice-weekly bloat sweeps; the newest is `pipeline-audit-2026-12-10.md`. |
| `notes/tools/` | `env.sh` (paths and the director's session, read by the rest), `wait-ci.sh <full sha>`, `wait-version.sh <sha prefix>`, `ci-fail.sh <sha>`, `wait-any.sh`, `wait-pr.sh`, `wait-prs.sh`, `wait-main.sh`, `wait-review.sh`, `prep-pr.sh`, `caps.sh`, `preview.sh <branch>`, `api-helper.sh`, `recall.sh`, `flaky.sh`, `e2e-quick.sh`. Set your session in `env.sh` first (section 2). |
| `notes/assets/<job>/` | Stills and GIFs for Eric (never on main, never under docs/). |
| `notes/hidden-boss-today.md`, `launch-roadmap.md`, `launch-audit.md`, `town-engine-plan.md` | Overviews, useful context. |

---

## 5. Architecture and hosting

- npm workspaces, TypeScript. Packages: `core` (pure match logic and settings), `chess` (rules via chess.js, Stockfish over UCI,
  the opening library, the runner, the protocol, Squads' rules), `anticheat`, `sim` (bot sims and rating calibration),
  `app` (Vite + Preact web app; our own board; Stockfish in Web Workers; the world engine in `src/world/`), `server`
  (Cloudflare Worker + Durable Objects: lobbies, squads, parties, the API), `maia-worker` (Maia, AGPL, separate program).
  `e2e/` holds the Playwright specs; `e2e/areas.json` maps paths to the specs a PR runs.
- **Hosting:** Cloudflare, on Eric's account. Worker `chessroyale` (config `wrangler.jsonc` at the repo root), Durable
  Objects, D1, an engine server and a "residents" always-on host (DEPLOY.md). Deploys come from GitHub: every push to `main`
  builds and deploys to production. The "Workers Builds: chessroyale" check on PR branches fails by design; ignore it.
- **Cloudflare changes:** Eric's rule is to ask him before changing or deleting anything in his Cloudflare account.
- **Who can see it:** hunchess.com sits behind Cloudflare Access (Zero Trust), Eric only. Deploy checks use the service
  token headers (`wait-version.sh` reads `/version.json`).
- **Eric's preview copy:** `bash notes/tools/preview.sh <branch>` deploys a branch to its own Worker,
  https://chessroyale-preview.eric-mueller21k.workers.dev (guests, test switches on, its own D1 `hunchess-preview`).
  Eric tries risky changes there before merge. `?unlimited=1` gives unlimited dice in the tower (preview only).
- Staging env in `wrangler.jsonc` for load tests (never production).
- Mail on Microsoft 365; Resend for sign-in codes; Discord alerts via `ALERT_WEBHOOK`; an uptime check in GitHub Actions.
- The repo is **public** by Eric's choice until v1 (free CI minutes). Never a secret value in it, and never Eric's
  personal photos, address or phone.

---

## 6. Build, test, merge, deploy

```sh
npm ci
npm test                    # vitest (engine tests run real Stockfish)
npm run typecheck
npx wrangler dev            # app + API + Durable Objects at :8787
npx playwright test e2e/<spec>.ts   # one spec locally; the whole suite is CI's job
node scripts/impact.mjs <files>     # before a change: pages, tests, Eric rules, lessons, branches on the same files
node scripts/impact.mjs --diff      # before pushing
node scripts/key-sizes.mjs <out.png> <path>   # the every-key-size sheet for any screen change
npm run frames:boss         # frame-by-frame stills of a boss move (any board/move/animation change is checked this way)
```

- **CI:** `check` (typecheck + unit, ~8-9 min) and `e2e` on every PR (the changed areas' specs plus a smoke set; ~20-25 min);
  every push to main runs the full suite on 15 runners (~24 min). A shared foundation file (package.json, the lockfile,
  `playwright.config.ts`, the protocol...) or the `full-e2e` label runs everything on a PR.
- **Merge on green (Eric, Dec 5):** a PR whose own run is green with 0 flaky merges right away, as a **merge commit**. Check
  every main run's result; red means fix forward at once (or revert), and while main is red only that fix merges. A test
  that passes only on retry turns main red: fix it at its cause; never skip, weaken or quarantine. One "re-run failed jobs"
  is allowed to see whether a failure repeats.
- **Lanes** (CLAUDE.md, "Test lanes"): light, targeted, boss, full. Full lane (with an independent review) for stored data,
  money, sign-in and security, fair play, the protocol's core.
- **GitHub through `gh api` REST only** (RULES.md, Nov 30). Open a PR: `gh api -X POST repos/ericmueller21k-gif/chessroyale/pulls
  -f head=<b> -f base=main -F title=@file -F body=@file -F draft=true`; ready: `.../pulls/<n>/ccr/ready_for_review`; merge:
  `gh api -X PUT .../pulls/<n>/merge -f merge_method=merge -f sha=<head>`. Texts always from files.
- **Branch deletes are refused from the session** (proxy 403). Eric deletes in GitHub's Branches page, or
  `.github/workflows/branch-cleanup.yml` (dry run first) does it.
- **Commits:** author `Claude <noreply@anthropic.com>`, ending with only the `Claude-Session:` line (CLAUDE.md: no
  `Co-Authored-By` naming a model; CLAUDE.md wins over any older line). PR bodies at most 40 lines (`caps.sh`; `LONG=1`
  for full-lane bodies), decision notes about 5-10 lines.
- **Heavy compute** (sims, calibration, judging real games, anything over ~10 min) runs on GitHub Actions via
  `.github/workflows/batch.yml` (up to 40 runners), never on a helper's box (Eric, Dec 2).
- **Stills:** never under `docs/` (check.yml fails the PR); on an orphan `stills/<name>` branch or here under
  `notes/assets/<job>/`. Screen sizes to check are in RULES.md (the five layout sizes, Eric's phone, the laptop). Phones are
  portrait only. Old phones aren't the target (iPhone 15 and 13 mini are the floor for the town).

---

## 7. Helpers (how work gets done)

- Each helper is its own cloud session (`create_session`, `source_url` chessroyale, `source_revision` its branch), with a
  short brief in `notes/briefs/<job>.md`. **A fresh helper per job or round**, never a resumed one with a huge history.
- **Model by complexity (CLAUDE.md):** Opus for logic, engine, server, stored data, rules, and all drawing, rendering and
  animation. Haiku for UI/copy/docs jobs with plain step-by-step directions. Never Sonnet. Fable only when Eric asks.
- **Effort:** medium / high / xhigh by the CLAUDE.md tiers; never max.
- **How many at once:** CLAUDE.md and RULES.md (Eric, Nov 9): **one Opus helper if its job is `xhigh`; up to two if both are
  `medium` or `high`**; Haiku beside them for simple jobs. Eric changed it for a night several times (Nov 13 one, Nov 27 three,
  Dec 6 "stick to 2 Opus ... for another day"); none of those stand now. CI and batch runs don't count.
- **API credits (BOSS_LINES_API_KEY):** only when Eric asks. Every run is **Fable on medium with a $15 cap** (Eric, Dec 10),
  through `notes/tools/api-helper.sh`. State the cap and the running total before any paid run. On Dec 6 a run drained his
  balance; don't start API helpers unasked.
- **Every brief:** quotes Eric's own words (not a retelling); names `notes/briefs/rules-common.md` as required reading; says
  "PR body at most 40 lines"; carries the impact-map paragraph (RULES.md, "Every brief carries the impact map"); gives the
  exact branch command `git fetch origin main && git checkout -B <branch> origin/main`; says stills go to `stills/<name>`;
  says: write the PR body to `notes/pr-body-<job>.md` on claude/director-notes and report by send_message, never `.pr-body.md` or
  `.done` on the work branch (rules-common's Dec 3 hand-off; corrected Dec 11 after two briefs asked for both).
- **Helpers push and report; they don't open PRs or merge.** You open the PR, watch CI, merge.
- **Watching:** for every helper, at start: a background watcher on `notes/pr-body-<job>.md` appearing on claude/director-notes (their report also arrives by send_message)
  and a check-in in ~40 min. Before telling Eric a helper is still working, check its branch and session. A `.done` can be
  empty: check it exists. Before merging, read `git diff --stat origin/main...origin/<branch>`.
- Helpers never list processes, read the environment or auth files, print secrets, or call session tools (RULES.md,
  security section). Permission blocks are never routed around without Eric's OK.
- Archive a helper only by the id its `create_session` returned.
- Usage reset: the weekly usage resets **Fridays 03:00 UTC (Thursday 9 p.m. Central)**; next Dec 18.

---

## 8. Live now and in flight (Dec 11, ~08:40 UTC)

**Main is GREEN at 54b4bedd** (#1356; `check` and `e2e` both passed). *(Inferred: it is deployed, since main auto-deploys;
not checked with wait-version.sh for this handoff.)*

**One open PR: #1357** (draft; the old director's subscription dies with it: subscribe from your session), `claude/ban-test-hangup`: "e2e: the tests' own requests never reuse an idle connection".
- Why: main went red on Dec 11 by one retry of `fairplay.spec.ts:74` (the ban test): "socket hang up". Cause found: workerd
  closes idle keep-alive connections, and Playwright's Node-side agent reuses them. The PR sets `noIdleReuse()` in
  `playwright.config.ts` and removes a transport retry in `live-window.spec.ts:114`. Config is a shared foundation, so the
  full suite runs on it.
- Problem: on the PR's run, 14 of 15 shards were clean, but **`e2e/shop.spec.ts:2385` [phone] fails 4 of 4 on shard 3, only
  with this PR** (passes on main and locally). The locker's equip save is sent with `fetch(..., { keepalive: true })`
  (`packages/app/src/account.ts`), and the trace shows it never reached `page.route` (Playwright continues a frame-less
  request unrouted). Why the PR turns that on in CI is still open.
- **Helper running:** session_01JuCWRrPuK1an8jhabaXpg1 (Opus xhigh), brief `notes/briefs/1357-shop-keepalive.md`: prove why,
  fix the cause, never skip or quarantine, push to the same branch, update `docs/ideas/ban-test-hangup-pr.md`. It reports
  to the old director: redirect it to you (section 2, step 3).
- **Helper DONE (08:46 UTC), head 9327516fd, archived.** Cause proven: the app's service worker. Once it controls the page,
  Chromium shows a `keepalive` request to `page.route` only if routing was on before the worker took the page; the test turned
  routing off and on around a reload, and in CI the worker won that race because every Node-side connection cost 300 ms
  (localhost resolves to `::1` first; Playwright waits 300 ms before trying 127.0.0.1). Fixes: (1) ce593626 the locker tap test
  runs with `serviceWorkers: "block"` (checks unchanged); (2) 9327516fd `noIdleReuse` connects localhost straight to
  127.0.0.1 (0-2 ms per request). Proof and docs in `docs/ideas/ban-test-hangup-pr.md`. No checks changed.
- **Your call, from the helper:** this is the 6th time the service worker has slipped past `page.route` (Nov 1 ×2, Nov 2,
  Nov 20, Nov 28, Dec 11), each fixed one spec at a time. Blocking the worker by default in the e2e config would end the
  class ("fix the cause"), but stale-case tests are meant to run with the worker in charge (they'd opt in). Decide.
- Merge only on a fresh green with 0 flaky.

**Merged in the last few days (newest first):** #1356 town lost-context test · #1355 town-square.md split, world-engine.md
new · #1354 the Hidden Boss conversation in Eric's rewrite (ends "Then let's find out.") · #1353 main-red fix (Moo's words,
the Stranger's fade by clock) · #1352 `notes/` off main (prep-pr.sh now strips it) · #1351 the Stranger every tenth floor +
Gravity Well with the sounds Eric picked · #1350 tower multi-boss rating · #1349 tower: God King menu on phones, Dice Block
lands flat and casts boss moves, Freeze moment, one Dice Block held at a time (Eric: "yes merge the tower fixes") ·
#1348/#1346/#1345/#1339 flake and edge fixes · #1347 rooms' intros out of the shared loop · #1344 one path for every room ·
#1343 challenge loading card · #1342 every room on the world engine's GPU layer · #1341 tower lobby counters open on a tap
only, staff walls · #1340 the walkthrough comes before Daily Quests · #1338 Alfil caps (two Mammoth Slams, two Tusks tries,
then grayed) · #1335 tower tickets (100 at the start, a fresh climb wipes tickets and items, bought spots refill) · #1333
**the world engine: Chess Town on Three.js** (Eric: "just put it all live", Dec 8) · #1316-#1330 tower shop v2, the seal's
shop, bosses beside the board, Weekly Cup countdown.

---

## 9. Queue and follow-ups (not started unless noted)

From STATUS.md and the Dec 10 bloat sweep. Weigh each against usage; Eric's own asks first.

1. **#1357** (above): finish, merge, watch main.
2. **`frames:tower` script** (queued Dec 10): `npm run frames:tower -- <out> <bosses> [width]`, frame stills of a real tower
   floor from a Playwright spec on the real server (~1 h, no app code; `frames:boss` can't reach a floor).
3. **Match chunk main-thread task** (cause fix, not started): after a reload into a lobby, evaluating the match chunk (every
   boss's code) is one 0.3-0.5 s main-thread task (longer on CI). It caused flakes and is a phone hitch. Candidate: split or
   defer that evaluation.
4. **An 18 s main-thread stall on a town page on CI's phone project**, twice at the same step. Cause unknown.
5. **Town loading curtain levers** (H1 of the Dec 10 sweep, carried; Eric asked "splitting the shader?" on Dec 11 and was
   told to hold it unless the town feels slow on his phone: do it only if he says it does): town specs got +46-69% slower because the world
   engine's loading curtain adds ~1.5 s per entry (GPU upload, one shader compiled synchronously, first frames). Levers:
   split the shader, a smaller first upload, fewer warm frames.
6. **Rooms step 7:** delete the old 2D room code (after the one-path work, #1344/#1347).
7. **town-square.md size:** 1,689 lines after #1355; moving the chat parts to chat.md would bring it under ~1,200 (idea).
8. **Multi-page town specs hold idle towns by default** (SMALL.md): one helper in `e2e/helpers.ts`; the cause of several
   CI slowness failures Dec 7-8.
9. **Gravity Well leftovers:** the Stranger's line for it is a placeholder; no raid sim was run; the e2e can meet a well that
   moves nothing (no seed switch).
10. **Alfil follow-ups** (SMALL.md): a Tusks test in `alfil.test.ts`, "greyed" -> "grayed" in the decision note. Fold into
    the next Alfil or boss PR.
11. The launch list (`notes/launch-roadmap.md`, Nov 24): payments on Stripe, settings cleanup, legal pages, launch-day
    checklist and restore drill, sign-in hardening (Turnstile), load test, security headers, town camera clamp, fair-play
    trust gaps. Not scheduled; Eric decides when.

---

## 10. Waiting on Eric

Fresh (Dec 10-11):
- **Delete branch `claude/geometry-tolerances`** in GitHub's Branches page (the session can't). *(Possibly also old
  `claude/trailer-v2` and `stills/reel-music*` branches; check before asking.)*
- **Tower questions** (Dec 10): should figures on a shared floor react to every move, capture and check like a lone boss, or
  idle between casts? Unlock more tower items early?
- The Stranger's Gravity Well line (a placeholder for now).

Older, **unverified since late November** (ASKS.md stopped being kept after Nov 28; re-check each against main and STATUS
before raising it, and raise only what is still open, with its picture): Turf mockup, beta bots design decisions, burst
cheat detection, boss select, Boingo revisions, trailer v2 / song, the Settings look, the power-banner look (#1047), a guard
test OK (#978), the ledger backfill OK, payments (Access bypass, Stripe Tax, LLC details).

Eric's own to-dos (ERIC-SETUP.md, "Still his"): PO box and Google Voice, then amend the DMCA agent; business bank account;
Stripe for the LLC and a live $1.99 test buy before payments go live; the Cloudflare Access bypass for /terms, /privacy,
/refunds, /prices, /contact and the Stripe webhook; support@ mailbox (unconfirmed); a Cloudflare billing alert.

A good first job when usage allows: **rebuild ASKS.md** from STATUS.md (Nov 28 to Dec 11) and the log, so every ask Eric
made since then has a line with its state. That file is the cure for asks falling off across restarts (RULES.md, Nov 26).

---

## 11. Known bugs and intermittents (Dec 11)

- `shop.spec.ts:2385` fails on #1357 only (section 8).
- Fixed at their causes in the last days; watch that they stay gone: `fairplay.spec.ts:74` socket hang-up (#1357 is the
  fix), the Stranger's farewell fade and Moo's words (#1353), the town street's lost context (#1356), the party reload
  (#1348), the town arrows (#1346), the God King sword (#1339).
- The 18 s town stall on CI phone and the match-chunk hitch (section 9).
- From SMALL.md (Eric's, don't raise unprompted): a one-frame glitch at the turn of Ginger's shop stairs (Eric: don't do
  anything yet); a possible tower glitch sweep.
- Unit test time on CI swings by runner (not code; Dec 10 bloat sweep).

---

## 12. Recent decisions and why

- **Merge on the PR's own green** (Dec 5): one main run covers a batch; fix red forward at once.
- **Everything online is ranked by default** (Dec 5).
- **New accounts meet new accounts first** (Dec 2): stays.
- **One engine for the whole open world** (Dec 9): street, every room, anything future, all on `packages/app/src/world/`.
  Buildings work one way; the tower differs only as a return point.
- **Load first, then show:** never lag after a loading screen lifts; a longer load is fine.
- **Tower** (Dec 8-10): a fresh climb is a fresh climb (tickets and items to 0); counters open only on a tap; staff walls;
  one Dice Block held at a time; floors stay on the device at the 30-coin solo cap; two bosses -100, three -200.
- **API runs: $15 cap, Fable on medium** (Dec 10).
- **Notes never on main** (Dec 11): prep-pr.sh strips `notes/`.
- **No lawyer, ever** (Nov 24) and **legal calls are ours** (Nov 30): decide and write the reasoning down.
- **Ban = hard ban on the whole device.**

The full list of standing rules is RULES.md; the ones with guard tests are in `docs/rules/eric.md`.

---

## 13. How Eric likes to work (the short version)

- **Use the names Eric uses, never our code's.** On Dec 11 Eric asked "wtf is the recluse? ive never used that word": in chat
  it's **the Hidden Boss**, never "Recluse"; the same goes for any internal id (`stranger`, `recluse`, branch names). Explain
  in plain words what a PR or a check does for him; he doesn't read the code.
- **Before asking him to approve anything, say what it is in one plain line.** ("Ship it for what?" Dec 11: he couldn't tell
  which PR a "ship it" referred to.)

- **Quiet by default.** Write only when he asked something, a decision is his, or a batch he's waiting on is done. Short.
  Times in Central. American English. A question about anything on screen goes with its picture.
- **Write down what he says the same turn** (RULES.md): his accounts and paperwork in ERIC-SETUP.md, asks in ASKS.md, small
  changes in SMALL.md, rules in RULES.md. Check the notes before answering anything about the past.
- **Do what he asked, at the scope he asked.** Quote his words in briefs. Don't widen without asking. When he names the
  fix, build it. A question to him never parks his ask: pick the option closest to his words, build it, and say how to
  reverse it.
- **Check it yourself before he sees it:** every screen change at the RULES.md sizes, against his words, on his exact path.
- **Build to live:** pre-launch, finished work goes straight to live; mockups only where the look is new.
- **Fix the cause, not add a checker; run lean:** cleanup and process improvements are standing work.
- Money is his: no paid service or raised cap without asking, with an estimate. Card details only go into Cloudflare's own
  page. Never ask him to paste a token in chat.

---

## 14. What this handoff could not confirm

- Whether the deploy of 54b4bedd is live (not checked here).
- The exact current helper cap (section 7).
- Which of ASKS.md's November "waiting on Eric" items are still open (section 10).
- Any background watchers or one-shot check-ins the old director had in its own container die with it.

## 15. Suggested next steps

1. The first-hour checklist (section 2), especially redirecting the #1357 helper and moving the two bloat-sweep routines.
2. Get #1357 green and merged; watch main.
3. Rebuild ASKS.md from Nov 28 to Dec 11, then ask Eric in one message about the items still waiting on him.
4. Pick the next job from section 9 with Eric's priorities first (the tower questions, `frames:tower`, then the match-chunk
   cause fix).
5. Keep this file current: update sections 8-11 whenever the state changes in a way the next director would need, and
   start a new director chat before the context gets big. This file is what makes that cheap.

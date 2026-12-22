# Improvement hunt: fair play, and unused code and art (Dec 22)

Read and measured on main `996c5fd5` (local machine only, nothing live). The server files named here are the same on main `0af32cb7`.
Ten findings, best first. One more fair-play finding went to the director by message and isn't here.

**What was known:** nothing in the notes or `docs/` names findings 1 to 6. The time limit on `recountDeep` (7) was planned, with "remove it later"
in its comment, and it's still there. An earlier pass (`notes/briefs/app-audit-fixes.md`) removed unused CSS classes; finding 8 is what is in the
build today. Eric keeps the deep check's daily budget as a spending decision (`notes/briefs/fix-fable-b2.md`), so finding 2's first fix leaves it alone.

**How the numbers were got:** the scripts are at the end of this file. Save each under any folder outside the repo, change
`/home/user/chessroyale` if your copy is elsewhere, and run `NODE_NO_WARNINGS=1 <repo>/node_modules/.bin/tsx <script>`. Each takes about a
minute or less.

| # | What | Now | After | Kind |
|---|---|---|---|---|
| 1 | The residents' host reads every ranked 1 v 1 game ever played, twice every 30 s | 50,001 rows a poll at 50,000 games | 3 | measured |
| 2 | An honest player in the crowd's pool can wait without end for the look that frees them | not freed in 60 days with one other pooled player | day 13 with two others | simulated on the real code |
| 3 | One failure in the crowd's deep check cancels the jobs after it | 1 v 1 settling and points back skipped that run | they run | reproduced and read |
| 4 | Looking up a match's reports reads every report | 5,000 rows at 5,000 reports | about 2 | measured; the after is an estimate |
| 5 | One position the engine never answers stops the deep check for everyone | 20 of 20 runs spent on it, 0 matches read | the rest are read | reproduced |
| 6 | The same old evidence is logged after every quiet match | 25 copies in 10 days | 1 | measured |
| 7 | A finished catch-up still runs every 15 minutes | 96 reads a day, about 35 lines of code | 0 | read |
| 8 | CSS for screens that are gone | 13.9 KB, 2.7 KB gzipped, nearly all in the first load | 0 | measured |
| 9 | Five settings that change nothing | 5 | 0 | proven by search |
| 10 | Thirteen home and common words nothing shows, in six languages | 3.3 KB | 0 | proven by search |

## 1. The residents' host reads the whole table of ranked 1 v 1 games on every idle poll

- **Where:** `packages/server/src/fairplay-duel.ts:442` (the late scan in `residentsJudgeList`) and `:944-950` (the first query in `residentsDeepList`).
- **What:** both ask for games with `server_wait > 0`, sorted by when they ended. An index holds exactly those games
  (`ranked_1v1_games_wait`, `ranked-schema.ts:113`), but SQLite picks the index by end time to save a sort, so it walks every game.
  Old games are slimmed after 30 days and never deleted, so this grows for good.
- **Now:** with nothing waiting, 5,001 rows for each list at 5,000 games and 50,001 for each at 50,000. The third list
  (`residentsHumanList`) reads 1. The host asks again every 30 s when idle (`scripts/residents/judge.ts:23`, `human.ts:29`). With one judge loop
  and one human loop, that is about 288 million rows a day at 50,000 games, or 8.6 billion a month. Cloudflare's paid plan includes 25 billion.
  The number of loops is an assumption: one of each on a `standard-2` host.
- **After (measured):** 3 rows for each list with nothing waiting. With two games waiting, 5 for the judge list and 5,059 for the deep list
  (nearly all of the 5,059 is finding 4).
- **Smallest fix:** name the index in both queries: `FROM ranked_1v1_games INDEXED BY ranked_1v1_games_wait` (and `ranked_1v1_games g INDEXED BY …`).
  `fairplay.ts` already does this for `fairplay_cases_status`.
- **Risk:** low. The rows and their order are the same. A query that names an index fails if the index is missing, so check that the schema step always runs first.
- **What a player notices:** nothing. It is cost and database time.
- **Repeat:** `lists.mts <empty folder> 50000 5000` (rows read come from a real local D1). For the after, put the `INDEXED BY` in the two queries and run it again.

## 2. An honest player in the crowd's pool can wait without end for the look that frees them

- **Where:** `packages/server/src/fairplay-deep.ts:128` (the order), `packages/core/src/settings.ts:7427` (`deep.dailySearches` 500) and `:7253`
  (`release.lookAt` 20), `packages/server/src/fairplay.ts:1137` (`crowdPoolAct`).
- **What:** a pooled player is looked at once, when each of their **first** 20 pool matches has been deep-checked. The deep check takes the
  **newest** matches first, and its day has room for about five matches in the whole game: a match with 20 counted moves needs about 99 searches
  (35.9 legal moves on average, 4.93 searches a position). When more matches arrive than it can read, the first ones are never reached.
- **Now (the real queue, budget and schedule; four matches a day each, 20 counted moves):**

  | Others in the pool | First 20 all read |
  |---|---|
  | 0 | day 6 |
  | 1 | not in 60 days (10 of 20 read) |
  | 2 | not in 60 days (5 of 20) |
  | 4 | not in 60 days (2 of 20) |

- **After:** with two others, day 13 with only the order changed. With 2,000 searches a day and 100 a run instead, day 6.
- **Smallest fix:** oldest first for pooled players: `… CASE WHEN c.status = 'pool' THEN m.played_at END, m.played_at DESC LIMIT 50`. It costs nothing
  more. A bigger budget is Eric's call, because it costs money.
- **Risk:** medium, because this is fair play's queue. Cases in review keep their place at the front. Pooled and watched players share the next place, and the
  new order puts watched players' matches ahead of pooled ones there (SQLite sorts empty values first), so the author should choose that on purpose. A large
  pool still outgrows 500 searches a day.
- **What a player notices:** an honest player held by mistake goes back to normal matchmaking in days. Today they may never go back.
- **Repeat:** `queue.mts <others>` with 0, 1, 2 and 4. The engine in it answers with the scores saved in `packages/sim/data/fairplay-bank.json.gz`, so it shows
  the queue's timing and not who would be freed. For the after, change the order in the query, or the two settings, and run it with 2.

## 3. One failure in the crowd's deep check cancels the jobs after it

- **Where:** `packages/server/src/index.ts:243-259`, and `packages/server/src/fairplay-deep.ts:189`.
- **What:** every job in the 15-minute schedule catches its own errors except two steps: `withSecrets(rawEnv)` (line 243) and `deepCheckRun` (line 248).
  If either fails, that run skips ranked 1 v 1 settling (`duelRun`) and Rank Protection's points back (`payPointsBackNow`). The comment above the
  schedule (line 145) says one job never stops the next. Inside `deepCheckRun`, one player's error also ends the run for everyone.
- **Now (reproduced):** with three pooled players and a database error on the second, the run threw. The first player's match was already marked as read,
  but their level was never worked out again, and the third player's match wasn't reached. If the error repeats, so does the skip.
- **After:** the later jobs always run, and one player's error costs only that player.
- **Smallest fix:** `.catch(failed("fairplay-deep"))` on `deepCheckRun`, and a catch around each player in the last loop, as `bossGuardRun` does. Neither later job uses
  what `withSecrets` returns, so a catch around it and the two deep steps together is enough.
- **Risk:** low.
- **What a player notices:** in a bad stretch, late 1 v 1 checks and late points back. No sign that it has happened: I didn't look at any live log.
- **Repeat:** `stuck.mts`, part E, for `deepCheckRun`. The skipped jobs are from reading `index.ts`.

## 4. Looking up a match's reports reads every report

- **Where:** `packages/server/src/fairplay-duel.ts:888` (`SELECT DISTINCT target, match FROM reports WHERE match IN (…)`).
- **What:** `reports` has indexes by reporter, target and reason (`accounts.ts:231-233`, `fairplay-schema.ts:52`), and none by match.
- **Now:** 5,000 rows for 5,000 reports, each time the deep list has a side waiting, and again as ranked games between people settle.
- **After:** about as many rows as those games have reports, usually none to two (an estimate, not measured).
- **Smallest fix:** `CREATE INDEX IF NOT EXISTS reports_match ON reports (match) WHERE match IS NOT NULL`. Without a new index, adding `AND target IN (…)` for the
  games' own players would use `reports_target`.
- **Risk:** low, but a new index touches stored data, so CLAUDE.md puts it in the full lane. The second fix doesn't.
- **What a player notices:** nothing.
- **Repeat:** `lists.mts <empty folder> 50000 5000`, the last line's second query.

## 5. One position the engine never answers stops the deep check for everyone

- **Where:** `packages/server/src/fairplay-deep.ts:172-176` and `:187`.
- **What:** when a search gets no answer, the run ends, which is right when the engine server is down. But the same match is first again next time, and nothing counts
  the tries. Ranked 1 v 1's deep check gives up on a side after three (`failTries`). Positions Stockfish refuses are already passed over; this is any other
  position that fails every time, such as one that always runs past the 20 s limit.
- **Now (reproduced):** 20 runs, 20 searches, all on the same position, and none of the three waiting matches read.
- **After:** the others are read, and that match is given up on after three tries.
- **Smallest fix:** count failed tries on the match, and pass it over after three. A search that fails on a different match in the same run would still mean the server is down.
- **Risk:** low to medium: an outage must not use up a match's tries.
- **What a player notices:** nothing directly; pooled players' release waits longer. I found no real position that does this, so it's a guard and not a bug seen happening.
- **Repeat:** `stuck.mts`, part F.

## 6. The same old evidence is logged after every quiet match

- **Where:** `packages/server/src/fairplay.ts:1080` (`actOn`) and `:689` (`raiseCase`).
- **What:** after each match the level is worked out over the last 30 days. If the player is still at watch or review, a "note" is written and the case's `updated_at` moves,
  even when the new match added nothing. The deep check does it again.
- **Now:** one match over the line and then nine that scored 0 wrote 29 log lines in 10 days, 25 of them the same sentence. A watch closes after 30 days with nothing new, and
  each repeat starts those days again, so an honest player who keeps playing can stay watched for up to about 60 days (worked out from the code, not run).
- **After:** one line for each new piece of evidence, and the 30 days count from the last one.
- **Smallest fix:** in `actOn`, do nothing when the case is already at that level and its last detection line has the same reason. Ranked 1 v 1 (`duelRelevel`) already adds no
  line in that case.
- **Risk:** medium: watches would close sooner, so the fair-play owner should confirm that the 30 days were meant to count from the evidence.
- **What a player notices:** nothing. The person reviewing sees a short log.
- **Repeat:** `notes.mts`.

## 7. A finished catch-up still runs every 15 minutes

- **Where:** `packages/server/src/fairplay-deep.ts:228-265` (`RECOUNT_BEFORE`, `recountDeep`), called at `packages/server/src/index.ts:245`.
- **What:** it only works on matches played before Nov 15, and a level only reads the last 30 days (`levels.windowDays`). Since Dec 15 it can't change any level.
- **Now:** 96 reads a day and about 35 lines. **After:** none.
- **Smallest fix:** remove both, their test and the lines in `docs/areas/fairplay.md:332`, as the comment above the function asks.
- **Risk:** low. First check that the live log shows no "fairplay-recount" error and nothing left to catch up; I can't see it.
- **What a player notices:** nothing.

## 8. CSS for screens that are gone

- **Where:** `packages/app/src/styles.css` (for example `.account-chip` 4346, `.profile-stats` 4438, `.gk-menu` 6496, `.present-stage` 10026, `.xp-box` 30968) and
  `.town-shop-name` in `packages/app/src/town/town.css`.
- **What:** 82 class names that no script in the build and no source file writes, whole or built up from parts. 147 rules and 3 animations are reached only through them.
- **Now:** 13,684 bytes in `index-*.css` (717,642 to 703,958; gzipped 139,824 to 137,187), which every visitor downloads and parses, and 169 bytes in `town-*.css`.
- **After:** none of it.
- **Smallest fix:** remove these classes' rules. All but the last are in `styles.css`:
  `logo-crown`, `hud-more`, `zone-badge`, `ko-line`, `st-rank`, `duel-player`, `duel-clock`, `duel-result`, `lobby-actions`, `join-row`, `code-input`,
  `streak-note`, `btn-powerup`, `replay-tag`, `stat-tiles`, `stat-tile`, `stat-value`, `stat-label`, `move-clock`, `small-pick`, `poll-extras`,
  `extras-sep`, `account-chip`, `account-icon`, `account-name`, `account-cta`, `profile-icon-edit`, `profile-name`, `profile-tabs`, `profile-stats`,
  `profile-stat`, `recent-place`, `profile-actions`, `online-locked`, `legal-other`, `finding-count`, `finding-bar`, `king-call`, `king-calls`, `gk-
  menu-backdrop`, `gk-menu`, `gk-menu-title`, `gk-menu-note`, `gk-menu-item`, `br-tag`, `br-bar`, `brilliant-text`, `brilliant-names`, `crate-stock`,
  `spin-track`, `spin-marker`, `present-stage`, `present-stage-art`, `fd-ring`, `fd-top-right`, `fd-top-face`, `rd-card-go`, `fd-rules`, `fd-playing`,
  `fd-playing-mode`, `xp-box`, `xp-compact`, `xp-top`, `xp-gain`, `xp-level`, `xp-name`, `xp-none`, `xp-wait`, `xp-bar`, `xp-fill`, `xp-pop`, `xp-
  popping`, `xp-parts`, `xp-part`, `xp-why`, `lp-sheet`, `lp-icon-sheet`, `lp-icon-row`, `lp-icon-opt`, `lp-emblem`, `lp-lead`, `town-shop-name`.
- **Risk:** low. Two are still named by tests or tools: `fd-ring` (`e2e/home-layout.spec.ts:603`, `:905` and others, some checking that there are none) and `lp-icon-sheet`
  (`scripts/reel/landing-slides.ts:491`, which waits for it and so can't work today).
- **Left out on purpose:** classes named by code that a switch turns off (`eval-white`, `gk-epilogue`, `fd-party-note` and others), and the tower screen's.
- **What a player notices:** nothing.
- **Repeat:** `npm run build`, then `node css.mjs`. To check one: `grep -rnwE "<class>" packages/*/src --include=*.ts --include=*.tsx`.

## 9. Five settings that change nothing

- **Where:** `packages/core/src/settings.ts`: `RESULT_TALK.bossHoldMs` (3955), `XP.levelUpMs` (6840), `XP.rewardToastMs` (6865), `QUESTS.rerollsPerDaily` (7121) and
  `MATCH_CHALLENGES`' `introFoldMs` (9102, its type 9129).
- **What:** no code reads them; only comments name them. Someone who changes one of these numbers sees no change in the game. For example, a daily quest has one reroll because of how
  `packages/server/src/quests.ts` is written, whatever `rerollsPerDaily` says.
- **Now:** five, about 100 bytes shipped (an estimate). **After:** none.
- **Smallest fix:** remove the five and the comments that name them, or connect the ones Eric may want to tune.
- **Risk:** low. **What a player notices:** nothing.
- **Repeat:** `grep -rnwE "bossHoldMs|levelUpMs|rewardToastMs|rerollsPerDaily|introFoldMs" packages scripts e2e --include=*.ts --include=*.tsx --include=*.mjs --exclude-dir=node_modules --exclude-dir=dist`.

## 10. Thirteen words nothing shows, in six languages

- **Where:** `packages/app/src/i18n/*.json`: `common.back`, `common.tryAgain`, `common.soon`, `home.viewProfile`, `home.randomBoss`, `home.randomBossSub`, `home.bossBattle`,
  `home.autoChess`, `home.events`, `home.chessTown`, `home.loadingEngine`, `home.lobbiesNeedAccount`, `home.keepSearching`.
- **What:** no code, test or script asks for these keys, and no code builds a key from parts that could match them.
- **Now:** 3,278 bytes over the six files. A visitor downloads the English and at most one more. **After:** none.
- **Smallest fix:** remove them from all six files. If the next languages PR is about to use some (`common.back`, for example), leave those.
- **Risk:** low. **What a player notices:** nothing.
- **Repeat:** `grep -rnE "(common\.(back|tryAgain|soon)|home\.(viewProfile|randomBoss|bossBattle|autoChess|events|chessTown|loadingEngine|lobbiesNeedAccount|keepSearching))" packages/*/src packages/app/test e2e --include=*.ts --include=*.tsx`.

## Looked at, and not findings

- **`packages/app/src/screens/Tower.tsx`** (11 KB of source) is opened by nothing, but Eric asked to keep it (Nov 19). No script of it ships; about 2.6 KB of its CSS does.
- **Shop rooms' art:** the exports look unused by name, but each piece is placed by its room's layout, so it's in use.
- **Pictures, music, sounds and landing videos:** every shipped file is named or built from a name in the code. That covers all 60 landing files (18.9 MB): five
  slides, two themes, two shapes, three formats.
- **Preview pages:** only `chandy-preview` (6.8 KB, in its own file) ships.
- **Squads' missing scores** (5.9% of picks): I saw no honest player flagged by it.
- **Champions, their shop and the capsule, and PR #1612's re-check** were left out, as asked.

## Could be cleaner, with no number that matters

- `fairplay-deep.ts:35-59`: the budget's `key` and `cap`, and `searchPosition`'s `budget`, were for ranked 1 v 1's deep check, which now runs on the residents' host.
- `FAIRPLAY.signals.hardSlope` (`settings.ts:7478`) and `honestFindChance` (`packages/anticheat/src/fairplay.ts:139`): kept for a report's comparison only.
- `CROWD_PRE_REWORK` (`settings.ts:1325`): only tests read it.

## The scripts

### lists.mts (1 and 4)

```ts
// Rows read by the residents' lists on a real local D1 (miniflare), by the number of finished ranked games kept.
import { getPlatformProxy } from "/home/user/chessroyale/node_modules/wrangler/wrangler-dist/cli.js";
import { writeFileSync } from "node:fs";
import { ensureSchema } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import * as D from "/home/user/chessroyale/packages/server/src/fairplay-duel.ts";
writeFileSync(process.argv[2]! + "/wrangler.json", JSON.stringify({ name: "m", compatibility_date: "2025-09-01", d1_databases: [{ binding: "DB", database_name: "m", database_id: "m" }] }));
const p: any = await getPlatformProxy({ configPath: process.argv[2]! + "/wrangler.json", persist: false, remoteBindings: false } as never);
const db = p.env.DB; let rows = 0, qs: any[] = [];
const run = async (q: string, a: any[]) => { const r = await db.prepare(q).bind(...a).all(); rows += r.meta.rows_read; qs.push([r.meta.rows_read, q.replace(/\s+/g, " ").slice(0, 90)]); return r.results; };
const sql: any = { run: async (q: string, ...a: any[]) => void (await run(q, a)), first: async (q: string, ...a: any[]) => (await run(q, a))[0] ?? null, all: (q: string, ...a: any[]) => run(q, a), batch: async (s: any[]) => { for (const x of s) await run(x.sql, x.params); } };
await ensureSchema(sql, db);
const N = Number(process.argv[3] ?? 50000), R = Number(process.argv[4] ?? 5000);
await run("WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM n WHERE i<999) INSERT INTO users (id,name,created_at,last_seen) SELECT 'u'||i,'u'||i,1,1 FROM n", []);
const now = Date.now();
for (let k = 0; k < N; k += 10000) await run(`WITH RECURSIVE n(i) AS (SELECT ${k} UNION ALL SELECT i+1 FROM n WHERE i<${Math.min(N, k + 10000) - 1}) INSERT INTO ranked_1v1_games (id,white_id,black_id,control,result,reason,moves,times,started_at,ended_at,nonce,pre,fair_at,checked) SELECT 'G'||i,'u'||(i%1000),'u'||((i*7+1)%1000),'3+2','1-0','mate','e2e4 e7e5','1,1',${now}-i*60000-1,${now}-i*60000,'n','{}',1,'{}' FROM n`, []);
await run(`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM n WHERE i<${R - 1}) INSERT INTO reports (reporter,target,reason,at,match) SELECT 'u'||(i%1000),'u'||(i%997),'Cheating',1,'M'||i FROM n`, []);
for (const w of [0, 1]) {
  if (w) await run(`UPDATE ranked_1v1_games SET server_wait = 3, checked = '{"w":{"done":true,"src":"devices","want":"a new or fast-rising account","t":2,"L":1500,"at":1,"m":[]}}' WHERE id IN ('G5','G9')`, []);
  for (const [name, f] of [["judge list", () => D.residentsJudgeList(sql, 5, now)], ["human list", () => D.residentsHumanList(sql, 3)], ["deep list", () => D.residentsDeepList(sql, 1, now)]] as const) { rows = 0; qs = []; const t = performance.now(); await f(); console.log(`games ${N}, reports ${R}, waiting ${w ? 2 : 0}: ${name}: ${rows} rows read, ${(performance.now() - t).toFixed(0)} ms;`, qs.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x.join(" ")).join(" || ")); }
}
await p.dispose(); process.exit(0);
```

### queue.mts (2)

```ts
// How long the crowd's deep re-check takes to read a pooled player's first 20 pool matches, with the real deepCheckRun, its real budget and schedule.
import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
import { memoryDb } from "/home/user/chessroyale/packages/server/test/memory-db.ts";
import { ensureSchema } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import { deepCheckRun } from "/home/user/chessroyale/packages/server/src/fairplay-deep.ts";
import { recordFairPlay, setCase, caseOf } from "/home/user/chessroyale/packages/server/src/fairplay.ts";
import { legalMoves } from "/home/user/chessroyale/packages/chess/src/index.ts";
const bank = JSON.parse(gunzipSync(readFileSync("/home/user/chessroyale/packages/sim/data/fairplay-bank.json.gz")).toString()) as any;
const games = Array.isArray(bank) ? bank : bank.games;
const all = games.flatMap((g: any) => g.positions).filter((p: any) => p.ply >= 8 && p.legal > 1 && p.top?.length > 1);
const legal = all.map((p: any) => p.legal); console.log("bank positions past the book", all.length, "mean legal", (legal.reduce((a: number, b: number) => a + b, 0) / legal.length).toFixed(1), "mean searches a position", (legal.reduce((a: number, b: number) => a + Math.ceil(b / 8), 0) / legal.length).toFixed(2));
const PER = Number(process.argv[3] ?? 20);
const tops = new Map<string, Map<string, number>>(all.map((p: any) => [p.fen, new Map(p.top)]));
let at = 0;
const match = () => Array.from({ length: PER }, () => { let p: any; do p = all[(at += 7) % all.length]; while (!(p.top[0][1] > 0.05 && p.top[0][1] < 0.95)); const r = (Math.imul(at, 2654435761) >>> 0) / 2 ** 32; const ix = r < 0.4 ? 0 : r < 0.6 ? 1 : r < 0.75 ? 2 : p.top.length - 1; const mv = p.top[Math.min(ix, p.top.length - 1)][0]; const ls = (p.top[0][1] - p.top[Math.min(ix, p.top.length - 1)][1]) * 100;
  return { ply: p.ply, fen: p.fen, move: mv, best: p.top[0][0], loss: ls, bestExp: p.top[0][1], near: 2, gap: 3, crowd: 40, crowdFound: 20, thinkMs: 6000, away: 0, legal: p.legal, top: p.top.map((x: any) => x[0]) }; });
const { db, sql } = memoryDb(); await ensureSchema(sql, {} as never);
const DAY = 86_400_000; const T0 = Date.UTC(2026, 11, 1);
const others = Number(process.argv[2] ?? 0);
const mk = (id: string) => db.exec(`INSERT INTO users (id,name,email,created_at,last_seen) VALUES ('${id}','${id}','${id}@x.y',1,1)`);
mk("honest"); for (let i = 0; i < others; i++) mk("w" + i);
await setCase(sql, "honest", "pool", "detection", "t", T0, null, "crowd");
for (let i = 0; i < others; i++) await setCase(sql, "w" + i, "pool", "detection", "t", T0, null, "crowd");
let searches = 0; const seen = new Map<string, number[]>();
const search = async (_f: string, moves: readonly string[]) => { searches++; const tp = tops.get(_f)!; return moves.map((m) => ({ move: m, expected: tp.get(m) ?? Math.max(0, Math.min(...tp.values()) - 0.02) })); };
let released: number | null = null; let day20: number | null = null; const log = console.log; console.log = () => {};
for (let d = 0; d < 60 && released === null; d++) {
  for (let k = 0; k < 4; k++) { const t = T0 + d * DAY + (12 + k * 2) * 3_600_000; await recordFairPlay(sql, "honest", { lobby: `H${d}${k}`, mode: "crowd", moves: match() as never }, t); }
  for (let i = 0; i < others; i++) for (let k = 0; k < 4; k++) await recordFairPlay(sql, "w" + i, { lobby: `W${i}${d}${k}`, mode: "crowd", moves: match() as never }, T0 + d * DAY + (13 + k * 2) * 3_600_000);
  for (let q = 0; q < 96; q++) await deepCheckRun(sql, search, T0 + (d + 1) * DAY + q * 900_000 - 0);
  const f = db.prepare("SELECT deep_done FROM fairplay_matches WHERE user_id='honest' AND played_at>? ORDER BY played_at,id LIMIT 20").all(T0) as any[];
  if (f.length === 20 && f.every(r => r.deep_done === 1) && day20 === null) day20 = d + 2;
  if ((await caseOf(sql, "honest"))!.status !== "pool" || day20 !== null) released = d + 2;
}
console.log = log;
const q = db.prepare("SELECT user_id='honest' AS h, COUNT(*) n, SUM(deep_done=1) done, SUM(deep_queued=1) queued FROM fairplay_matches GROUP BY h").all();
const f = db.prepare("SELECT SUM(deep_done=1) d FROM (SELECT deep_done FROM fairplay_matches WHERE user_id='honest' ORDER BY played_at,id LIMIT 20)").get();
console.log({ status: (await caseOf(sql, 'honest'))!.status, others, countedPerMatch: PER, searchesTotal: searches, first20ReadByDay: day20, first20Done: (f as any).d, rows: JSON.stringify(q) });
```

### stuck.mts (3 and 5)

```ts
import { memoryDb } from "/home/user/chessroyale/packages/server/test/memory-db.ts"; import { ensureSchema } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import { deepCheckRun } from "/home/user/chessroyale/packages/server/src/fairplay-deep.ts"; import { recordFairPlay, setCase } from "/home/user/chessroyale/packages/server/src/fairplay.ts";
const F=["r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3","r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"]; const MV=["f1b5","d2d3"];
const mk=(fens:number[])=>Array.from({length:8},(_,i)=>{const k=fens[i%fens.length]!;return {ply:10+i,fen:F[k],move:MV[k],best:MV[k],loss:0,bestExp:.5,near:2,gap:3,crowd:40,crowdFound:20,thinkMs:6000,away:0,legal:30,top:[MV[k],"b1c3"]};});
const { db, sql } = memoryDb(); await ensureSchema(sql, {} as never); const T=Date.UTC(2026,11,1,4), D=864e5;
for(const u of ["a","b","c"]) {db.exec(`INSERT INTO users (id,name,email,created_at,last_seen) VALUES ('${u}','${u}','${u}@x.y',1,1)`); await setCase(sql,u,"pool","detection","t",T-D,null,"crowd");}
const log=console.log; console.log=()=>{}; for(const [u,k,t] of [["a",1,3],["b",0,2],["c",0,1]] as const) await recordFairPlay(sql,u,{lobby:"L"+u,mode:"crowd",moves:mk([k]) as never},T-D+t*36e5); console.log=log;
let asked=0,bad=0; const search=async(f:string,ms:readonly string[])=>{asked++; if(f===F[1]){bad++;return null;} return ms.map((m,i)=>({move:m,expected:.5-i*.01}));};
for(let r=0;r<20;r++) await deepCheckRun(sql,search as never,T+D*Math.floor(r/10)+r%10*9e5,{});
console.log("F: after 20 runs with one position never answered:",{asked,ofThemTheBadOne:bad},db.prepare("SELECT user_id,deep_done,deep_queued FROM fairplay_matches ORDER BY played_at DESC").all());
// E: one player's re-level fails
let boom=true; const bsql={...sql,all:async(q:string,...a:unknown[])=>{ if(boom&&/fairplay_matches/.test(q)&&!/deep_queued = 1/.test(q)&&a.includes("b")) throw new Error("boom"); return (sql as any).all(q,...a);}} as never;
const good=async(_:string,ms:readonly string[])=>ms.map((m,i)=>({move:m,expected:.5-i*.01}));
try{ await deepCheckRun(bsql,good as never,T+2*D,{perRun:400}); console.log("no throw"); }catch(e){ console.log("E: the run threw:",String(e)); }
console.log(db.prepare("SELECT user_id,deep_done,deep_queued FROM fairplay_matches ORDER BY played_at DESC").all());
```

### notes.mts (6)

```ts
// How many log lines one watched player's matches write: the match itself, then the deep re-check's relevel.
import { memoryDb } from "/home/user/chessroyale/packages/server/test/memory-db.ts";
import { ensureSchema } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import { deepCheckRun } from "/home/user/chessroyale/packages/server/src/fairplay-deep.ts";
import { recordFairPlay, caseOf } from "/home/user/chessroyale/packages/server/src/fairplay.ts";
const { db, sql } = memoryDb(); await ensureSchema(sql, {} as never);
db.exec("INSERT INTO users (id,name,email,created_at,last_seen) VALUES ('p','p','p@x.y',1,1)");
const T0 = Date.UTC(2026, 11, 1, 12), DAY = 86_400_000;
const fens = ["r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 9"];
// One match at watch strength, then quiet ones.
const mk = (hot: boolean) => Array.from({ length: 12 }, (_, i) => ({ ply: 16 + 2 * i, fen: fens[0]!, move: hot && i < 11 ? "f1b5" : "a2a3", best: "f1b5", loss: hot && i < 11 ? 0 : 6, bestExp: 0.55, near: 2, gap: 3, crowd: 40, crowdFound: hot ? 12 : 20, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"] }));
const lines = () => (db.prepare("SELECT COUNT(*) n FROM fairplay_log WHERE user_id='p'").get() as any).n;
const search = async (_f: string, ms: readonly string[]) => ms.map((m) => ({ move: m, expected: m === "f1b5" ? 0.55 : m === "a2a3" ? 0.49 : 0.5 }));
const r = await recordFairPlay(sql, "p", { lobby: "L0", mode: "crowd", moves: mk(true) as never }, T0); console.log("hot match: score", r.summary.score, r.verdict.level, "lines", lines());
for (let d = 1; d <= 9; d++) { const r = await recordFairPlay(sql, "p", { lobby: "L" + d, mode: "crowd", moves: mk(false) as never }, T0 + d * DAY); const a = lines(); for (let q = 0; q < 96; q++) await deepCheckRun(sql, search, T0 + d * DAY + 3600_000 + q * 900_000); console.log("day", d, "quiet match: own score", r.summary.score, "level", r.verdict.level, "case", (await caseOf(sql, "p"))!.status, "lines after the match", a, "after the deep re-check", lines()); }
console.log(db.prepare("SELECT action, by, substr(reason,1,60) reason, COUNT(*) n FROM fairplay_log GROUP BY 1,2,3").all().map((x) => JSON.stringify(x)).join("\n"));
```

### css.mjs (8)

```js
// Shipped CSS: rules reached only through a class name no shipped script or page writes (a built-up name "x-${}" counts as written). Bytes and gzip saved.
import { readFileSync, readdirSync } from "node:fs"; import { gzipSync } from "node:zlib"; import { createRequire } from "node:module";
const postcss = createRequire("/home/user/chessroyale/package.json")("postcss");
const D = "/home/user/chessroyale/packages/app/dist/"; const js = readdirSync(D + "assets").filter((f) => f.endsWith(".js")).map((f) => readFileSync(D + "assets/" + f, "utf8")).join("\n") + readFileSync(D + "index.html", "utf8");
const words = new Set(js.match(/[A-Za-z_][\w-]*/g)); const pre = new Set([...js.matchAll(/([A-Za-z_][\w-]*)\$\{/g)].map((m) => m[1]).filter((x) => x.endsWith("-") || x.length <= 3)); const suf = new Set([...js.matchAll(/\}([-_][\w-]+)/g)].map((m) => m[1]));
const pr = [...pre], sf = [...suf]; const used = (c) => words.has(c) || pr.some((p) => p.endsWith("-") ? c.startsWith(p) : new RegExp("^" + p + "\\d+$").test(c)) || sf.some((s) => c.endsWith(s));
for (const f of readdirSync(D + "assets").filter((f) => f.endsWith(".css"))) { const css = readFileSync(D + "assets/" + f, "utf8"); const root = postcss.parse(css); const dead = new Map(); let rules = 0;
  root.walkRules((r) => { if (r.parent.type === "atrule" && /keyframes/.test(r.parent.name)) return; const keep = []; for (const s of r.selectors) { const cs = [...s.replace(/:not\([^)]*\)/g, "").matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]); const inIs = /:is\(|:where\(|:has\(/.test(s); const bad = cs.filter((c) => !used(c)); if (bad.length && !inIs && !bad.some((c) => /^(echo\d|tw-|ss-|eval-|plunged|locker-|gk-epilogue|link-button|rc-evalgap|fr-all|fr-panel|fd-party-note)/.test(c))) bad.forEach((c) => dead.set(c, (dead.get(c) ?? 0) + 1)); else keep.push(s); } if (!keep.length) { rules++; r.remove(); } else if (keep.length < r.selectors.length) r.selectors = keep; });
  root.walkAtRules((a) => { if (a.nodes && !a.nodes.length) a.remove(); });
  const names = new Set(); root.walkDecls(/^animation/, (d) => (d.value.match(/[A-Za-z_][\w-]*/g) ?? []).forEach((x) => names.add(x))); let kf = [], kb = 0; root.walkAtRules(/keyframes$/, (a) => { if (!/^ss-/.test(a.params) && !names.has(a.params) && !words.has(a.params)) { kf.push(a.params); kb += a.toString().length; a.remove(); } });
  const out = root.toString(); if (css.length - out.length > 100) console.log(f, css.length, "->", out.length, "saved", css.length - out.length, "gzip", gzipSync(css).length, "->", gzipSync(out).length, "rules", rules, "keyframes unused", kf.length, kb, kf.join(" ")); if (dead.size) console.log(dead.size, [...dead.keys()].join(" ")); }
```

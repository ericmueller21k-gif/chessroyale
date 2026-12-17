PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1452 (draft, not merged; full-e2e). Repo is public. One of four fair-play PRs (#1452-#1455); the audit is notes/review/6-fairplay-audit.md.

**Neon round 1 (Dec 17, 98a070dfa) changed this packet's calls:** checks (`~lone`, `~spot`) now count on Squads' own row `<day>:squads` (`ENGINE_SERVER.squadsShare`, a tenth of the day, taken from the rest, never the audits'), not the "audit" row; `fairHoldMs` is 18 s (was 12); the watch case is written by `writeLoneStrikes` (pending `loneWhy` by account, retried each minute), not with the reward row, so the `squads-do.ts:1120`/`:1258` bullets below are out of date; `serve()`'s pool choice is now tested (`squadsPool`). See `neon-1452-answer.md`.
**Merge note:** #1452 and #1455 conflict in 3 files (settings.ts botWork: keep loneSample, one loneExtra and spotWaitMs; squads-bots.ts one doc line on loneMovesOf naming both uses; squads-lobby.ts import union and serverAnswered keeping both ~lone and ~spot handlers). The author resolved it locally: typechecks, 175 Squads tests pass.

# A lone party's word in Squads: a server sample

Eric's launch list includes "a lone device's word where a reward rides on it: a server sample, or no extra reward" (ROADMAP.md, "Launch readiness" 7). Two cases were named:

- **The main lobby's host** scoring under two judges. This was already handled: the match pays as a solo game.
- **Squads' bots with one human.** In Squads, one party alone in a lobby (every other seat a bot) answers the bot-engine work for its own match on its own devices. The server never checked those answers. Eric's rule (Nov 10) pays such a party its placement crates (1st and 2nd: 1 crate; at most 5 paying lobbies a day per account), so a modified app could feed bad moves to the enemy bots and collect the crates.

This PR keeps Eric's rule for honest players. It checks a random share of those answers on the engine server, and a gross lie costs the squads it moved their crates, strikes the device and opens a fair-play watch case.

## Where

Branch `claude/fp-lone-word`, base `ae7df42e6` (origin/main).

- `packages/core/src/settings.ts`: adds `SQUADS_LOBBY.botWork.loneSample` (0.15) and `loneExtra` (3).
- `packages/server/src/squads-bots.ts`:
  - `loneMovesOf` builds the sample's move list (the answer's moves first, then 3 quick-look moves it left out).
  - `topLossGap` measures the distance in judge points: each list's losses from its own best, × 100.
- `packages/server/src/squads-lobby.ts`:
  - record fields `loneChecks`, `loneLie` and `loneWhy`;
  - `noteAlone` now calls `sampleLone`;
  - `loneVerdict` judges the server's answer;
  - `serverAnswered` routes `~lone` ids;
  - `rewardFor` pays no crates to a squad in `loneLie`.
- `packages/server/src/squads-do.ts`:
  - `serve()` uses `serverJudgeAt` (groups past 8 moves). Checks (`~lone`, `~spot`) count on the "audit" row.
  - `writeRewardQueue` holds a reward while its squad has a sample out.
  - `writeReward` writes `loneWhy` through `recordJudgeStrikes`.
- `packages/server/test/squads-lone.test.ts`: 6 new tests.
- `docs/decisions/2026-12-17-squads-lone-sample.md`, `docs/areas/squads.md` ("One party's word"), `docs/areas/fairplay.md` (Squads), `ROADMAP.md` (the bullet marked done).

## Design calls

- **A sample, not "no extra reward".** Taking the crates would reverse Eric's Nov 10 rule, which only Eric can change (CLAUDE.md). Decision: docs/decisions/2026-12-17-squads-lone-sample.md.
- **The share is 0.15, drawn deterministically** from `squadsRng(record.seed, "lone", job.id)`. The record's seed is never sent to players (the Squads protocol has no seed field), so an app can't tell which answers are sampled. A liar who lies on 10 of a lobby's jobs has at least one sampled with probability 1 − 0.85^10 ≈ 80%. A liar who lies throughout is caught almost surely. A lone lobby makes roughly 100–200 bot jobs for the party's matches, so about 15–30 samples (an estimate).
- **The threshold is `JUDGES.soloBlame` (60 points)**, measured the way the main lobby's judges measure (chess `distanceFrom`): each list's moves as losses from its own best, expected × 100. Honest engines measured at worst 50.3 against native Stockfish 17.1 (docs/decisions/2026-12-05-solo-blame-60.md). That was measured on the main lobby's judge jobs, not on Squads' 250k-node top-8 lists against the server's 400k: **unmeasured for Squads**.
- **3 quick-look extras** (`fallbackTop`: material two plies deep and mate in one). The device already lists `bots.candidates` = 8 moves, the container's limit, so a sample is 11 moves in 2 groups that share the answer's best (`serverJudgeAt`, 1.5 searches' nodes). The extras catch a hidden capture or mate, not a hidden quiet move.
- **A strike on every device the answer rested on.** When a party's second device checked the first and agreed, both are struck.
- **No reason is shown** in the re-sent `placed` message, so the protocol is unchanged and a cheat's app learns nothing.
- **The checks' row of the day** (pool "audit"), so samples never spend the match row that verdicts and re-checks need.

## Where to look hardest

- `packages/server/src/squads-lobby.ts:2593` `sampleLone`. It must never:
  - sample a test lobby, sample without an engine server, or sample a job not settled "one";
  - sample when another party's device is up (`noteAlone` returns before it does);
  - ask twice for one job. A job other matches follow (the same opening position) is sampled once; a later match joins the pending sample's `squads`.
- `squads-lobby.ts:2614` `loneVerdict`. Nothing may happen on a null or unparseable server answer (`cleanTop` returns null). At or over the line:
  - every device in `devices` gets a strike;
  - each squad gets `loneLie`;
  - its queued rewards (not `rankOnly`) get crates 0, and `rewardFor` then gives 0 too (`squads-lobby.ts:2255`).
- **The race between paying and sampling:**
  - `packages/server/src/squads-do.ts:1120` `sampled()` holds a reward while any check lists its squad, but only until `queuedAt + fairHoldMs` (12 s).
  - The container's own timeout is 12 s plus D1 time. **An answer later than the hold arrives after the crates are paid.** The strike and the watch case still land.
  - Judge whether a longer hold is worth it.
- `squads-do.ts:1258` writes the watch case, once per lobby and reason (`recordJudgeStrikes` dedups by reason). It rides on the device owner's own reward row. If that row was written before the lie was found (the owner resigned early and their row went in), no watch case is opened; the strike still stands in the lobby.
- `squads-do.ts:318` `serve()`: `serverJudgeAt` with one group is exactly the old `serverScoreAt` call, so verdicts of 8 moves or fewer are unchanged. The pool regex `/~(lone|spot)$/`.

## Tests

`packages/server/test/squads-lone.test.ts`, new describe "Squads: a lone party's answers sampled on the engine server":
- The jobs Ann's squad's match rests on alone are drawn at the share, from the lobby's seed: the same lobby draws the same jobs, none are drawn at 0, and fewer at 0.5 than at 1. Each sample asks the answer's moves first and then the quick look's, at `serverNodes`.
- An honest answer, or none, changes nothing.
- Just under the line nothing happens. At the line: a strike, `loneLie`, the queued reward's crates zeroed, `placed` re-sent with crates 0 and no `why`, `rewardFor` 0, and a second lie benches the device.
- A party of two: both agreeing devices are struck, and both get `loneWhy`.
- `topLossGap` arithmetic, including a better move the answer left out.
- `writeRewardQueue` holds while a sample is out, writes once it's answered (and the watch case is in `fairplay_log`), and stops holding after `fairHoldMs`.

**Not tested:**
- `serve()`'s pool choice and the grouped search for Squads (the Container needs the Workers runtime; `serverJudgeAt` itself is covered by the main lobby's judges tests);
- the honest false-positive rate in Squads;
- e2e (no screen change).

## Try it

On hunchess.com once deployed, with the engine server on:
1. Sign in and press Squads PLAY alone (no party), so the lobby fills with bots.
2. Play through. In the Worker's logs (Cloudflare dashboard → Workers → Logs, or `wrangler tail`), lines `squads engine verdict: r…/…/…~lone N moves in M ms` appear for about 1 in 7 of your match's bot jobs.
3. Your placement's crates are as before.

A lie needs a modified app, so use the unit tests for that. A caught device shows on `/admin/fairplay` as a watch case by "judges", reason "… one party's answer alone, N points off the engine server's".

## Out of scope

- Withholding crates without a sample (Eric's rule).
- Measuring the honest gap for Squads at scale.
- A longer reward hold.
- Sampling bot work in matches the party doesn't play in (those move other squads only).
- Squads' token and brilliant spot checks (claude/fp-squads-server-top).

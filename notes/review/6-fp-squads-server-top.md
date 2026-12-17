PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1455 (draft, not merged; full-e2e). Repo is public. One of four fair-play PRs (#1452-#1455); the audit is notes/review/6-fairplay-audit.md.

**Neon round 1 (Dec 17, merge 0a96e7b57 + 63c16422a) changed this packet's calls:** the same pool change (Squads' own row, not "audit"); new call "one check an answer" (`LiveMatch.checked`: each answer taken on one party's word goes to the engine server once; `spotAnswered` finds the check by request id and serves every verdict waiting on it). #1455 contains #1452: merge #1452 first. See `neon-1455-answer.md`.
**Merge note:** #1452 and #1455 conflict in 3 files (settings.ts botWork: keep loneSample, one loneExtra and spotWaitMs; squads-bots.ts one doc line on loneMovesOf naming both uses; squads-lobby.ts import union and serverAnswered keeping both ~lone and ~spot handlers). The author resolved it locally: typechecks, 175 Squads tests pass.

# Squads: the engine server picks its own top moves; lone paying answers get a spot check

**Background.** In Squads, the bots' moves come from players' devices: each "bot-work" job asks two devices for the bot engine's top 8 moves with their scores. Answers that agree exactly stand. When they disagree, the engine server gives a verdict.

**First gap.** That verdict scored only the moves the two devices listed. If both lists left out the best move (two devices on the same modified app), the verdict could not name it.

**Second gap.** Two Squads rewards inside a match ride on the same top moves:
- a same-move token's refund;
- in Mercenary, a "brilliant" move's coins for the squad's wallet.

When those were settled on one party's word (one device answered, or two devices of one party agreed), nothing checked them. The main lobby checks every lone answer on the engine server.

Eric's list names both gaps. This PR adds the server's own candidate moves to every verdict, and a spot check before a lone answer decides a token or a brilliant.

## Where

Branch `claude/fp-squads-server-top`, base `ae7df42e6` (origin/main).

- `packages/core/src/settings.ts`: `SQUADS_LOBBY.botWork.loneExtra` (3) and `spotWaitMs` (15 000).
- `packages/server/src/squads-bots.ts`:
  - `verdictMovesWith` (line 108): both lists, then quick-look moves neither listed, at most 15;
  - `loneMovesOf` (line 60): the spot check's moves;
  - `topLossGap` (line 74): the distance in judge points.
- `packages/server/src/squads-lobby.ts`:
  - `WorkJob.spot` and `spotAt`;
  - `settle()` asks `verdictMovesWith` (line 2804);
  - the verdict keeps the best 8 (line 2900);
  - judge jobs inherit `by` from the board's bot work (lines 1866, 1891);
  - `judgeWakes` and `judgeDue` (lines 1933, 1949);
  - `spotCheck` (line 1980) and `spotAnswered` (line 1995);
  - `serverAnswered` routes `~spot` (line 2892).
- `packages/server/src/squads-do.ts`: `serve()` uses `serverJudgeAt`. `~lone` and `~spot` count on the "audit" row.
- Tests: `packages/server/test/squads-lobby.test.ts` (5 new tests, 1 changed) and `packages/server/test/device-trust.test.ts` (1 changed).
- `docs/decisions/2026-12-17-squads-server-top.md`, `docs/areas/squads.md` (bot work's trust), `ROADMAP.md` (two bullets).

## Design calls

Decision: docs/decisions/2026-12-17-squads-server-top.md.

- **Quick-look candidates, not a full top-moves search.** The ROADMAP offered "a `topMoves` search, or `fallbackTop`'s candidates added". `fallbackTop` costs nothing and fits the existing grouped search, so a verdict stays one counted search. A full multi-PV search would cost another full search per verdict. The quick look is material and mates, so it surfaces hidden captures and mates, not hidden quiet moves.
- **At most 15 moves**, two of the container's 8-move groups sharing the first answer's best as the anchor. Three groups would cut each group's nodes to a third (`groupNodes`).
- **Spot checks run for every "one" token or brilliant verdict, not a sample.** These are few, and the main lobby checks every lone answer. The check is asked as soon as the job is settled, so it overlaps the reveal. The verdict is given at the reveal, or, if the check is still out then, once it answers or `spotWaitMs` (15 s) after the ask, whichever is first.
- **The server's numbers replace the device's**, within the line too, as the main lobby's lone check does. On replacing, `late` is cleared. Otherwise `lateTop` would compare a late answer against the server's numbers stored under the first device's name, and could strike the wrong device.
- **The checks' row of the day** (pool "audit").
- **Left out:** `TOP_CACHE` (sharing answers between lobbies; removed Dec 3) and the main lobby's re-check of a host's boards.

## Where to look hardest

- `packages/server/src/squads-lobby.ts:2900`. The verdict sorts the server's answer and keeps 8 before `cleanTop(…, 8)`, which refuses longer lists. Without the slice, every verdict asked more than 8 moves failed silently into the referee path. The new test caught exactly this during development.
- `squads-lobby.ts:1980` `spotCheck`. Only judge jobs (`lm.judge`, `lm.brilliant`) call it, never bot work. It must never:
  - hold a verdict past `spotAt + spotWaitMs` (`judgeWakes` pushes that wake);
  - ask twice (`spot` "asked", then "done");
  - ask with no engine server.
- `squads-lobby.ts:1995` `spotAnswered`.
  - On null or unparseable answers (`cleanTop` returns null): nothing; the device's answer stands.
  - Strikes go to `job.by`. For a judge job that reused its board's bot work, `by` is now copied from that work (lines 1866, 1891); before, it was missing.
  - It finds the job via `jobById` without the suffix: `t` for tokens, `b` for brilliants.
- `packages/server/src/squads-bots.ts:108` `verdictMovesWith`. The first move must be the first answer's best: `judgeGroups` makes it every group's anchor, and `mergeGroups` (clamped to 0–1) shifts the later groups by it.
- `packages/server/src/squads-do.ts` `serve()`. With one group, `serverJudgeAt` is exactly the old `serverScoreAt` (`judgeGroups` keeps ≤ 8 moves whole), so late checks (≤ 8 moves) are unchanged.

## Tests

`packages/server/test/squads-lobby.test.ts`:
- **New:** "the engine server picks its own top moves…": two devices both leave out the quick look's best move. The request leads with the first answer's best and contains exactly 3 extras, the left-out move among them. When the server scores it best, the verdict's top move is that move.
- **New:** "its verdict waits for the check…; the server's numbers decide; a gross lie strikes the device": the request is `loneMovesOf`; the job waits; at the line it gets strike 1 and `how` "server"; it's given at once afterward; the late device's answer is then ignored, so no `~late` request.
- **New:** "within the line: the server's numbers still decide, nobody struck".
- **New:** "no answer within spotWaitMs: the device's answer stands; no engine server: nothing asked, given at once".
- **New:** "asked as soon as it's settled: an answer during the reveal adds no wait": the late answer makes no late check, and the verdict is given at the reveal.
- **Changed:** "two that disagree go to the engine server…": ≤ 8 → ≤ 15 moves.

`packages/server/test/device-trust.test.ts`, **changed:** "the review's junk-verdict proof, turned around". It used to assert the server asks no real move. It now asserts it does, and that the verdict leads with one.

**Not tested:**
- a real token or brilliant flowing through `judgeTokenUse` / `isBrilliant` with a server-decided top (those functions are unchanged and covered by the existing token tests);
- `serve()`'s groups and pool (Workers runtime);
- e2e.

## Try it

Once deployed, with the engine server on: play Squads (best with a party alone with bots, so answers are one party's) and use same-move tokens.
- In the Worker logs, `squads engine verdict: …/t/N~spot` lines appear as tokens are judged, and `…/b/N~spot` lines appear in Mercenary for brilliant candidates.
- Disagreement verdicts log more moves than before ("11 moves", for example).
- Refunds still show at the reveal.

## Out of scope

- `TOP_CACHE`.
- The main lobby's host re-check.
- A real multi-PV top-moves search.
- Sampling a lone party's ordinary bot work (claude/fp-lone-word).

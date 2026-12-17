PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1453 (draft, not merged; full-e2e). Repo is public. One of four fair-play PRs (#1452-#1455); the audit is notes/review/6-fairplay-audit.md.

# A host whose scores don't hold together is counted

In a 50 v 50, Classic or raid match, the server needs move scores each round. When fewer than two devices can judge, one player's device (the "host") scores every board alone. The server checks the host's boards only for shape (`hostBoardOk` in packages/server/src/lobby.ts: legal moves, chances 0 to 1, every pick and bot scored). A board that fails is scored as if nobody could score it: every pick the same.

Nothing counted these failures. A modified app could flatten every round, erasing everyone's good and bad moves, and stay host all match without anyone being told. Eric's launch list asks that such a host be counted: "after one or two, another device hosts and fair play is told". This PR does exactly that.

## Where

Branch `claude/fp-host-faults`, base `ae7df42e6` (origin/main).

- `packages/core/src/settings.ts`: `JUDGES.hostFaultRounds` (2), with the reason in its comment.
- `packages/server/src/lobby.ts`:
  - `LobbyRecord.hostFaults`;
  - `noteHostFaults`, called from `scores()`;
  - `hostOut`;
  - `hostNow` and `pickHost` pass over a host that is out.
- `packages/server/src/lobby-do.ts`: `writeResult` adds the host's notes to its judge strikes for `recordJudgeStrikes` once it was passed over.
- `packages/server/test/device-trust.test.ts`: 3 tests.
- `packages/server/test/match-end-save.test.ts`: 1 test.
- `docs/decisions/2026-12-17-host-faults.md`, `docs/areas/engine.md` (host paragraph), `docs/areas/fairplay.md` (judge strikes), `ROADMAP.md`.

## Design calls

Decision: docs/decisions/2026-12-17-host-faults.md.

- **2 rounds, not 1.** An honest app never sends a failing board, but a boss power whose allowed moves a new app version scores differently could. One more flat round is cheap.
- **A passed-over host still hosts when it's the only connected device left.** Otherwise every round would wait out `SCORE_TIMEOUT_MS` for the same flat result.
- **A board left out counts**, because `hostBoardOk(job, undefined)` is false, the same test `applyScores` uses.
- **Fair play is told only at the limit**, with all the notes (a watch case: a person looks, never more). One glitch opens nothing.
- **Strikes and benching for judging are left alone.** The host may have no judge device entry, and creating one would make it a judge candidate.

## Where to look hardest

- `packages/server/src/lobby.ts:3937` `noteHostFaults`. It runs only in `scores()` (`lobby.ts:3928`), which is the host's own message for the current request key. It must never count:
  - judged rounds (`judging()` → `startJudging`, never `scores`);
  - `scoreTimeout`'s flat boards;
  - scores for an old key (rejected before).

  It builds `byBoard` exactly as `applyScores` does (the last duplicate `boardId` wins), so the boards it counts as bad are the ones that get flattened.
- `lobby.ts:1388` `hostNow` and `lobby.ts:1362` `pickHost`. A host that is out is skipped in tiers 1–3. It must never leave a round with no host while a device is connected: tier 4 (`here`) still includes it. The `passedOver` rule for residents ignores `hostOut`, harmlessly: `pickHost` then picks among the rest.
- `packages/server/src/lobby-do.ts:1198` sends the notes only when `faults.length >= JUDGES.hostFaultRounds`. That reads the global setting, so a lobby built with an `io.judges` override (tests only) would use the default there.
- **Hosting moves silently.** The new host is sent `scoreRequest` directly, as `hostNow` already did when a host disconnected. The lobby message's `hostId` updates on the next broadcast.

## Tests

`packages/server/test/device-trust.test.ts`, describe "a host whose scores don't hold together is counted":
- Honest boards are never counted, and the computer hosts all 4 rounds.
- After 2 rounds of an illegal `bestMove`, rounds 3 and 4 are hosted by the other device. `hostFaults.p1` has 2 notes and p2 has none.
- A board left out (`boards: []`) counts. A lone host that is out keeps hosting (3 notes).

`packages/server/test/match-end-save.test.ts`, "a host passed over for scores that didn't hold together (JUDGES.hostFaultRounds): its rounds go on its record, a watch case; one round alone doesn't":
- The host at the limit gets a "watch" case by "judges" with the note's text.
- A player with 1 note gets nothing.

**Not tested:** e2e (no screen change), and a live app's boss powers producing a failing board (none known).

## Try it

This isn't practical by hand: it needs a lobby where the host scores alone, which means fewer than two devices that can judge, plus a modified app sending broken scores. Once deployed, watch the Worker logs for `lobby CODE: host pN (Name) passed over: 2 rounds of scores that don't hold together`. A flagged account shows on `/admin/fairplay` as a watch case by "judges", reason "round … the host's scores for board … didn't hold together".

## Out of scope

- Checking the host's values for truth (ROADMAP: "a server sample of its boards"). That is a different bullet.
- Telling players the host changed.
- Counting faults across matches.

## Update after CI (director, Dec 17)
CI's unit run failed one test, `packages/server/test/boss-powers-lobby.test.ts` ("the quiet around an ultimate online: the turn after
the blizzard…"). Its stand-in host scored every legal move during Ginger's blizzard, frozen pieces' moves too, so `hostBoardOk`
failed it two rounds running and this PR's rule passed hosting to the other device. A real app scores only the allowed moves
(`packages/chess/src/judge.ts`, the `job.allowed` filter), so the stand-in was the dishonest one. Fixed in 92cb8821: it scores
`j.allowed ?? legalMoves(j.fen)` less `j.barred`, as the app does. **Worth confirming:** no honest app path sends a board whose
bestMove or bot picks fall outside `job.allowed` (other test files' stand-ins still score all legal moves, but none had a power
restricting moves, so they passed). This is exactly the risk the design note names: a boss power an app scores differently.

## Neon round 1 (Dec 17, ae585ded2)
- "Where to look hardest", replace the bullet "Hosting moves silently": "Every change of host is told: `setHost` (lobby.ts:1420) broadcasts the lobby message, so each app's `isHost` is right for the cross-check, the showdown scout and Maia's fetch."
    - Add to "Design calls": "A missed score window (`hostMissed`) moves only who scores, is forgiven on the device's next answer, and is never a fair-play note. One request is asked `JUDGES.hostAsks` (3) times at most."
    - Add to "Where to look hardest": "`scoreTimeout` (lobby.ts:3930) must always end a round: each timeout either raises `scoreAsks` or scores the round flat. `hostOut` counts misses only while `scoreRequest` is open."

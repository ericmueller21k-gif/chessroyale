# The engine and the judge

Lane: `engine`. The bosses' strength is here; their powers are on [bosses.md](bosses.md).

## How it works today

- **Not Auto chess:** its fights and its bot use our own engine, the HunChess engine (`packages/chess/src/hunchess/`, in a Web Worker),
  which knows that game's rules; Stockfish isn't loaded on that screen ([autochess.md](autochess.md),
  [the decision](../decisions/2026-10-21-hunchess-engine.md)).

- **The judge.** Every pick is scored by Stockfish as an expected score (win plus half a draw, 0 to 1) at
  `engineNodes` (250k) per position, top lines first; the score a pick gets is its loss against the best move.
  `packages/chess/src/uci.ts` (`UciEngine`) speaks UCI; the same code runs in Node (tests, sims: `src/node.ts`) and in
  the browser (a Web Worker pool, Stockfish 19 lite WASM: `packages/app/src/engine.ts`). The browser engine is
  deterministic (`reports/judge-determinism.md`). Home warms one worker (`warmEngine`); the rest of the pool starts when
  play is near: a match, the queue, the boss menu, Squads, 1 v 1 (`App.tsx`, `playNear`; Nov 10, phone load). A device
  searches each position's top moves once outside a boss battle: `TopMovesCache` (`runner-tools.ts`) keeps every search it starts until the next round's prefetch leaves the position out (Dec 23).
  A worker that never starts holds nothing up (Dec 23): `DEVICE_ENGINES.startLateMs` after the first, the pool is those that started; none
  by `giveUpMs` (longer while the file is still downloading), it's refused, and a battle's start says "Couldn't load the game".
  One that dies in the middle of a search says nothing (Dec 31): `UciEngine` (`work`) starts it afresh after `DEVICE_ENGINES.silentMs` (10 s) without
  a line, or twice the time the search's nodes take at `slowNps` if that's longer (never over its `movetime` plus 10 s), and searches again, with
  the same numbers. Silent again: `gone`. The pool leaves it out, solo hands the search to its next engine (`withSpares`), and with none left, or
  none finishing a search for its own first wait and `sparesMs` (20 s for 250k nodes), `SoloMatch.stuck` keeps the battle and stops it, then shows "Something went wrong" with Reload. Tests: `uci-silent.test.ts`, `engine-silent.test.ts`.
- **The best move is the highest-scored pick** (`docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md`):
  the judge's best (the top-8 search's first line, or what the re-check made best), unless a pick scored above it
  (`bestOf` in `packages/core/src/scoring.ts`; a tie keeps the judge's best). `resolveBoard` names it on every path, so
  the reveal, the God King's move and the exchange check follow the move every loss is measured from. Before that, the
  re-check weighs such a pick against the first line like for like: the re-check stays anchored on the first line, and
  a pick above it is searched with any re-check, and starts one when the first line's pickers lose 5+ points to it (1+
  near the cut) (`recheckTargets`). It happens in about 3% of positions, nearly always another line of the top-8 search
  (a line not searched again at the last depth keeps the depth before's score), hardly ever the second search over
  picks outside the top 8 (`reports/best-move-gap.md`).
- **Positions Stockfish refuses** (DECISIONS.md, "Engines' exits never reach the page", Oct 15): Stockfish 19 ends its
  process on a position it refuses (a ninth pawn, more pieces than promotions could make, the side not to move in
  check, …), and a browser worker's exit was thrown into the page. `stockfishRefuses` (`uci.ts`) holds its rules
  (checked against the real engine), and `UciEngine` never sends such a position: no lines, no scores, or "no move".
  One rule more than Stockfish 19's own: a castling right without its rook and king in place (19 drops it; the engine
  server's 17.1 crashes on it). Every engine worker's error stays in the worker (`preventDefault` in `engine.ts`,
  `maia.ts`).
- **The engine server never gets one either** (DECISIONS.md, "The engine server never gets a position Stockfish
  refuses", Oct 15): one would end the container's Stockfish, and every lobby's re-checks with it. Every search the
  Worker sends the container goes through `containerScore` (`packages/server/src/engine.ts`: `serverScoreAt`'s and
  fair play's), which checks first: not sent, "no answer", one log line. `/api/engine/score` answers 400 for one,
  before the day's budget; fair play's deep re-check passes one over. `/api/engine/score` and `/api/engine/ping` (both POSTs; the ping since Dec 3, as it spends a call) answer only an
  account (signed in where sign-in is set up; 401), `ENGINE_SERVER.perAccountDaily` (200) calls a UTC day each (D1 `engine_calls`,
  `engine-calls.ts`; then 429), and solo's searches stop at `ENGINE_SERVER.soloDailySearches` (1000), never over `soloShare` (a third)
  of the day's 3000 (the row `<day>:solo`), so matches keep the rest (Nov 10, the outside review's finding 4). Every refusal: the
  device re-checks itself, and after a 401, 403, 404 or 429, or a second answer that doesn't come within 9 s, asks nothing more that game (`app/src/engine.ts`). `engine/server.mjs` has no copy of the rules
  (only the Worker can reach it). Its own Stockfish (17.1) is checked against the same rules in CI (DECISIONS.md, "The
  engine server's own Stockfish, checked in CI", Oct 15): `.github/workflows/engine-container.yml` builds the image
  and sends it every case in `packages/chess/test/stockfish-refuses-cases.ts` through `server.mjs`; each one
  `stockfishRefuses` lets through must be searched with the server answering on (`engine-container.test.ts`). It
  runs when `engine/`, `uci.ts` or the check change, or by hand, in about a minute.
- **Who scores, online: many judges.** Each board's scoring job (position, picks, bots; no names) goes to **two
  devices** drawn by the lobby, weighted by the speed the lobby measured from each device's own answers (`measuredNps`: `jobNodes` over
  the median of its last `speedSamples` 7 answer times; `defaultNps` until it has answered; never the speed it reports, Dec 3),
  capped at `JUDGES.maxNps` 3M and at `medianCap` 3 times the lobby's median, weight squared: `speedWeight` 2, the second (and a refill
  or referee) from the first's class (computer with computer) when that class has `pairClassMin` 3 other accounts left, else from
  anyone; never two of one account, and never last round's partner while anyone else can judge (`JudgesRecord.partners`, drawJudges'
  `apart`; 2026-11-10-judge-pairing.md, 2026-12-03-judges-audit.md). A device sends the engine's raw output;
  the lobby works out the board with the same code (`judge.ts`: `runJudgeJob`, `judgedBoard`). Two honest answers are
  identical (`JUDGES.tolerance` 0). The boss's reply to each move (what the Last Stand shows, and for Big Boy whether it
  comes) isn't compared: a job judges settle together (agreed, two of three, or the server's verdict) keeps only the replies
  both name alike, and a reply that isn't a legal move after its move is dropped (`sharedReplies`, `baseBoard`; the review of #791). A disagreement asks a third device and the engine server at once; the third device's answer says who was off, and if none comes in a
  minute the verdict's distance does (`refereesOver`, Dec 31). Strikes bench a device. A verdict that strikes nobody draws the bots' picks from its own numbers
  (`verdictBots`), never from a device's list (its delta review 4, m1). Fewer than two capable devices (or `JUDGES.on` false): the lobby's **host** scores every round (`pickHost`
  prefers a connected computer, then a fast tablet, over a phone); its boards are checked for shape (`hostBoardOk`: legal moves, chances
  0 to 1, every pick and bot scored), and one that doesn't hold together (or left out) scores every pick the same. Each round with one is
  noted against the host (`LobbyRecord.hostFaults`); at `JUDGES.hostFaultRounds` (2) another device hosts while one can (`hostOut`, read by
  `hostNow` and `pickHost`), and the notes go on its account's fair-play record with its result, a watch case by "judges" (Dec 17,
  [decision](../decisions/2026-12-17-host-faults.md)). A host that doesn't answer a round's score request in its window (`SCORE_TIMEOUT_MS`,
  15 s) has it passed to another device (`scoreTimeout`), `JUDGES.hostAsks` (3) times at most, then every pick scores the same and the match is unvouched (below; Dec 18); it's asked
  to score after the others until it answers one (`LobbyRecord.hostMissed`: never a fair-play note; the boss's turn is asked
  of each device once: bosses.md). A device that takes over from one that left gets its full time too (Dec 23, `LobbyRecord.scoreAsked`): not twice in a round, and only until
  `JUDGES.hostAsks` devices have had a window as they took over; the next gets the time left. A device can still have two, as `scoreTimeout` always
  gives one, and one that hosts only for a moment has had its window. Told the server re-checks its close calls, a device stays told for the round. Every app is told each change of host (`setHost`: the lobby's message), since it works by its `hostId`. The values of a
  board that does are still the host's word (ROADMAP), so a match where the host scored a round alone, or nobody scored one (or, in a
  friends' lobby or one with no engine server set up, two judges' dispute had no verdict or nobody could score a job) pays as a solo game and isn't ranked (`LobbyRecord.unvouched`, Nov 10); where the match's first reason (it keeps only that one) was a round or job nobody scored, the results say "Some moves in this match couldn't be checked, so it pays as a solo game." (`unscored`, Dec 18), and else the usual unvouched line. In a public match with the engine server set up, a job nobody could score unvouches nothing: it marks its players, who see the unaudited line (below). **One answer alone** (its partner past the
  grace, `graceMs` 1 s or `graceFactor` 2 times the first's time, or gone) never stands on its own (Dec 3, the online audit's issue 3): it
  goes to the engine server (`lone:`), whose numbers score the job, the judge struck if `soloBlame` off (by distance: below); the late answer can still settle
  it first by matching. A judge with a strike (from before or during
  its grace, Dec 18: [decision](../decisions/2026-12-18-judge-timer-spin.md)) gets no grace either: the partner keeps its whole window
  (`SCORE_TIMEOUT_MS` 15 s), and an answer never matched then goes to the engine server alone as above, or is used alone when the server
  can't check it. When the engine server can't check it (none, `ENGINE_OFF`, the day's checks spent, failing, or resting), there's
  no grace: the partner keeps its whole window (`SCORE_TIMEOUT_MS` 15 s) to answer and match, and only an answer never matched is used
  alone, that board's round building no fair-play case; the match stays vouched (the review of #1194, M1). A partner past its window
  that's still there is compared when its answer comes, for blame (`late`; its delta review, N3). **A device that lets a whole window
  pass** (Dec 31, `JudgeDevice.quiet`; [decision](../decisions/2026-12-31-quiet-judges.md)) is drawn only when fewer than two others can judge,
  until it answers a job in time (after `quietMisses` 3 windows, for the match), with no grace while the engine server can check its partner's
  answer. After `quietTryRounds` 5 judged rounds without a job it's sent a copy of one that scores nothing. No strike. A judge that disconnects drops its jobs
  (`judgeGone`: another device is drawn while one is left). With nobody left to ask, a job waits out the windows of the devices that
  dropped it (`mayReturn`), and a judge past its window is still heard while the job is open, so a blip never settles a job as nobody
  could (Dec 18, the review of #1508). Either is back on the job only while it's short of judges: as it comes back or answers
  (`resendJudgeWork`, `judged`), or once the job is short later where a drop draws nobody (`settleTask`'s `topUp` gives it to those here,
  the latest window's end first, up to `want`, each in its old window; round 2's delta review, S-a: before, one back while the job was full
  stayed idle once it was short but not empty, so its partner's answer was used alone and, during a rest, failed it closed for all). One
  whose place a replacement took stays off it while the job is full, so dropping and coming back draws nobody new (its round 2, S1: else a
  device could cycle until its partner was drawn beside it). A device benched, or at its `uncheckedJobs` limit, is never put back on a job
  or heard on one it dropped (`mayJudge`, as for a draw; N-3). Every open job has a time on the lobby's timer (`armJudgeTimer`): one left
  with nothing to wait for, say a device it waited on put at its limit by another job's outcome in the same tick, gets the time now and is
  settled at once (the top-up's review, B1: before, a Classic match could stay in scoring for good). **The audit** (Dec 3, issue 2):
  in a public (matchmade) match, `auditShare` 0.2 of the jobs two devices settled together (agreed, two of three), and every job of a pair
  of accounts already seen together that match (`pairAudits` 2: the review of #1194, S1; counted by pair, not by account: by account,
  70 to 75 of 80 rounds would be audited in a big lobby, its delta review's S2), also goes to the engine server (`audit:`), the
  round waiting for it (for such a pair it's asked at the first answer, `auditCertain`, and is their audit once the second agrees: Dec 31); its numbers score the job, and agreed numbers `soloBlame` (60 since Dec 5, 50 before) or more off it are a failed audit, a strike on
  both. **A strike by numbers** (an audit, a lone answer, a dispute) counts in the match alone until the residents'
  host has run the job again on the devices' own build: the same numbers go on no record, others on the account's, and only numbers of the same build are compared (`build`; `distant`, kind `own`
  of the queue below; Jan 1, [the decision](../decisions/2027-01-01-own-build-before-a-strike.md)). Audits and lone checks have their own slice of the day's searches (`ENGINE_SERVER.auditShare`, a third of
  `ENGINE_DAILY_SEARCHES`, the row `<day>:audit`, `checksCap`); Squads' checks of one party's word have theirs (`squadsShare`, a tenth,
  the row `<day>:squads`, `squadsCap`: Dec 17, so lone Squads lobbies never spend the audits'); every other search shares the rest. **Once the audits' slice is spent, they're
  replayed after the fact** (Dec 4, verify after; [the decision](../decisions/2026-12-04-judge-verify-after.md)): an audit drawn, refused
  or owed, and an answer used alone, go on a D1 queue (`LobbyCore.verifyAfter`, `LobbyIO.replay`, `judge-replays.ts`) while the job
  scores on the devices' numbers; nobody is marked or benched for the spent day. The residents' host replays each with the engine
  server's own `engine/server.mjs` and Stockfish 17.1 file at the live check's nodes and groups (identical numbers on 300 recorded jobs:
  `reports/judge-replay-parity.md`), and `soloBlame` or more off is run again on the devices' own build before it strikes their accounts ([fairplay.md](fairplay.md)).
  **A job the server can't check otherwise fails closed for its judges** (S3; the delta review's M1 and S1): an audit it can't make
  while failing or resting (owed first), for the pair; where audits are due, an answer used alone, for every device given the job (the
  silent partner too), a dispute with no verdict, for its two judges and its third device (its delta review 2, S2; a friends' lobby
  is unvouched as before), and a job nobody could score (every device given it silent past its window or gone from the match, none left
  to ask: every pick the same), for every device given it and the board's own people who picked, judges or not (Dec 18,
  [the decision](../decisions/2026-12-18-flat-rounds-unvouch.md); a friends' lobby is unvouched); that board builds no fair-play case. With no queue (no D1: tests, local runs), a spent day fails closed as these do. Those players are `unaudited`
  (`LobbyRecord.unaudited`, by player, `unauditedFor`): their own results pay as a solo game's and aren't ranked, with their fair-play
  evidence kept, and the results tell them "Our server couldn't check your part of this match, so it pays you as a solo game.";
  everyone else's result stands. **No answer** (in time, or an error, or D1 failing to count it; not a budget refusal) rests the engine
  server for the judges `serverRestMs` (5 minutes), as if there were none, so a hung container costs one wait (14 s), not one a round.
  An audit drawn during the rest, or the one that got no answer, is **owed** (`JudgesRecord.owed`, its delta review 2, S1): made after
  the rest (`owed:`, one at a time, on the audits' row) for blame only, as the job's numbers have scored. It fails closed if it's still
  unmade at the match's end, or once it has been asked `owedTries` (2) times with no answer (or lost: a minute with no word), so one the
  server never answers can't hold up those behind it (its delta review 3, M1). Owed audits are asked only between rounds, never ahead of a
  round's own audit (its delta review 4, M1). A blip the server recovers from marks nobody. In a lobby of about 6
  to 10 phones it still unvouches the match: the pairs that meet again inside the rest are benched until their audits are made, and the
  host scores some rounds (its delta review 3, N1; `judge-marks.ts`). A dispute with no third device still asks the server for a
  verdict during the rest, which costs one wait (14 s) a dispute: a device disagreeing every round in a 2-device lobby adds about 14 s a
  round until its 2 strikes bench it (its delta review 2, N4). A refused check ends the match's checks. **A request the container won't
  search** (its 400, or a position Stockfish refuses, which is never sent: `containerScore`'s `rejected`) isn't a blip: that job fails
  closed at once (an audit for its pair; an owed audit too, and the next is asked), with no rest and nothing owed. It's counted as
  `judges.rejected`; none should come (its delta review 3, M1). **The container's 8 moves** (`ENGINE_SERVER.movesMax`;
  `engine/server.mjs` keeps its own copy, checked in `engine-server.test.ts`). **One list of a job's moves** (`jobMoves`; its delta review 4,
  B1): the job's picks, escapes and offers, a report's top 8 as the bots see them (where a boss power left none open, every allowed move it
  scored: the engine lane's call) and its bots' picks. A board carries only those (`baseBoard` drops anything else a report lists), a
  verdict, audit or check names every move the boards carry (`verdictMoves`), and a verdict takes from a judge's board only a pick the
  server left out, never above its best (`verdictBoard`), so padding starts no dispute and reaches no verdict. Past 8 moves `Lobby.serve`
  searches in groups (`serverJudgeAt`, `judgeGroups`): the board's best as the anchor in each, sent together, counted once, sharing
  `ENGINE_SERVER.splitSearches` (1.5) searches' nodes, merged through the anchor (`mergeGroups`): about 4 s, against 2.6 s for one search.
  **A check also looks at moves the devices didn't list** (Dec 31, [decision](../decisions/2026-12-31-judge-checks.md)): `JUDGES.checkExtra` 3
  of the server's quick look (`extraMoves`), searched once the listed are in (`extraSearch`, 0.7 s, waited for `extraMs`). They can score the job and never blame (`blameMoves`).
  **The container is one queue** for every lobby, `ENGINE_SERVER.requestMs` (12 s) a request, its wait included: two split requests at
  once fit, and a third behind them times out (`engine-queue.test.ts`; its delta review 4, M1). Each request says how long its caller
  waits (`within`), and the container answers 503 without searching one still queued past that (Dec 4, the outside audit's finding 3:
  a caller that gave up never aborted its fetch, so its search still ran and held up every request behind it). A count costs at most 1.5 searches. At 1M
  nodes a loss moves a median 1.15 points from 2M's, about as far as 2M's from 4M's (`group-nodes.ts`). In the sim's timed rounds 3% to 33%
  of requests need 2 groups and at most 3% need 3; the longest took 4.78 s (`judge-marks.ts`). Every test's and sim's engine server answers
  through one shared fake holding the container's 8 moves, clock and queue, and its skip of a request queued past its `within`
  (`test/engine-fake.ts`; .claude/LESSONS.md, "A fake engine container with no limits, twice"). **A dispute whose verdict fails** (no answer, refused,
  rejected or empty) while its third device is still out is settled by that device in its window (`refereeWaitMs` from when it was asked),
  two of three. Only if it doesn't settle comes the fallback: the judge with fewer strikes, then the judges' random draw (`jrng`), never
  the speed a device reports (its delta review 3, M2). **Two jobs unchecked at once**
  (failed closed, or owed) and an account's device gets no more jobs (`uncheckedJobs` 2, `JudgesRecord.unchecked`; an owed audit made
  takes one off): a pair once unchecked used to keep judging, its numbers scoring every later job while the checks were off (its delta
  review 2, M1). With fewer than two devices left the host scores and the match is unvouched. Counters: `judges.auditRefused`, `judges.rejected`, and
  `lobby.unaudited` (each such player, as their result is queued). **Strikes reach the account**: each is kept with why (`JudgeDevice.why`) and written with the match's results as a watch case
  by "judges" on the fair-play record (`recordJudgeStrikes`; [fairplay.md](fairplay.md)). Knocked-out players'
  devices keep judging while their page is open.
- **Ranked 1 v 1's fair-play checks** (Dec 1; [fairplay.md](fairplay.md), "1 v 1"): once a ranked game ends, both players' devices
  run the judge's own job on each of its positions after the book and opening theory (no bots: the top 8 at `engineNodes` and the pick; chess
  `duel/judge.ts`, app `duel-judge.ts` on `ownEngine`, one position at a time) and post the raw report; each player's moves are
  taken from the other's device, checked exactly against their own's. Against a resident, the residents' program runs the same
  job on the same WebAssembly build in Node (`scripts/residents/judge.ts`, its own Stockfish process: about 0.4 s a ply on one core,
  10 to 20 s a game) and neither app is asked; it scores any ply two people's devices didn't agree on the same way (Dec 1, simplified).
  The engine server no longer checks 1 v 1: the deep check (the full network, Stockfish 19's WebAssembly build at 2M nodes, one group of
  8 moves a position) runs on the residents' host (`scripts/residents/deep-check.ts`), about 2.5 minutes of one vCPU a side.
- **The Crowd's and Squads' bots** (Nov 1; docs/decisions/2026-11-01-bot-lobby.md): Stockfish-style at the
  temperature each bot's rating plays like (no extra engine work: the judge's top moves). Not Maia (too slow for a
  team turn on a phone). [crowd.md](crowd.md), "The bots".
- **Squads' bots** get their engine's top moves from players' devices the same way (never two of one party, but a
  party's second device checks a job when no outside device is free: agreement counts as one answer; nothing is
  shared between lobbies; the page's one speed check,
  `engineSpeed()`, then `botWork` jobs on the engine pool; [squads.md](squads.md), "The server" and "The screens").
- **Close calls are re-checked deeper** before a cut (`recheckCloseCalls()` in `runner.ts`: `recheckLoss`,
  `recheckMax`, `recheckNodes` 700k), only for groups with a human pick, in one search with the best move (the anchor),
  and with any pick scored above it. Solo's party (Dec 17, `Settings.soloParty`) re-checks only your picks, so its bots never reach the
  engine server, and a move only a bot picked never scores above the best (`botsUnderBest`). A device's re-check that leaves out only the picks above the first line (an older
  app's pattern) isn't compared with the server's for blame; any other omission is. The re-check goes first to the
  **engine server**: native Stockfish 17.1 (full network) in a Cloudflare Container (`engine/Dockerfile`, `engine/server.mjs`,
  class `EngineServer`, binding `ENGINE`, instance `standard-2`) at 2M nodes (`SERVER_RECHECK_NODES`). In solo, a device whose
  re-check the server refuses or doesn't answer re-checks it itself. (A computer re-checking its own first was measured and dropped, Dec 23: table below.) In a lobby the host is told to leave re-checks to the server
  (`serverRecheck`, net.ts `hostScore`). **When the server can't** (Dec 21, [decision](../decisions/2026-12-21-host-recheck.md)), two of the
  lobby's devices do (`lobby.ts` `deviceCheck`): only numbers both give alike count, and one that differs, is late (3.5 s, `deepWaitMs`) or leaves ends it. Over budget:
  at once, for the day (`rechecksSpent`). Silent: 8.5 s after it's asked (sooner if the round's 15 s would run out), and its answer wins. **Nobody re-checks a move he has a stake in**
  (`drawCheckers`, which lets no claimed speed or class raise the odds); every one used is replayed after (`replayCheck`), and only that replay strikes. The quick numbers stand with fewer than two
  such devices, no time left in the round's 15 s, one judge's answer alone, or no replay queue (friends' lobbies). A fast host scoring alone
  (unvouched) re-checks its own from the next round (`hostUnchecked`). Server searches are capped per day by
  `ENGINE_DAILY_SEARCHES` (3000), counted in D1 (`engine_usage`); `ENGINE_OFF=1` turns the server off (local, e2e).
  Residents alone (Nov 25; `lobby.ts` `residentsOnly`): a Crowd, raid or Classic lobby whose people are all residents never asks it, as
  with `ENGINE_OFF`: no re-checks, verdicts, audits or lone checks (close calls stand on the quick numbers; a host scoring alone re-checks its
  own), and none of the Hidden Boss's searches or wake-ups (phase 1 and 2: his quick move, the result unvouched). A
  resident's hello never wakes it. A real person's seat keeps it on while they're in the match, connected or away (a locked phone);
  it goes off only once they leave the match (a resign, or away past `LEAVING.awayMs`). The host is a real person's device whenever one
  is connected (`pickHost`: trusted people, trusted residents, then anyone), and a real person back takes the host's work again at once.
  [accounts.md](accounts.md), "Residents".
  The Hidden Boss's own moves in his phase 2 online (Nov 13; docs/decisions/2026-11-13-recluse-server-only.md) come from the
  engine server alone (`serverAllMovesAt`, instance `engine-1`) and are **never refused for the day's budget** (they're bounded by
  the fights; the review of #683, M2): each position is counted once on his own row (`<day>:recluse`, the pool `"recluse"`), never
  the day's, so the judges can't starve him nor he them. Each is about a third of a re-check's nodes: a long fight's 150 or so,
  about 1.5 cents. **His queue is his own** (M1): phase 2's bots ask the host's device first (the engine server only where no
  device answers), and each person's fair-play numbers go to fair play's instance (`fairplay-1`, up to 60 s, not urgent). A try
  at his move takes at most `RECLUSE_ONLINE.searchMs` (15 s, every group's wait included; a group still running then is left to
  the container and nothing more is sent), and is tried again only once answered empty, or past that plus 5 s (lost), so a try
  never goes out while an earlier one could still be running; one lost with the lobby's object (a deploy) is tried again at once
  (Dec 7). **His strength** (Dec 7, Eric: about 2,500 to 2,750, never over about 3,000): `RECLUSE_ONLINE.strength`, `capped` by
  default (fewer nodes a group, one of the moves within a few centipawns of the best), `full` kept (120k, the best);
  `packages/sim/scripts/recluse-strength.ts` measures each against Stockfish's UCI_Elo levels on positions like his boards, with the
  container's own Stockfish 17.1 (`reports/recluse-strength.md`; docs/decisions/2026-12-07-recluse-strength-cap.md). Each of his
  searches is logged with its time and board ("engine server for the Hidden Boss: … board B … in N ms"), and the health view shows his row and the fights that ended with no result (`<day>:recluse-none`,
  today and yesterday). His count never holds his search up: it runs beside the groups, finished under the Durable Object's
  `waitUntil` (the delta review of #683, m1). **His phase 1 moves** stay the devices' (Maia), but one no device answered in its
  window goes to the engine server the same way (`p1-…` searches, his row), and he plays one at the strength the devices were asked
  for (`bossMoveFromScores`: a device's seeded Stockfish pick from the server's numbers), never a random move
  (docs/decisions/2026-11-13-recluse-phase1-pause.md). **A refereed match** (Santa's, Dec 18; [santa-match.md](santa-match.md))
  takes every move of his this way from its first, and the scores of the player's turns too (`rs-…` searches), on its own row
  (`<day>:referee`, the pool `"referee"`): never refused, never the day's budget, counted in the health view.
  The reports measured the re-check with the full-network Stockfish 19 build standing in for the server; the
  container's own 17.1 reads the same re-checks 3.2 points apart on average (`reports/container-accuracy.md`), so
  moving it to Stockfish 19 (built from the browsers' stockfish.js source) is recommended (DECISIONS.md, "The engine
  server's own Stockfish, checked in CI").
- **Solo's re-checks stay with the server first** (Dec 23). `judge-cuts.ts` replayed with each engine as the referee, 4,000 matches, 60 positions:

  | Who re-checks | Top-quarter players cut (19 / 17.1 as referee) | Its search |
  | --- | ---: | ---: |
  | The engine server, 2M nodes | 0.63% / 0.45% | about 3 s |
  | A computer, 2M nodes | 0.63% / 0.45% | 6.5 s here, 11.7 s at half speed |
  | A device, 700k nodes | 0.69% / 0.62% | 1.9 s here, 3.9 s at half speed |

  At the depth that's as fair, a computer takes 2 to 4 times as long; at the fast depth it's probably less fair.
- **Deep checks on players' computers** (`JUDGES.deepOnDevices`) are built and ship **off**: the browsers' lite network
  is less accurate than the server's (`reports/deep-accuracy.md`), and fairness comes first. A device whose re-check
  leaves out only the picks above the first line (an older app's pattern) is never blamed, which a device could copy
  to dodge blame: revisit before turning this on. Follow-up (the online audit, Dec 3): it's about 25 references in `lobby.ts` for a
  switch that's off, and its `capable()` still reads a device's reported speed; finish it (measured speed, the audit) or take it out.
- **Bosses' strength.** `bossMoveFrom` in `runner.ts` plays at a UCI_Elo set from the lobby's ratings (`bossElo`:
  weighted toward the best players, `bossEloOffset`, `bossEloRange`; the raid's tiers `BOSS_TIERS`, `bossFixedElo`;
  each boss's `offset` in `BOSS_ROSTER`; solo's difficulty `BOSS_DIFFICULTY`). Below `bossStumbleBelow` it may slip
  slightly (`bossSlipLoss`). The **blunder guard** (`bossMaxLoss`, `bossMaxLogitLoss`) forbids any move that throws
  material: "It's boss mode, not idiot mode." A power can limit the boss's moves too (it plays the best allowed one).
- **The boss's brain (DECISIONS.md: "A human-like boss: Maia-3 for Ginger", Oct 11; "Every boss on Maia", Oct 12).**
  Every boss plays its normal moves with **Maia-3** (CSSLab, University of Toronto: human moves at a rating), not
  Stockfish, up to the strength where Stockfish must take over (`BOSS_BRAIN`, `bossBrainFor`, `maiaRatingFor`).
  - **The Maia box:** a separate AGPL program (`packages/maia-worker/`, its own README and license): a module worker at
    `/engine/maia/` (the official 23M checkpoint converted to int8 ONNX, 24 MiB, run by onnxruntime-web on one thread,
    about 80 ms a move here). The game only exchanges UCI-style text with it (`HumanUciEngine`).
  - **Its source, on the site** (DECISIONS.md, "The Maia box's source on the site", Oct 14): the box's build writes its
    complete source as `maia-box-source.tar.gz` beside the worker (`scripts/source-archive.mjs`: every box file but the
    model, plus a lockfile cut from the workspace's, `model/README.txt` and `SHA256SUMS.txt`), served at
    `/engine/maia/maia-box-source.tar.gz`; extracted, `npm ci` and `node scripts/build.mjs` rebuild the served files
    byte for byte. The model is linked (served beside it; CSSLab's checkpoint pinned), not bundled again. Stockfish's
    build's source is served the same way: `/engine/stockfish-source.tar.gz`, committed in
    `packages/app/stockfish-source/` (the npm package has none; the build refuses a version without its archive).
  - **The rule** (`BOSS_BRAIN`): the boss's **level** is its strength, plus `crowdMargin` (400) when more than one picks
    the crowd's moves. Maia plays at `maiaRatingFor(level)`: 600 (its floor) up to a level of 1800, 850 at 2000, 1100
    at 2250, 2000 at 2400, held at 2500 from 2650 (`reports/maia-calibration.md`; Eric, Oct 12: the boss clearly
    favored, a crowd or a lone player scoring about 0.30 in plain chess). Below a level of `bridgeFrom` (2400) Maia's
    own draw (`maia-raw`, no guard: Eric) at temperature 0.8, top-p 0.9; from 2400 the light guard (25 points / 2
    logits), from `bridgeStrictFrom` (2800) the strict one (4 / 0.5): the guard follows the level, so a crowd meets it
    sooner (one player never meets the strict guard: Stockfish takes over at a strength of 2800).
    Stockfish's share of the moves follows the strength: none up to `bridgeShareFrom` (2500), then growing in a line to
    all of them (`bridgeStockfishShare`) just under `stockfishFrom` (2800); from 2800 Stockfish, as before. The guards
    veto from the boss's own top-8 search (no extra search): Maia's next likely move, else Stockfish's best. A Battle Tower floor
    draws its own way (`BossBrainCall.draw`: looser on floors 1 to 10, never a gift: [battle-tower.md](battle-tower.md), "In the runner").
  - **Within the powers:** Maia is asked for the allowed moves only (`searchmoves`), and nothing else is played; none of
    its moves allowed: today's Stockfish move. The King's strike, Boingo's funhouse move for the crowd, Hollow's extra
    move and Big Boy's bounce keep their own Stockfish picks; a reply its power's search scored (Wrangler's to the
    showdown's duel: `BossRules.bestReply`, `bossRequest.best`) is Stockfish's best at full strength, Maia not asked;
    Maia's own mistakes replace the slips. **The last checks** (Oct 17; docs/decisions/2026-10-17-power-limits-said-on-screen.md):
    whatever path picked it, `bossMoveFrom` checks its own pick against the allowed moves (any legal move when nothing
    limits him): one that isn't (an engine's answer for another position, a Maia move not legal here) is logged and
    his best allowed move played (`bestReplyFrom`; the first allowed one if that search throws or names a move outside
    them), and the admins' debug line says "pick replaced (not allowed)"; the runner's `applyBossMove` (solo and the
    server) plays the first allowed move for anything else a host sends, and logs it. Every power × brain path is tested
    (`packages/chess/test/boss-power-legal.test.ts`).
  - **Two devices play each online boss move** (Nov 10, `BOSS_CHECK`; 2026-11-10-boss-and-lone-devices.md): his move and the funhouse's go
    to the host and a checker (an up-to-date app, `seeded` at hello; Maia's moves: `maiaReady`, and only with the host's own Maia
    loaded, else no brain to either: `maiaReady` `off` when it fails) with one seed (`bossRequest.draw`: the
    rng, Maia's Seed, and `eloDraw` for Stockfish at a strength, its T scaled by `eloDrawScale` to match UCI_LimitStrength,
    `reports/elo-draw.md`); the checker's request skips his powers' extras on turns that have none. Same move: it plays; two differ:
    the better, but Maia's against a fallback within `maiaGap` (0.25; `bossMove.by` heard on Maia moves only, the server draws the
    bridge share: `bossRequest.share`); a throw (`throwLoss` 0.8; none on a battle drawn looser, `drawLooser`, when a Maia answer is one of the two: a tower floor's first; today an online floor is a party room with no checker, its host's move alone, unvouched) or a junk move: a strike; a missed window: replaced, `missStrikes`
    a strike, one more asked once; a new host: its whole window; none: unvouched; no verdict: the host's, unvouched. His powers' extras
    are always the host's: when another device's move plays, the host is asked for that move's (`allowed: [move]`), and the other's
    only if it can't answer in time. Who loads Maia to check (`BOSS_CHECK.loaders`, 2): drawn as the battle begins among computers,
    tablets whose speed check reaches `tabletNps` (600,000; a touchscreen with a short side of `tabletSide` 700 px or more, `tablet` on
    its speed report: `computerLike`, which also hosts them before phones; 2026-11-30-tablets-check-maia.md) and phones with its files
    saved (a fresh phone or slow tablet never downloads it for this), topped up when a speed check comes in later (a device that
    joined just before the start; Nov 30) while fewer than 2 told are still connected (the host aside), and one more each time his Maia
    move finds no checker. Nobody is told, by a speed check or a reload, once his moves are over (`bossMovesOver()`: his fall, phase 2, the results). `boss-check.test.ts`,
    `delta2-review-fable-b3.test.ts`, `review-fable-b3.test.ts`; online, `maia.spec.ts` (a computer checks).
  - **The landing guard** (Oct 17; docs/decisions/2026-10-17-alfil-sees-the-landing.md; Eric: "can we make the engine
    think, the turn before the pieces land, that they're there?"): on Alfil's move just before his Mammoth Slam's pieces
    land (`landsAfterHisMove`), his moves still come from the board as it is, but `bossMoveFrom`'s `ahead` judges them
    with the pieces down (`landingGuard`): his pick, whichever brain or path picked it but "best", and the
    `slamGuardLooks` (4) highest scored of his own top-8 search are each played, the pieces put down as the rules will
    (`slamAhead`: `landing`, own square or the rules' fallback), and searched at `slamGuardNodes` (30,000), the crowd to
    move; a pick that gives away more than the blunder guard allows there (the King's strike: its own wider guard) gives
    way to the best of them (the admins' line: "landing guard → Stockfish"). A move that ends the game is scored by its
    ending. At most 150,000 nodes on that one move a Slam; no look ahead, no search more. His fusion on that turn is
    weighed the same way (`fuseFrom`'s `ahead`, `alfilBattle.fusionAhead`). Online the boss request carries the pieces
    (`land`, with his move and his fusion only) and the host's device judges; an older app ignores it. The last checks
    above follow it. `packages/chess/test/alfil-landing.test.ts`.
  - **The pass guard** (Oct 18; docs/decisions/2026-10-18-turn-passing-guard.md; Eric: Alfil fused with his queen
    hanging): a power that spends the boss's whole turn (Alfil's fusion, Chub & Chirp's Carrot Patch cast) waits a turn,
    and he plays his move, when passing would lose real material: his evaluation after it (the crowd to move) at least
    `passGuardPawns` (2) below his before it (him to move), in pawns of log-odds (`passScores`, `passLoses` in
    `bosses/base.ts`). On this device's engines (the host's online: the request's `pass`, answered `PASS_WAIT`); the
    server never searches, and with no engine the power comes as ever. The fusion reads the searches its square's pick
    already makes (`fuseFrom`, `tusksNodes`; with the Slam's pieces landing right after it, the position before is
    weighed with them down too: `landingAhead`); the cast searches the position before and after the pass at
    `passGuardNodes` (30,000) each (`castAnswer`). `packages/chess/test/pass-guard.test.ts`.
  - **Never waited on, move by move:** not ready, failed, or no answer in 1.5 s (`timeoutMs`): today's move. A slow
    or old device falls back to Stockfish this way, and a boss meant for Maia to the **easy stand-in** (`BOSS_STAND_IN`, Dec 23, 24: every
    level, every tower floor on Maia, a raid's boss under the bridge band): `easyDraw` over 30 scored moves, blunders too, never past
    `maxLoss` nor a queen or rook given away, a capture `captures` (2) times as likely as its score makes it, about Maia's rate at 600.
    `draw` sets how loosely by the rating. **`ahead`:** his best move
    worth 80% or more, he draws `times` (2) as loosely, as Maia gives a lead back. **`decided`:** at 99% or more, or 1% or less, most of his
    moves score the same and he wandered, so of those that tie he keeps to the engine's first three (the list must be in the engine's order)
    and can still slip. Neither at Maia 1000 or under (`above`: Very easy, floors to 13). Judge a change by what happens after a side is winning
    (`SIM_LOG=1`), not only by the level's average: a table that fits on average can hide a boss who never loses a lead.
    `own` is a boss's own lower limit: never the Hidden Boss, Santa or the Abominable Snowman, and the Stranger only to 1400 (not from
    floor 30). By level: `tower-sim.ts levels`, `reports/easy-stand-in.md`. The runner's
    `standInRating` names the rating; online the request carries it (`easy`), so host and checker draw alike. Only a solo battle's start waits for it (the loading step, below).
  - **Where:** every boss battle, solo (`startBrain` in `solo.ts`, the runner's `humanBrain`) and online (the lobby
    decides the battle's plan once, `bossBrainNow`; the host is told as the intro starts, `bossBrain`, and each boss
    request carries it; the host's device plays Maia's move and the server sends that one move to everyone).
  - **Who:** everyone. `forPlayers` is on since Oct 14 (Eric: "flip it", once the source was published), so players
    meet Maia by the same rule as admins, in every mode; admins also get the Brain picker and the debug line
    (`MAIA_TEST=1` in `wrangler dev` for the e2e). A device that may not run Maia never downloads
    it and plays Stockfish's move as host. `forPlayers` is the only gate: on, a player's device runs the same rule
    (`maiaAllowed`, `soloBrain`; online `bossBrainNow`), with no admin's pick and no debug line.
  - **Loading:** the files are fetched ahead when a battle on Maia may come (the boss menu, a Solo raid's queue, a raid
    lobby on a device that may run it, the Crowd's vote for a boss battle; files the service worker already keeps
    aren't read again), and since Dec 23 as Boss Battle, the tower's clerk or the dungeon opens (`maiaEarly`: an account's, never on a
    data-saver line); the worker ends with the battle.
  - **The loading step, solo** (DECISIONS.md, "Maia's loading step", Oct 14; Eric's iPhone failed to load Maia beside
    the battle's Stockfish): before the intro of a solo battle on Maia (Boss alone, a Solo raid, the Crowd's boss
    battle), the boss screen holds the intro's first frame under a card, "Loading the boss…", with the download's bar
    (bytes of the three files, their sizes written in by the build since live the worker and the WebAssembly come
    compressed; a sliding bar when unknown; the note "Loading the HunChess engine…", no size shown (Nov 11, Eric), then
    "Starting…" while Maia starts (at once when its files are kept), and Leave (before move 1). Meanwhile this device's
    **Stockfish is paused**: its workers end once the work asked for is done (their WebAssembly memory freed), work
    asked for meanwhile waits, and fresh workers start once the step ends (`UciEngine.pause`, `pauseEngines`); Maia's
    model loads only after they've ended. A load that fails short of memory or with no backend is tried once more
    from a fresh worker. At most `BOSS_BRAIN.loadGateMs` (20 s) from the start; then the battle begins whatever
    happened (not ready: Stockfish until it is, as before). If a fresh Stockfish doesn't answer within
    `stockfishBackMs`, Maia is closed and Stockfish started again (the battle needs Stockfish, not Maia).
    `maia-gate.ts` (`MaiaGate`), `startBrain` in `solo.ts`, `BrainLoading.tsx`. **A town bot's game** (Oct 27,
    `town-square.md`) takes the same step before its vote ("Loading the bot…", `BotDuel` with `town` in `duel.ts`), by the
    same rule (`maiaAllowed`), Maia at the bot's rating; until it's ready or if it can't run, the bots' stand-in (`BOT_STAND_IN`), Stockfish above its `upTo`.
  - **Online, unchanged:** nothing waits; the host's device starts Maia as the intro begins (the lobby's `bossBrain`),
    with its Stockfish running (judging, the boss's moves), and plays Stockfish's move until Maia is ready (or for the
    battle, if it fails).
  - **Its memory:** onnxruntime's build is the threaded one (one thread here) and its WebAssembly memory is shared, with a
    4 GiB maximum that a shared memory reserves up front; the box caps it at 512 MiB (`MEMORY_MAX_PAGES` in its
    `model.ts`; the model uses about 70 MB of it). Its load errors come whole, on one line (`errorText`), and a phone's
    admins' line wraps (a computer's pill stays one line, the whole text on hover).
- **Judging with a power.** When a boss power limits the crowd's moves, the best move is the best of the allowed ones
  (`judgeTop`, `judgeCandidates`, `allowedSearch` in `boss-powers.ts`); Grex's fire counts a piece left to burn as
  gone (`fireJudged`). Shared with the `god-king` lane by agreement.
- **Judging past a power: Sawyer's Saw Swap** (Eric, Nov 21; docs/decisions/2026-11-21-saw-swap-judge.md). While his swap
  is still to come, every crowd move that would set it off (a check with his king on his half where `sawSwapFen` is legal;
  never a mate, a draw, the move cap, a tower floor with `sawSwapInTower` off, or a side of several bosses) is scored on
  the board after the swap, him to move: the runner's `judgeAfter()` (the hook `BossRules.judgeAfter`,
  `sawyerBattle.judgeSwaps`) lists those moves with their boards; the lobby sends them in the job (`swap`), in the
  prefetch's `fens` and in the boss view (`powers.swap`); the device that scores (solo, the host, each judge) searches each board
  with the turn's own top-moves search (`swapScores`: prefetched, so no wait at scoring) and reports the crowd's side of its best
  line (`swap`, `swapped`). The runner folds them in once, in `resolveBoard` (`swapJudged`), for the moves it finds set it off
  itself; the bots, solo's and online's hints and eval bar rank with them (`swapIn`: such a move outside the bots' top moves joins
  them when it scores above their best). The re-check works on the final numbers, never searching such a move (`recheckView`,
  `recheckAnchor`: anchored on the judge's best, or the best of the other moves when that's one of them), so the engine server never
  sees one. **Trust** (the review of #863): the look counts only where two devices gave it exactly alike (two judges agreeing, two
  of three); a lone judge's with the engine server on, a dispute's verdict or fallback without the other judge's look alike, and a
  newer app's beside an older one's are scored as plain chess, the bots too (`plainOf`, `lookTrusted`, `agreedBoard`; every report
  with a look scores the bots' plain picks as well, `plainBots`). An older app's report without the look abstains on it
  (`boardsAgree` compares the two as plain chess: no disagreement, no strike, and a bot plan made either way stands). The host
  scoring alone, a lone judge with no engine server and solo keep it (their word stands for every number). Cost: one search per
  qualifying move on the scoring device (about 0.5 a turn, 1.6 on a turn with any, in a random-playout count), never the engine
  server's.
- **Brilliant moves** never come from a power-up move.
- **Chess960 (Fischer Random)** (DECISIONS.md, "Chess960's rules", Oct 14): the rules foundation for the hidden boss's
  phase 2, not wired into any boss yet. A Chess960 position is a FEN whose castling field names its rooks by file
  (Shredder-FEN: "HAha", "HFhf"); `UciEngine` and the engine server switch `UCI_Chess960` on just before one and off
  before the next normal position, judged from the FEN (a normal search sends exactly the commands it always did).
  With it on, Stockfish writes castling as the king taking its own rook (e1h1), which is how our Chess960 rules
  (`packages/chess/src/chess960.ts`) write it, so its moves need no translation; scores, top moves and `playAtElo` work
  as they are. `rules.ts` routes Chess960 positions to those rules (normal ones run chess.js as before), so the judge's
  `scoreAfter` fallback works on them too.
- **Legal moves, fast** (Dec 3): `legalMoves` reads chess.js's internal generator, as Squads' boards did, since its public
  verbose moves build each move's SAN and two FENs (about 1 ms a position). Same moves, same order: `rules.test.ts` holds them to the
  public API. [2026-12-03-duel-detection-cost.md](../decisions/2026-12-03-duel-detection-cost.md).

## Where the code is

| What | Where |
| --- | --- |
| UCI, top moves, scoring moves | `packages/chess/src/uci.ts`, `node.ts` |
| The judging job, the board's numbers | `packages/chess/src/judge.ts` |
| Re-checks, the boss's moves, bot picks | `packages/chess/src/runner.ts` |
| The pass guard (a power that spends his whole turn) | `PASS_WAIT`, `passScores`, `passLoses`, `passAnswer` in `packages/chess/src/bosses/base.ts`; `fuseFrom`, `landingAhead` in `alfil.ts`; `castAnswer` in `hopper.ts`; the request's `pass` in `lobby.ts` and `net.ts` (`hostPick`) |
| The landing guard (Alfil's Slam) | `landingGuard`, `BossAhead` in `runner.ts`; `landsAfterHisMove`, `slamAhead`, `alfilBattle.fusionAhead` in `packages/chess/src/bosses/alfil.ts`; the request's `land` in `lobby.ts` and `net.ts` (`hostBoss`) |
| The browser's engine pool | `packages/app/src/engine.ts` |
| Many judges (lobby side) | `packages/server/src/judges.ts` (pure helpers), the flow in `lobby.ts` ("Many judges") |
| The engine server | `engine/`, `packages/server/src/engine.ts` (`containerScore`: the one way in; `serverJudgeAt`: the judges' requests in groups, `judgeGroups` and `mergeGroups` in `judges.ts`); routes `/api/engine/ping`, `/api/engine/score`; its CI check `.github/workflows/engine-container.yml` (`packages/chess/test/engine-container.test.ts`) |
| The positions refused (rules, cases) | `stockfishRefuses` in `packages/chess/src/uci.ts`; `packages/chess/test/stockfish-refuses-cases.ts` |
| Ratings from move losses (`openRating`: a boss battle's "Est. rating", open positions only) | `packages/core/src/rating.ts`, `rating-curve.ts` |
| The boss's brain: the rule, the text client | `packages/chess/src/boss-brain.ts`, `human-uci.ts`; `bossMoveFrom` in `runner.ts` |
| Maia in the browser (start, prefetch, free) | `packages/app/src/maia.ts`, `boss-brain.ts` (who may run it; the admins' `?brain=` link), `solo.ts` (`startBrain`), `net.ts` (`useBrain`, `hostBoss`) |
| The loading step (solo): Stockfish paused, Maia alone | `packages/app/src/maia-gate.ts`, `components/BrainLoading.tsx`; `pauseEngines` in `engine.ts`; `UciEngine.pause` (`uci.ts`), `HumanUciEngine.loaded` |
| The online plan | `packages/server/src/lobby.ts` (`bossBrainNow`, the `bossBrain` message, the boss request's `brain`) |
| The Maia box (AGPL: worker, conversion, model) | `packages/maia-worker/` (README.md), built into `/engine/maia/` |
| The engines' source archives | `packages/maia-worker/scripts/source-archive.mjs` (→ `/engine/maia/maia-box-source.tar.gz`); `packages/app/stockfish-source/` (→ `/engine/stockfish-source.tar.gz`, copied by `vite.config.ts`) |
| Chess960: start positions, rules, SAN, perft; `UCI_Chess960` | `packages/chess/src/chess960.ts`, routed from `rules.ts`; `setPosition` in `uci.ts`; `engine/server.mjs` |

## Settings

`engineNodes`, `recheck*`, `boss*` (strength, stumble, slip, blunder guard), `BOSS_POWERS.slamGuardLooks` and
`slamGuardNodes` (the landing guard), `BOSS_BRAIN` (Maia; its loading step:
`loadGateMs`, `stockfishBackMs`, `downloadMb`), `BOSS_TIERS`,
`BOSS_DIFFICULTY`, `JUDGES` in settings.ts; Worker variables `ENGINE_DAILY_SEARCHES`, `ENGINE_OFF`.
The engine audit of Dec 23 (what was measured, and each call made on it): `reports/engine-audit-2026-12-23.md`.

The launch plan for `ENGINE_DAILY_SEARCHES` (Dec 18; nothing changed yet) is `reports/engine-budget-plan.md`: what each row of the day's
searches pays for, what a search and an awake instance cost, demand at 100 to 10,000 daily players, and four steps (measure, pace the
live audits, 6,000 at launch, two engines on `standard-3`), the money ones waiting for Eric.

## Tests and tools

- Unit: `packages/chess/test/uci.test.ts`, `stockfish-refuses.test.ts` (each rule against the real engine, on the
  cases in `stockfish-refuses-cases.ts`; never a real game's position, Chess960 too; never sent), `judge.test.ts`, `boss-guard.test.ts`, `top-cache.test.ts`, `bots.test.ts`,
  `packages/server/test/judges.test.ts`, `engine-server.test.ts` (a refused position never reaches the container, from
  any path; a legal one does, Chess960 too). (Engine tests run real Stockfish.)
- The audits and lone checks: `judges-audit.test.ts` (its harness for k devices, with bystanders and the host scoring: `judges-ring.ts`,
  for counting draws and marks, never a lie's points; `timed` gives people the real time to pick; "the review of #1508": a job waiting
  for devices that dropped it, those back topping it up, never a benched one; B1's on Classic's 8 jobs, a job whose last device another
  job put at its limit settled at once), `lobby-do-judges.test.ts` (through the
  Durable Object: a spent budget is a refusal and its audit queued for a replay in D1, a D1 error a rest and its audit owed, audits due
  once the server is set up, an audit over 8 moves searched in groups), `judge-replays.test.ts` (verify after: the queue, a replay alike
  and one that strikes, our own run before any strike by distance, a lone answer's, a host that's behind striking no one, the residents' loop, its Stockfish the Dockerfile's;
  `judges-audit.test.ts` "verify after" has the lobby's side), `match-end-save.test.ts` and `lobby-do-mode-ranks.test.ts` (an unaudited player's pay and rank). **Every
  test's and sim's engine server** answers through `packages/server/test/engine-fake.ts` (the container's 8 moves behind serve's own
  split): a new fake that answers any number of moves is the bug four rounds missed. Audits a match by lobby size and rule:
  `npx tsx packages/sim/scripts/judge-audits.ts [seeds]` (about a minute a seed). Players marked by a healthy server, a blip, a spent day
  and an outage, and the judges' requests' groups and wait: `npx tsx packages/sim/scripts/judge-marks.ts [seeds]` (about 5 minutes a seed).
  The host's replays against the engine server, and honest devices against native 17.1: `packages/sim/scripts/judge-replay-parity.ts`
  (record, score, summary: about 10 minutes per 150 jobs on 3 cores; `reports/judge-replay-parity.md`).
- Close calls when the engine server can't: `device-recheck.test.ts` (every path, a stake, liars, silence, the replay), `lobby-do-judges.test.ts` (the host alone);
  the cuts: `deep-accuracy.ts phones`, then `judge-cuts.ts 600` and `judge-cuts.ts people 8 3000` (by lobby size).
- The best move (a pick above the first line): `packages/chess/test/best-move.test.ts` (solo, the lobby's numbers, a
  judge's board, the re-check's targets and anchor, other re-checked picks, the exchange check, the God King with and
  without a re-check, every judge alike), `packages/app/test/host-score.test.ts` (the host), `judges.test.ts` ("the
  best move is the highest-scored pick": two judges, the engine server's re-check, devices' re-checks, an older host,
  an older app's device beside this one's, any other omission from a re-check still blamed), `bestOf` in `packages/core/test/scoring.test.ts`; `e2e/boss-dock.spec.ts` (the dock's
  "Best move · You: …", and the verdict whole at 320/360/390 px).
- e2e: `e2e/judges.spec.ts` (with containers off); `e2e/sawyer.spec.ts`'s last test (a refused position never sent;
  a worker's exit kept off the page, the engine answering on).
- Chess960: `packages/chess/test/chess960.test.ts` (perft against the published table, each castling rule, FEN, SAN,
  random games against chess.js), `chess960-engine.test.ts` (the commands sent, Stockfish's FEN, perft and moves
  against ours, scoring and `playAtElo` on Chess960).
- The container: in CI, `engine-container.yml` (the image built, its own Stockfish over HTTP on every refusal case,
  each case's verdict in the run's summary, and one search as the game asks, 2M nodes: about 2.5 s there); Docker
  locally (`ENGINE_IMAGE=<tag> npx vitest run packages/chess/test/engine-container.test.ts`, skipped without it); or
  live via `/api/engine/ping` and `/api/engine/score` with the Access service-token headers (never print their
  values). `npx tsx packages/sim/scripts/container-accuracy.ts` (Docker) sets its numbers on the re-checks against
  the Stockfish 19 stand-in of `reports/deep-accuracy.md` (`reports/container-accuracy.md`).
- The brain: `packages/chess/test/boss-brain.test.ts` (the rating lines, the bridge, the brains' choices with made-up
  candidates, the fallbacks, the text client), `maia-bosses.test.ts` (every boss's Maia path in a battle),
  `packages/server/test/boss-powers-lobby.test.ts` ("the boss's brain online"); `packages/app/test/maia-players.test.ts`
  (`forPlayers` on: a player's boss on Maia by the rule, solo); `packages/app/test/maia-gate.test.ts` (the loading
  step: Stockfish first, the time limit, the one retry, leaving; the bar's sums; `downloadMb` against the files);
  `packages/chess/test/uci-pause.test.ts` (`UciEngine.pause`, its revive; `HumanUciEngine.loaded`);
  `packages/maia-worker/test/` (the encoder against the official tokenizer, the protocol and its whole error text, the
  int8 model in onnxruntime-web and its capped memory, the source archive);
  `packages/app/test/engine-source.test.ts` (Stockfish's archive); `e2e/maia.spec.ts` (also: both archives served; the
  loading step: Stockfish's workers ended before Maia's load and no search in it, then the battle on Maia; a missing
  model: the step gives up, Stockfish plays, the line says why);
  `npx tsx packages/sim/scripts/maia-calibration.ts` (`reports/maia-calibration.md`), `maia-sim.ts`
  (`reports/maia-boss.md`).
- The landing guard: `packages/chess/test/alfil-landing.test.ts` (Eric's position on the real engine: the queen
  capture a landing pawn punishes, played before, not with the guard, Maia's pick too, and in a battle; the rule and its
  margin, the strike's wider one, a game's end; never a move illegal on the board as it is, a capture of a piece in the
  air never weighed; no search more with nothing due, and only on the move before they land in a battle; the fusion
  weighed with them down), `packages/server/test/boss-powers-lobby.test.ts` ("Alfil online": `land` with that move
  only). Its numbers: `reports/alfil-sim.md` ("The landing guard").
- Sims (`packages/sim/scripts/`, write to `reports/`): `judge-accuracy.ts`, `judge-cuts.ts`, `judge-determinism.ts`, `judge-extra-moves.ts`,
  `best-move-gap.ts` (how often a pick scores above the first line, and what a like-for-like search says),
  `many-judges.ts`, `deep-accuracy.ts`, `container-accuracy.ts` (Docker), `deep-timing.ts`, `boss-blunders.ts`,
  `boss-sim.ts`, `calibrate-rating.ts`.
- `boss-sim.ts` repeats itself given its seed (Nov 30): each game's Stockfish has its clock pinned by the seed and the game
  (`createNodeEngine`'s `clock`, `src/node-clock.cjs`), since Stockfish seeds its UCI_Elo draw from the clock. Before and
  after a boss change, the same seed gives the same numbers; `raid`'s patch `{"noTimes": true}` writes the wall-clock
  timings as 0 so rows compare byte for byte. `npx tsx packages/sim/scripts/boss-sim-repeat.ts` runs a short raid twice and compares (about 40 s);
  `packages/chess/test/node-clock.test.ts` guards the pin. Time-limited searches (the gardener's waterings, the tiger's
  hoops) repeat only while they finish within their limits, as they do at the sim's settings.

## Rules for this area

- Never compromise the game; use players' devices wherever they can do the job; the servers only when truly needed,
  and then without skimping (Eric's computing priorities, `CLAUDE.md`).
- A power that changes the position outside a move (a piece added, removed or moved) never makes one Stockfish
  refuses (`stockfishRefuses`): check it there, as Sawyer's `splitRoom` does; the engine's own check is the last line.
  That includes castling rights: a rook or king moved or removed takes its rights with it (`withoutPiece`, Pig's
  `fenWith`).
- A new kind of position to refuse (or let through) goes in `stockfish-refuses-cases.ts`: `npm test` checks it against
  the browsers' Stockfish 19, `engine-container` against the server's. A change to `engine/` (a new Stockfish, say)
  runs that check: keep it green.
- Every search sent to the engine server goes through `containerScore` (`packages/server/src/engine.ts`), never a
  `fetch` of its own: it's where positions Stockfish refuses stop.
- Money is Eric's: never raise `ENGINE_DAILY_SEARCHES`, the container's size or count, or add a paid service without
  asking, with a monthly estimate.
- Measure before and after: a judge or boss change comes with a sim's before/after table in `reports/`.
- Never break the fallback: every server path degrades to the host's own engine.
- "The engine's best move" is the line with the highest score, not the first line. A board's best is `bestOf`'s,
  named in `resolveBoard` after any re-check; the re-check's choice of moves is `recheckTargets`'s, the same for every
  judge. Neither is worked out anywhere else.
- Stockfish's output goes through `searchLines` (`uci.ts`, the same in `engine/server.mjs`; keep the two the same): a
  slot's last exact line may name another move, so a move listed twice is read again by move (DECISIONS.md, "The
  engine reader", Oct 14).
- The Handbook never explains the judge, the re-check or the boss's brain (Eric, Dec 1: "people can steal"); only that moves are checked in more than one way. The full explanation is in the internal handbook (`packages/app/internal/faq-content.ts`, `docs/internal/handbook.md`), never shipped; a change to how they work changes its words in the same PR.
- The Maia box stays a separate program: nothing in the game imports it, and nothing in it imports the game; only
  text goes between them (Eric's license decision). Its source is public (`/engine/maia/maia-box-source.tar.gz`): a
  new file in the box lands in the archive by itself, and nothing from the game may go in it (its test checks).
- A new Stockfish version needs its source archive in `packages/app/stockfish-source/` first (the build stops
  without one; its README says how it was made).

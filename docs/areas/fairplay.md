# Fair play

Lane: `fairplay`. The reviewer's brief: `docs/fairplay-reviewer.md`. The numbers behind the thresholds:
`reports/fairplay.md`.

## How it works today

- **Signals come from the server's own judged data** (the judges' or the engine server's scores for each human pick),
  never numbers a browser makes up: strength, hard finds measured against the crowd, timing. The one exception is the
  look-away count (only the browser can see the page hidden), weak evidence that can add a few points, never ban.
- **Recording.** During a match the lobby records each human pick's signals (`noteFair`, the `fair` record). Turns a
  boss power touches (`powerTurn`) don't count (Big Boy's toy blocks only on a turn they take one of the crowd's legal moves
  away, Eric's (b), Nov 18: his tower stands nearly every turn, so before that his battles gave no signal turns;
  [docs/decisions/2026-11-18-bigboy-powerturn.md](../decisions/2026-11-18-bigboy-powerturn.md)), nor a crowd move a power crossed out after it was played (Folio's
  Revision: the runner asks `BossRules.crossedOut` after the move and marks that round `power` in its report;
  [docs/decisions/2026-10-27-folio-rules.md](../decisions/2026-10-27-folio-rules.md)). Where a boss's judge changes the numbers (Chub & Chirp's carrot race),
  a turn counts only when the engine's best move is also the race's best move, and is then recorded with the engine's
  own numbers, as any turn without the race (the runner's `resolveBoard` and its `fairScored`); the other race turns
  don't count (about 4 in 5 of those not already decided, in the review's sample:
  [docs/decisions/2026-10-18-carrot-patch.md](../decisions/2026-10-18-carrot-patch.md)). Nor do picks made with the
  engine's moves on screen that the game showed: a power-up (`powerUp`), or Squads Mercenary's Stockfish token
  (`engineToken`: sanctioned help, skip reason "engineToken"). Squads is recorded too: "Squads" below.
- **Premoves** (chess.com's, Oct 28; [docs/decisions/2026-10-28-arrows-and-premoves.md](../decisions/2026-10-28-arrows-and-premoves.md)):
  a premove plays the moment the turn opens, so its think time is a round trip, not thinking, and a premoved hard find
  would read as a fast one. The rule: a pick is marked a premove only if the server had that move before any browser
  could know the position it's played in. The app tells the lobby its first premove ahead (`premove`), kept only while
  the player can't pick, under the lobby's premove seal (`premoveSeal`: up as each round opens, its picks live to the
  watching team, and at every boss step, which the host's browser decides); the round they next pick in takes it as it
  opens only if it was told under an older seal (`takePremoves`). A pick that plays it, says so (`pick`'s `premove`) and
  comes within `FAIRPLAY.signals.premoveMs` (2 s) of the clock's start is marked (`FairMove.premove`), and left out of
  timing only (fast hard finds, the time-difficulty correlation); strength, evidence, streaks and the deep re-check count
  it as any pick. Anything else is timed as every pick was before premoves (a premove made while the boss thinks, or
  while the other team chooses, is). The review page shows "(premove)" by its time. 1 v 1 has no timing signal (below), so
  nothing there is marked.
- **Squads** (Dec 2; [2026-12-02-squads-fairplay.md](../decisions/2026-12-02-squads-fairplay.md); `squads-fair.ts`): every person's
  pick is a `FairMove` as a 50 v 50 pick is, read by the same score. Its numbers come from Squads' own device work (the lobby's
  `askFair`, `fairDue`): the board's top moves (the half's bot work when it has them), then each pick outside them scored from the
  position after it, on idle devices only (never ahead of the bots' work), the picks' own squad last, waiting for two parties' answers
  when two parties' devices are up. The pickers' own parties' devices are never asked (`fairDevices`), numbers that rest on one of
  their devices never count, read as the job settled (`trustedFor`, the job's `by`), a twin's bot work is never reused, and a board no
  other party could judge isn't asked. A pick outside the top moves with no trusted score of its own is recorded at the top's lowest
  (a lower bound on its loss), unless that bound would read as a find. Wrong answers to this work stop only the device's fair-play work
  (`fairStrikes`), and a device holding it is asked for the bots' work after the others in its tier. Only accounts' picks are
  recorded. No crowd (teammates see each other's picks), so the score reads strength, the no-crowd evidence and streaks. Skipped: a
  Stockfish token's lines (`engineToken`), blocks that took moves away (`power`), a teammate's same pick made first, on screen
  (`teammate`, bots included; not at the same millisecond), admins (their Cheat lines never reach the server; under `SQUADS_TEST`,
  local and e2e only, everyone else is recorded), and a lobby a test control touched. Squads has no premoves. The picks are kept in
  the lobby's record under their own storage key, "fair" (written only when picks were added or taken out), and go in with each
  result (`writeReward`, once a lobby), then leave the record. A result waits up to `SQUADS_LOBBY.fairHoldMs` for its person's picks
  still with the judge (`fairOpen`, `writeRewardQueue`), so a match's last half goes in with it.
- **Someone who resigns mid-match** (or is gone too long) has their match's signals recorded with their result as
  they leave (`takeLeftResults`, queued by the Durable Object's `queueResults`, once per lobby: `since`), as everyone's are at the end.
- **The suspicion score** turns a player's evidence into a level; every threshold is in `FAIRPLAY`.
- **A case** is one player's file. Its status: **watch** (recorded only), **review** (a person or the automated
  reviewer decides; meanwhile their online results are held off ranking and `eligibleForRanked` says no), **pool** (below), **banned**
  (can't sign in at all: below; appeals by email to support@hunchess.com, a person decides; any lifting of a ban decides its open
  appeal with it, overturned, in one batch (`setCase`; its reply the person's note for the player, the appeal's reply or "A person lifted the ban on your account."; an old appeal a guest brought in, its ban lifted before, is overturned alone); their sign-in identities are kept
  hashed so a new account with them is banned too, and a device they played from puts new accounts in review), **cleared** (held
  results count again), **closed** (a watch with nothing new for `FAIRPLAY.evidenceDays`).
- **A ban means you can't sign in** (Eric, Nov 13; [2026-11-13-ban-blocks-sign-in.md](../decisions/2026-11-13-ban-blocks-sign-in.md)):
  - **Signing in** to a banned account (an emailed code, Google, a test account's script) is refused once the identity is proven
    (`signInBan`): the ban answer, no session made, an emailed code spent. The check waits for the proven identity (the code right, Google's answer), never the code's sending: refusing earlier would tell anyone who typed an address that its account is banned. It comes before the age question. So is ban evasion: an account whose identities a banned
    account had, or that would take Google's verified email that is a banned account's address (banned by evasion as it signs in);
    an identity new to us that a banned account had (its own new account, banned by evasion, made once the sign-in can finish,
    behind the age question: `evasionAccount`; a person can clear it). A refused sign-in ends whatever session the browser carried.
  - **The ban gate** (`ban-gate.ts`, run by the Worker before every `/api/*` route, the lobbies' WebSockets included; not the admin
    pages): a session of a banned account gets the ban answer. Each instance keeps a "not banned" answer per session
    `FAIRPLAY.banCheckMs` (60 s; `ban-cache.ts`), so the live line's and the town's polls need no database read most of the time; a
    ban made on the same instance counts at once (`setCase` forgets its answers). A session that's gone or expired: its token is
    forgotten in presence's cache too, so no route serves the banned account from it.
  - **Page URLs** are the app's static files, served without the Worker, so the gate enforces on the API (everything the app can do
    online) and the app draws the ban screen on every URL. Running the Worker for every file would cost a Worker call per file for
    every player.
  - **The ban answer:** 403 `{banned: true, message}` (core's `BANNED_LINE`: "Your account has been banned. For more information,
    email support@hunchess.com.") with the `x-hc-banned` header, the browser's session ended (whatever account), the browser marked
    (`hc_banned`, the banned account's id). The Worker never takes a mark away over a route's own ban answer.
  - **The mark bans the whole device** (Eric, Nov 13: "If you get banned and your sister gets upset about it, so be it"): while
    its account is banned, every request from that browser gets the ban answer, the sign-in's own routes included, whatever session
    it carries (another account's is ended). Lifting the ban takes it away on the next request (the account signs in as before);
    clearing the browser's data clears it too.
  - **The app** (`ban.ts`) watches every answer for the header and draws only the ban screen (`FairPlay.tsx`: the line, the
    address a mailto link, and nothing else: no sign-in, menus, town, solo or chat) on
    every URL. The device remembers it (`brc.banned`) and asks the server while the screen is up (at load, a minute after each ban
    answer, 5 s doubling after a failed ask, at once when the page is back in view or online), leaving it once the server lets the
    browser in. The appeal form and its routes are gone; the admin side (lift, old appeals) is as it was; its button says "Ban
    (can't sign in)".
- **The engine pool** (Eric, Nov 10; [2026-11-10-engine-pool.md](../decisions/2026-11-10-engine-pool.md)): detection's ban level (one
  deep-checked match past every one-match bar, the two-match path, or sustained strength: the 5 newest matches of 8+ counted moves
  averaging 3,000 (`levels.poolStrength*`; the judges' numbers alone, so under `enforcement: "ban"` it opens a review, never a ban); Nov 11, [2026-11-11-near-best.md](../decisions/2026-11-11-near-best.md)),
  or a new account with 2 of its first 10 matches at the one-match ban bar (`FAIRPLAY.pool`), quietly: every queue seats them only with pooled players or bots (`mayPlay`, `queueName`'s `engine`), and matchmade
  lobbies turn away the other side's newcomers ("This match has already started."); results not held, their profile as ever, public rankings
  leave them out (`NOT_POOLED`), evidence kept and deep-checked in full. The review page's `pool` tab (grouped queries, never one a player):
  why, the evidence, how they do there (hints: in-pool engine play first; "crushed" only from 1 v 1 against the pool; a strength drop), Release,
  a JSON download (50 players a file, no emails). **Out** (Nov 30): a person's Release; "Looks human now: Release?" (the tab, the digest) once the newest 10 pooled, each deep-
  checked, average 2,200 or less with no more top-3 or engine-like picks than honest players that strong (`FAIRPLAY.release`), none at the bar, never on a second pooling; any person's decision out of the pool but a ban (`setCase`) starts 30 days of checks at once (`RELEASE_WATCH`) and is a decision, a Watch too, so the pooled matches don't count again.
- **The boss results guard** (Nov 30; `fairplay-bosses.ts`, core `boss-guard.ts`, `FAIRPLAY.bosses`): every boss battle is a `fairplay_bosses` row (online: who hosted
  him, checked or why not; shown, never weighed; a Boss alone game left: its loss); the schedule takes the longest waiting and weighs Boss alone and tower wins against
  online strength (none counts as 1,800; one from under 5 judged matches 400 above its reading, up to 1,800 (a reading of 1,800 or more counts as read); quick wins only against bosses they'd probably lose), flagging only the extreme: the `bosses`
  tab, a player's page ("Weigh now", Clear), the digest, `NOT_BOSS_FLAGGED`. Never a ban or the pool. A weigh marks its rows read only with its verdict (one batch
  with the flag; rows recorded during it wait), so a failed one is weighed again next run. About 6 queries a player, up to 302 a run beside the deep re-check;
  at most 50 players a run (`perRun`), so about 4,800 a day: past that, each player is weighed less than daily. Old battles go every run, whatever a weigh does.
- **Each banned account keeps its own identity rows** (`fairplay_identities` is keyed by identity and account), so
  clearing one forgets only its own: another ban with the same email still catches new accounts, banned owners
  first. For an account cleared by a person or the reviewer (its latest "cleared" line in the log), `banCheck`
  leaves out the rows written by then (that clearing weighed them) and the rows of accounts banned by evasion (they
  only repeat a ban). So a cousin cleared of an evasion ban stays cleared through a report, a watch or its closing:
  those open a watch or a review, never a ban. A real ban of another account with its identity after the clearing
  catches it. A watch closing on its own doesn't count as a clearing. An account never cleared counts every row
  ([docs/decisions/2026-10-16-integrity-followups.md](../decisions/2026-10-16-integrity-followups.md)).
- **A guest's file follows it** when it signs in to an existing account, in the sign-in's one batch
  (`fairPlayMoves`, `fairplay-schema.ts`): its reports (made and about it), log, judged matches, appeals, device
  markers and boss battles (unread, their strength cleared, so they're weighed afresh) become the account's; its log lines are marked "guest …". A guest's open appeal goes if the account has
  one open. Its case does too if it's open or a ban and stricter than the account's (a cleared or closed one stays
  behind), with what opening it does (evidence kept, holds, a ban's identities). A guest's decision never becomes the
  account's (unless it's a ban). Signing in never sheds a case.
- **Reports** never ban anyone: they raise a player's review priority and record their moves. A report of a line in
  the town square's chat ("Offensive chat", Oct 28: [chat.md](chat.md)) carries the line's text and time, read from the
  server's room, and the case page shows it under Reports. The automated reviewer's API gets that report without the
  words and refuses to let it clear such a case: a moderator reads the line first. A test account's reports
  (`users.test`, [accounts.md](accounts.md)) never count toward the reporters that put a player in review.
- **Residents** (Nov 25; [accounts.md](accounts.md)): their matches are recorded as anyone's, with what detection would have done in
  `fairplay_matches.would`. Detection, reports and evasion never open or move their case (`setCase`, `raiseCase`; a person still can); their
  own reports are dropped; a report of one is kept, with no case; never pooled; the deep re-check skips them. A real person's crowd
  (`crowd`, `crowdFound`, `picks` in their judged moves) leaves residents' picks out; a resident's own rows keep everyone.
- **Deleting an account never gets around fair play** (`account-data.ts`; [accounts.md](accounts.md)). A banned or
  in-review account's case, log, hashed identities and device markers stay under its old id; its judged moves, match
  summaries and appeals go. A new account with one of its identities is banned again, or goes to review (`banCheck`).
  The review page shows it as "Deleted player", and a person can still decide it (the automated reviewer can't: 409).
  Lifting a ban, or deciding a review any way but a ban, forgets that account's identities (not another's). An account fair play hasn't acted on leaves nothing in fair play's tables.
- **A ban needs the deep re-check:** a flagged player's counted moves searched again on the engine server (its own
  instance, `fairplay-1`, its own daily budget, from the Worker's schedule: cases in review at once, the rest
  off-peak), over every legal move in groups of at most 8 (`moveGroups`, as 1 v 1's check), never the judges' list, which a device
  sent (Nov 10); a position's whole budget taken before its first search, and outside a review, a ban or the pool a match only as far as
  `levels.banMatchChecked` (8) moves (a review queues the rest: `setCase`). The judges' quick numbers can open a review, never a ban. **Detection never bans since Nov 10**
  (the outside review's finding 3): at the ban bar it pools (`FAIRPLAY.enforcement: "pool"`); bans are a person's. A move in a position Stockfish refuses is
  passed over (the engine server never gets one: [engine.md](engine.md)), so it can't stop the queue.
- **Near the engine's best** (Eric, Nov 11): a deep-checked pick counts as the engine's best at rank 1 or within `deep.nearBestLoss` (1 point)
  of it (`nearBest`): the share bars read that, and the evidence never counts such a pick as "neither". The review page says "82% near the
  engine's best" and marks a move "≈ engine". Summaries from before are worked out again from their stored deep results by the schedule, once
  each (`recountDeep`, matches played before `RECOUNT_BEFORE` only: remove both after a week of catching up nothing). Its numbers: `reports/fairplay.md`, "Near the engine's best" (`fairplay-maia.ts`: Maia 2200-2600 people).
- **1 v 1** (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; [ranked.md](ranked.md);
  [2026-12-01-duel-detection.md](../decisions/2026-12-01-duel-detection.md); numbers `reports/fairplay-duel.md`; settings `FAIRPLAY.duel`):
  every ranked game is checked automatically. The fix round after the review of #1120 and the one-game fast path (Eric, Dec 1: "A
  cheater using every engine move should be flagged in about 25 moves, not 10 games"):
  the same decision note. v2, the human-move check, the anchor, the look-back, the delta review's fixes and the v2 review's (the honest
  number is the held-out one): [2026-12-01-duel-detection-v2.md](../decisions/2026-12-01-duel-detection-v2.md). Past Maia's range (top
  players: runs of games with their own bars, the engine server's full-depth check) and what was measured for part-timers:
  [2026-12-01-duel-detection-top.md](../decisions/2026-12-01-duel-detection-top.md).
  - **Both devices score it** (a game between two people). A finished ranked game's outcome names the plies to score (`judge`: from
    the book on, both sides', at most `maxPlies`; `judgeAsks`); each player's app scores them with the judge's own job (the top 8 at
    the game's engine budget and the pick: chess `duel/judge.ts`, app `duel-judge.ts`, on its own engine, a dozen plies a post) and
    posts the raw numbers to `POST /api/1v1/judge` (`acceptJudging`: a player of the game only, until it settles; each report worked
    out by `judgedBoard`, one that doesn't hold together dropped; kept in `ranked_1v1_games.judged` by the poster's side). The answer is
    only `{ settled }`, never what was kept (so a forger can't test their reports).
  - **Against a resident** neither app is asked: our residents' program scores the person's moves (`scripts/residents/judge.ts`: the
    same job on the same WebAssembly build in Node, its own Stockfish process; `GET /api/admin/residents/judge` lists the games oldest
    first, `POST` the numbers as the game's resident: `residentsJudgeList`, `residentJudging`). Its numbers are ours, so they count as
    agreed (`src` "resident"). A game it hasn't scored waits `residentWaitHours`, then settles as missing and goes to the engine
    server: never dropped. Between two residents nobody is checked (settled at once). Cost: [ops.md](ops.md), "Residents". The list
    reads past games with nothing left to score (settled on the spot) before its limit, and a game settled as missing still takes the
    program's late numbers while its person's side waits for the server (the delta review's S-c). One judge loop per core but one, each its
    own share of the games (`slot` of `slots`, N-a); a game whose numbers it posted is asked again only after 10 minutes.
  - **The human-move check** (v2; Eric, Dec 1: "we can actually build something better"): every settled game's people's moves are priced
    by our residents' program with Maia-3, the model of how people at each level play (`scripts/residents/human.ts`, its own Maia process
    on the residents' host: about 80 ms a position, 2 s a side; `GET /api/admin/residents/human` lists the sides waiting, with each ply's
    scored moves near the engine's best and good: `residentsHumanList`; `POST` Maia's chances summed over each, and its chance of the
    move played: `residentHuman`; `h` on the side). The list's order is `human_wait` on the game's row (the v2 review's S3, S4): 1 a
    side's own prices (new games, and games the engine server checked), 2 the look-back's, 3 only what the program failed on, the oldest
    first in each. A side the program can't price is posted back as failed (`hf`, or `hbf` for the look-back's) and listed after the
    rest, so it never holds the others up; priced later, the mark goes. Not on players' devices: phones (most
    players) can't run Maia beside their next game, and a player's own device can't price their own moves, so our host would be needed
    anyway; the same build gives the same numbers to the last digit (`residents-human.test.ts`). Each side is read against **who they
    were going in** (`L`, core `duelAnchor`): the lower of their rating now plus `human.anchor.rdTimes` deviations and their rating
    `human.anchor.games` games before (`A`, from fair play's own rating trail, `fairplay_duel_trail`) plus `human.anchor.growth`; a new
    account's is its rating's top (1500 ± 350: 2200). After a person's decision on their case, never below the top of their rating then
    (their rating before their first game after it, plus 2 deviations: S2), so a cleared improver isn't read as who they were, nor above
    the top of their rating now (N4: one who dropped since isn't read as the stronger player). Past `human.levelMax` (the top of Maia's
    range), decided with a settled deviation (`RANKED_1V1.rating.minRd`: about 2380, a new account seeded high from other modes too: N1),
    it's read at `levelMax` and marked (`hi`): measured against a weaker person than they are, only its own bars read the game (`above`:
    V2; Dec 1, top players). A server check's moves are priced again (its scored moves are its own) and read with the engine user's
    chances against the server's search (`cheatServer`: near its best about 86% of the time, against the devices' 76%). Until a move
    is priced it isn't read (as a ply nobody scored); the digest warns when a settled game waits `alertHours` for its prices.
  - **Settling** (`settleGame`: at once when every number it waits for is in, else by the schedule `settleMinutes` after the game,
    `residentWaitHours` against a resident): a person's moves come from the *other* side (a person's device, or the residents'
    program), never their own; their own device's number for the same ply checks it (the browser engine is deterministic: an honest
    pair matches exactly). `checked[side].n` counts agreed, alone, disputed and missing:
    - **Agreed** (both devices, or the residents' program) counts fully.
    - **Alone** (the other device's number, their own never sent one; `checked[side].u`, `alone` on the move): counts toward a watch
      only, at most `aloneCap` evidence a game; a review never rests on it (the review's M2: an opponent's forged numbers alone must
      never put anyone in review).
    - **Disputed** (their own device's number differs): left out; two honest devices match, so one lied, but a dispute doesn't say
      which: it's charged to both players (`caused` on the scorer's side) until the engine server checks the side at tier 0, then to
      the one whose device's numbers it disagrees with (each disputed ply votes by whose loss is nearer the server's, past `disputeTie`;
      `dr` "own", "theirs" or "both"; both versions kept in `dv` until then: the delta review's D1). Disputes against `disputeWatch`
      different opponents put a player at watch (M1).
    - **Two accounts on one device** (a shared `fairplay_devices` marker): every ply counts as disputed, tier 0 (`sd`; S5).
    - **Missing**: left out, and the side asks for the engine server.
    The raw numbers go (`judged` NULL); `fair_at` says when. The schedule settles the oldest due games until it has spent
    `settleQueries` of D1's queries a run (about 25 a game; S4); the daily digest's 1 v 1 line (`duelDigestLine`) gives the flags, the
    games waiting to settle and the engine server's queue by tier, with "⚠️" first when the oldest waiting game is `alertHours` past
    its time.
  - **The engine server** (`duelServerRun`, the schedule's `duelRun` after the deep re-check): a side waiting because it's disputed,
    shared, missing, a verdict asks for it first, or it's suspicious (reported, the player in review or at watch, an upset, a new or
    fast-rising account), each of the player's moves after the book against every legal move in groups of at most 8, on `fairplay-1`.
    Within the day's budget (`deep.dailySearches`) and at most `server.daily` of it for 1 v 1 (the row `<day>:1v1`), `server.perRun` a
    run. Its order (core `duelServerOrder`): tier 0 reported games, disputed or shared ones and a verdict's asks (`urgent`: the games
    whose unverified moves could carry a flag, `serverFirst`, and at watch past Maia's range the newest `above.serverGames` of those
    games, `deepFirst`), and a player at watch or review's new games; 1 a player
    at watch's other games, and upsets (a win over someone `upsetGap` or more above); 2 new accounts (under `newGames` games) or fast
    risers (`riseGap` over `riseGames`); 3 the rest. Within a tier (the delta review's D2): sides it has started first (a side is about 100
    searches, a run 40: newest-first never finished one under load), reported games, the games whose own evidence waits on it the oldest
    first, the rest the newest first; a side it failed on recently (`fl`) last. The tier is kept on the row (`server_wait`: tier + 1, the
    most urgent side's; index `ranked_1v1_games_wait`), so a run reads reported and watched players' games and then the first
    `server.candidates` by tier, whatever their age (S3). **When the budget runs out**, the rest wait in that order, keeping the
    devices' numbers; a game still waiting when it's purged (`gamesKeepDays`, longer while a case is open) is never server-checked. A
    check cut short keeps its moves so far beside the devices' check (`p`), which stands until the server's is done (S1). A side the
    server fails on is marked (`fl`) and passed over for the next; its failures count only in a run where the server answered a search
    (a position it can't take, not a server that's down), and after `server.failTries` it stops waiting (S2, S-b). Two failures before any
    answer end a run (the server is down).
  - **The 1 v 1 level** (core `duelLevel`, after every check: `duelRelevel`): the newest `windowGames` checked games of `windowDays`
    since the case's last decision. Every counted, priced move (the crowd's `skipReason` with no crowd) is near the engine's best, good or
    a mistake; a person at the game's level plays each with Maia's chances (`human.blend` of them v1's fitted chances, `honest`: people
    who play less like Maia's average; none under `human.floor`), an engine user with `cheat`'s. The evidence is a **mixture**: the most,
    over an engine share p, of how much likelier the moves are from someone using the engine on that share than from the person
    (`mixtureFit`), with **critical moments** (a person at that level goes wrong there `human.critMistake` of the time or more) given their
    own share, so switching the engine on only there is read in full. Three ways to a flag:
    - **Over the games:** the strongest run of the newest `minRun`+ games, their moves together. Points beside it: accuracy `accFrom`+
      above what their rating shows, results beyond their rating (z from `zFrom`), and a **climb** (`human.climb`): their rating past
      `anchor.growth` above where it was `anchor.games` games before, beside `climb.evidence` or more. These points count toward a watch
      only (V1 for the climb; the director's call, Dec 1, for accuracy and results: honest improvers and returning players win and play
      above their rating too), and when the newest game is anchored below the top of their rating (the anchor already reads the climb)
      neither the climb nor results add points (S5). **Watch** from `levels.watch` with `watchEvidence`; **review** from `levels.review`
      of the evidence's points alone, with `evidenceMin` evidence; never with fewer than `minGames` games of `minCounted`+ priced counted
      moves. A game anchored below the top of their rating counts toward a watch only (Dec 1: an honest improver's rating trails them,
      and the anchor reads them lower still); a game past Maia's range never counts here (honest players' evidence there grows with
      their games: it has its own bars, below).
    - **The fast path** (`fast`): one game's evidence over its agreed counted moves (`fast.minCounted` or more), `fast.one` or more,
      or the newest two in a row `fast.two` or more: a review at once. An anchored game: a watch from
      `fast.one` (or `fast.two` over two in a row), never a review.
    - **Past Maia's range** (`above`; Dec 1, top players: "we can't claim that we're good at flagging for cheaters if we can't actually
      do it, and it needs to be quick"): their games there count only toward their own bars, each run of the newest of them in a row
      (1, 2, 3, 5 and 10 games), their agreed moves together, with a bar for each run length: `above.review` on the devices' numbers,
      `above.server` when the engine server checked every game of the run (its full-depth search tells an engine's moves from a strong
      player's far better: held-out people's evidence drops, engine users' rises), `above.watch` for a watch. At watch on them, short of
      a review, the newest `above.serverGames` of those games go to the engine server first (`deepFirst`, tier 0), as their new games
      do, so its check can make the review the devices' numbers can't. The bars were set on held-out people at 2400 to 2800, settled
      and new accounts seeded high (`reports/fairplay-duel.md`, "Past Maia's range"; the server's search emulated on the bank,
      `fairplay-duel-deep.ts`).
    - **The look-back** (`human.back`): at watch or review, their kept games before the window (at most `back.games`, since the case's
      last decision) are priced again against who they were before them (the oldest of them's level: `hbL`, `hb`), and what that adds
      over the same games against their own levels (the climb's own evidence) of `back.evidence` or more keeps a watch and goes on the
      case page, never a review on its own (V1: honest improvers crossed it more often than climbers did). A steady player's earlier games
      add nothing, however they play. Each side is asked once a decision, again only when that level moves `back.move` or more (S3).
    A review reads only agreed moves (both devices, the residents' program, the engine server: `signals.verified`); over the games,
    only those of games within Maia's range and not anchored (`signals.above`, `signals.anchoredGames`). Every move a single device
    sent counts toward a watch. While a game of theirs in the window waits for its prices (a new one, or one the engine server just
    checked), their level never falls: it stays as it was until the prices come (S1). A side the program failed to price doesn't hold it
    (the failure re-levels them at once), nor does a level kept before the case's last decision (N3). A game whose unverified or unscored moves would carry a flag the agreed ones don't yet (the fast
    path's bar crossed on every known move, or on what its missing plies could add; a watch or review read from them) is named in
    `serverFirst`: the player goes to watch and those games to the engine server at tier 0; once it confirms them, the flag follows.
    Clock use isn't scored (no premoves marked in 1 v 1, and no data shows it separates: the sim has no clock, and real games have no
    known engine users yet): the case page shows each move's time, critical moments marked, and each game's median time at critical
    moments against the rest. A flag
    raises the case (`raiseCase`, by "detection", the reason starting "1 v 1:"; held to watch under `enforcement: "watch"`), adds no
    line when it's already there, and never bans or pools; a review holds their rank (`eligibleForRanked`) and online results, as any
    review. Residents are never acted on. The level is kept for the review page while it's watch or review (`fairplay_duel`); when it
    falls back to none while the case still holds them on a 1 v 1 reason, a note says so for a person to release them (N3).
  - **The review page:** the `1v1` tab lists flagged players with their level, score, case and signals (evidence over how many games
    and on agreed moves, the level they're read against, the engine share p and at critical moments, the moves a person almost never
    finds, the look-back's climb, the fast path's best game against its bar, disputes, near-best share, hard finds, strength against their
    rating's, results, the rise, games server-checked). A case page's "1 v 1 games" shows the level now with its reasons, "Weigh their
    1 v 1 games now" (`duel:weigh`), and each game: who checked it (both devices, our residents' program or the engine server, and its
    moves so far while unfinished), the devices' counts (a shared device said), which device a dispute's server check sided with,
    whether it waits for the server and why, the ratings going in, the human-move check's read (the level, p, moves a person almost
    never finds, critical moments and the median time at them against the rest), and every move (one device's marked; Maia's chance a
    person plays it; "a person almost never finds it"; critical moments by their time). "Check the counted moves with the engine server now" checks their games too
    (reported first; the day's budget, not 1 v 1's share). The reviewer's API has `duel` (and `policy.duel`).
  - **Reports** from the profile, as everywhere (one opened from the game names it). A player in review keeps their rank as it is and
    earns no 1 v 1 coins; their games are kept past 30 days only while their case is open or an appeal of a ban is waiting
    (purgeEvidence's rule).
- **The review page** `/admin/fairplay` (admins only, `ADMIN_EMAILS`) and the reviewer's API `/api/admin/fairplay/*`
  (a bearer token, `FAIRPLAY_REVIEW_TOKEN`). Every decision goes in the case's log with who and why; the automated
  reviewer never bans (409: a ban is a person's), decides appeals nor changes a ban, and
  reads no email: admins are "admin", typed addresses "[email]" (`forReviewer`; Nov 10). A player's page also has chat moderation's section (warn, chat
  ban, lift, reset the name and icon; admins only: [chat.md](chat.md), "Moderation"), and a box on the list opens any
  player's page by id or profile link.
- **Emails:** a ban notice (the ban screen's line, with the admin's note if any), a ban lifted ("Sign in again to play online") and a
  review cleared go to the player's sign-in address through Resend. An appeal turned down says to email support; neither email says solo stays open.

## Where the code is

| What | Where |
| --- | --- |
| Signals, the suspicion score, levels (pure) | `packages/core/src/fairplay.ts`; thresholds `FAIRPLAY` in settings.ts |
| Recording each human pick's signals | `packages/server/src/lobby.ts` (`noteFair`, the `fair` record only; premoves told ahead: `premoveAhead`, `sealPremoves`, `takePremoves`); Squads: `squads-fair.ts` (pure), `squads-lobby.ts` (`askFair`, `fairDue`, `noteFair`), `squads-do.ts` (`writeReward`) |
| Reports, cases, bans, appeals, device markers, `eligibleForRanked` | `packages/server/src/fairplay.ts`, tables `fairplay-schema.ts`, emails `fairplay-mail.ts` |
| The deep re-check | `packages/server/src/fairplay-deep.ts`, `fairplay-engine.ts`; the cron in `wrangler.jsonc`, `scheduled()` in `index.ts` |
| Ranked 1 v 1's checks: the level, the fast path and the server's order (pure); the jobs; the devices' posts, settling, the server, the flag, the digest line; the app's judge; the residents' judge | core `duel-fairplay.ts`; chess `duel/judge.ts`; server `fairplay-duel.ts` (`/api/1v1/judge` in `index.ts`, `/api/admin/residents/judge` in `residents.ts`, the outcome's `judge` in `duel-do.ts`, `pre` in `ranked.ts`); app `duel-judge.ts`; `scripts/residents/judge.ts` |
| Enforcing bans | the ban gate `ban-gate.ts` (its answers kept per instance: `ban-cache.ts`), run in `index.ts` before every route; `signInBan` in `fairplay.ts`, called by `api.ts`'s sign-ins and `test-accounts.ts`; `banCheck`'s evasion at PLAY (`index.ts`), the lobby's hello (`lobby-do.ts`) and the Hidden Boss's door |
| The review page and API | `packages/server/src/admin.ts` |
| The report sheet, the ban screen and the app's watch for the ban answer, look-away counter | `packages/app/src/screens/PlayerProfile.tsx`, `components/FairPlay.tsx`, `ban.ts`, `main.tsx`, `lookaway.ts`, `net.ts` |
| Simulations | `packages/sim/scripts/fairplay-bank.ts` (the position bank in `packages/sim/data/`), `fairplay-sim.ts` → `reports/fairplay.md` (`FAIRPLAY_RELEASE=1` → `reports/fairplay-release.md`), `boss-guard-sim.ts` → `reports/boss-guard.md`, `fairplay-duel-sim.ts` → `reports/fairplay-duel.md` (1 v 1; the engine server's check emulated on the bank by `fairplay-duel-deep.ts` → `packages/sim/data/fairplay-duel-deep.json.gz`) |
| The cheater demo on a real server (test accounts: Engine Eddie, Strong Sam, two judges; its result comes from the deep re-check later: `--report`) | `scripts/cheater-demo.ts`; accounts `test-accounts.ts` ([accounts.md](accounts.md)) |

## Settings

`FAIRPLAY` in settings.ts; Worker secrets/variables `ADMIN_EMAILS`, `FAIRPLAY_REVIEW_TOKEN`, `RESEND_API_KEY`,
`EMAIL_FROM`. The support address is core's `SUPPORT_EMAIL`, the one source for the ban line, the ban emails and the app's mailto link.

## Tests

- Unit: `packages/core/test/fairplay.test.ts`, `packages/server/test/fairplay.test.ts`, `fairplay-lobby.test.ts`,
  `fairplay-deep.test.ts`, `fairplay-admin.test.ts`, `engine-pool.test.ts`, `fairplay-bosses.test.ts` (with core `boss-guard.test.ts`),
  `squads-fairplay.test.ts` (Squads: a pick recorded, a pick outside the top scored after it or bounded by the top's lowest, idle
  devices only, each skip, a test lobby, guests, never the pickers' own parties' devices, a twin's work, fair strikes and the bots'
  order, written once with the result and then trimmed, a result waiting for its person's open picks, the score and the review page),
  `fairplay-duel.test.ts` and `fairplay-duel-detection.test.ts` (1 v 1: both devices, disputes and their watch, one device alone never a
  review, residents' games scored by the program, a shared device, a missing device, the flag, the server's tiers, order, budget,
  partial checks and failures, settling by a query budget, the digest line, the note when a level falls back, the level held while
  prices wait and let go on a failed pricing or after a decision; with core `duel-fairplay.test.ts`: signals, the score, the fast path
  (crossing and not, a strong player's best game, a short game, forced moves, two in a row, unverified and missing moves), the anchor
  and its floor, anchored games and accuracy and results toward a watch only, past Maia's range (runs of games and their bars, the
  server's own bars and chances, the games it checks first) and seeded new accounts, disputes, the order), `ban-sign-in.test.ts` (sign-ins refused, evasion and
  its clearable account, the gate on a signed-in session and a marked browser, the whole device (the sister's tablet), the stale token, lifting, the pool
  and guests passing, test accounts); app `ban.test.ts` (the ban screen's asks).
- e2e: `e2e/fairplay.spec.ts` (a ban means you can't sign in: a tab open drops to the ban line, every URL and API route answers
  only it (sign-in's included), signing in again is refused, a lifted ban signs in, phone and
  computer; reporting; the engine pool; the boss results guard; 1 v 1: two real browsers score a finished game alike, and a cheating
  account's games, posted through `/api/1v1/judge` by both devices, put it in review on their own, on the `1v1` tab; the review token
  is set in `playwright.config.ts`); Squads: `e2e/squads.spec.ts`, "fair play (Dec 2)" (a real lobby's picks judged on another
  player's device and written as the player resigns the moment her third half is played, its pick waited for; on the case page as
  squads).

## Rules for this area

- A test's "fresh browser" after a ban is a new context, not the banned tab's data cleared: that tab's late ban answers mark
  it again (Nov 15, [2026-11-15-fairplay-fresh-browser.md](../decisions/2026-11-15-fairplay-fresh-browser.md)).

- Measure false bans before switching anything on: simulate every threshold change (catch rates per cheater type
  within 1, 2 and 5 matches; false flags and bans per 1,000 honest players at every strength).
- Borderline cases go to review (a person), not a ban. A false ban of an honest player is the worst outcome.
- No invasive fingerprinting; admin emails live in a Worker variable or secret, never in the repo.
- A ban means you can't sign in (Eric's rule: `docs/rules/eric.md`): a new way to sign in, or a new route outside the Worker's
  `route()`, goes through `signInBan` or the ban gate in the same PR.

- **The ladder and a left-out player (Nov 25, the ladder's delta review D2):** a pooled or reviewed player's ladder is built "as ever" (as an
  honest player's in their spot), so near the Transcendent or Pearlescent line a row's tier there can differ from that player's own profile
  (counted without them). Accepted: the alternative is viewer-relative places on every screen with a tier. A third party can also notice a
  pooled friend missing from the ladder. `docs/decisions/2026-11-25-ladder.md`.

# Fair play

Lane: `fairplay`. The reviewer's brief: `docs/fairplay-reviewer.md`. The numbers behind the thresholds:
`reports/fairplay.md`. The 1 v 1 anti-cheat on one page, step by step: [anticheat-v1.md](anticheat-v1.md).

## How it works today

- **HunChess AntiCheat** (Eric, Dec 2; [2026-12-02-anticheat-unify.md](../decisions/2026-12-02-anticheat-unify.md), the review's fixes
  [2026-12-02-anticheat-unify-fixes.md](../decisions/2026-12-02-anticheat-unify-fixes.md), the delta review's
  [-release-reads-all.md](../decisions/2026-12-02-anticheat-release-reads-all.md),
  [-crowd-one-look.md](../decisions/2026-12-02-anticheat-crowd-one-look.md) and
  [-pool-no-wait.md](../decisions/2026-12-02-anticheat-pool-no-wait.md); settings `FAIRPLAY.anticheat`; numbers
  `reports/anticheat-pool.md`, `reports/duel-short-games.md`): fair play's one block, `packages/anticheat`. The crowd's adapters turn its
  picks into fair play's move record (`adapters.ts`: the lobby's `noteFair` builds a round's with `crowdPicks`; `squads-fair.ts`
  `fairMoveOf` builds a Squads half's with `squadsPick`); 1 v 1's checked sides are their own record (`DuelGameInput`). Each mode's
  detection keeps its own measured bars: 1 v 1's review level pools (from none or watch: a case in review stays with its person), the
  crowd's ban level pools (50 v 50, raids and Squads; from a review it pools with no mode, so a person still decides) and its review goes
  to a person. Outcomes: none, watch, **the silent pool**, then **the lock** or an **automatic release** by the rule of the mode that
  pooled them (`decide.ts`, `fairplay-pool.ts`):
  - **Pooled** quietly (`setCase` opens the pool's row, `fairplay-pool.ts`: when, the `mode` that pooled them ("1v1", "crowd", or none: a
    person's, evasion's, a pooling from a review, a row adopted from before Dec 2), a second pooling, the lock, their 1 v 1 record then).
    Ranked 1 v 1 pairs them only with other pooled players or with a resident in range (`residentMayJoin`; matchmaking.md). Residents reach the pool's ratings (Dec 2, [residents-spread](../decisions/2026-12-02-residents-spread.md)): about a
    third of them spread evenly over 1,800 to 2,900 (`RESIDENTS.ratings.top`), the line holds a resident of each rating band first, and
    past Maia's top they play a share of Stockfish's moves; a resident whose label changes has its 1 v 1 rating set to it once, with a
    placement's deviation (`residentLabel`), so it never sits below its strength; a pooled ticket at 2,600 now waits a median 68 s for one (the minute and the search's own extra),
    as long as one at 1,600 does; every other queue as the engine
    pool below. Their 1 v 1 pool games go to the deep check first (tier 0) and are read at the level they had when pooled (the
    row's `level`, set as their first pool game settles), and anchored against their record when pooled, the one that level was set
    from (the side's `R`, core's `record`; the #1157 review's S2, the director's call, as the pool sim reads them; for a player pooled
    before their first ranked 1 v 1 game, the settled record whose top is the pool's level stands in: the delta review's S1). Against the live
    rating every pool game after a win there read as anchored, so the lock rested on the second pricing alone: with no prices at the
    top, a pooled climber on the engine every move was never locked in 30 pool games.
  - **The lock** (any mode's pooling): their 1 v 1 pool games past `lockTimes` (2) times 1 v 1's review bars over the newest ten
    (the slow total pools, it doesn't lock: `duelLockSettings` leaves it out, Dec 3), the 2nd/3rd check's too (the
    #1155 review's M1; core `duelLockSettings`,
    `poolRead`; past Maia's range only the starting bars double, the step per game doesn't, as the pool sim measured), or their crowd
    matches since the pooling at the ban level again (`crowdPoolAct`: playerLevel over those alone). Pooled until a person removes them
    (the pool tab says so), and their own moves are never scored again: 1 v 1 still asks their device, as anyone's, and drops its answer (any
    device is told only that its numbers came, Dec 29), then treats them as a resident (nothing priced or deep-read, the opponent's moves scored by our program); the crowd's deep
    re-check skips them. A person reviews them for a ban.
  - **1 v 1's release** (a "1v1" row; `FAIRPLAY.anticheat.release`): once their pool games are likelier a person's than any of three engine
    users' (`engine`: 3 moves in 10, 1 game in 3 from start to end, 2nd and 3rd choices 3 moves in 10), by `evidence` 2 (7 to 1)
    over at least `games` (4) games with a counted move and `moves` (30) counted moves, and below watch together. (At these odds the sums
    need five games by themselves.) A player whose first moves keep the sum up is released on the moves past
    each game's first `after` (4) alone, at stricter odds (`later` 3.5, 33 to 1). Every counted move adds up, so a short game counts for what it
    has; a game the deep check gave up on counts on the devices' numbers, and the player is read again as it gives up. The newest `release.read` (60) pool games since the pooling are read, however
    old (the delta review's D1). Or the newest `release.long.games` (10) deep-checked games of `long.minCounted` (12) counted moves or more, below
    watch together, whatever the sums say (the rule before Jan 2027; here a game the deep check gave up on is passed over). Nothing is decided while a game waits for prices or the deep check,
    or has ended and isn't settled (`release.settleHours`, 48 for each game: the schedule settles it by 24 h and reads the player again).
    `release.odds` (on since Jan 1, 2027: [why](../decisions/2027-01-01-way-out-faster.md)): or the two-game rule's reading of
    them (`poolOdds`: won positions too), 4 games, 15 counted moves, 7 to 1, no game leaning to an engine or
    with a number missing (`unread`); in practice 5 games at the least. Known limit: five short
    games thrown with a plain mistake each pass it too; nobody is told they're pooled, and a second pooling goes to a person.
    Their crowd matches since the last decision before the pooling that still wait for it then count once they're read; those already read don't count again (`poolLeft`, `weighed`).
  - **Still pooled after `release.personAfterGames` (20) read games**, neither locked nor released: a person decides. One log line a stay
    (`notePooled`) puts them in the "nobody sits pooled forever" list below; nothing changes for the player.
    Why all of this: [the decision](../decisions/2027-01-01-duel-pool-rules.md). The rules before Jan 2027 are kept for the
    simulations in `packages/sim/scripts/anticheat-real/before.ts`.
  - **The crowd's release** (a "crowd" row, a first pooling): "Looks human now" (core `looksHuman`, `FAIRPLAY.release`: the newest 10
    of 8+ counted moves, each deep-checked, human together) applied automatically, once, to their first `release.lookAt` (20) pool
    matches (`crowdPoolAct`: a fixed set, read when every one of them is deep-checked; the delta review's D2). First the lock over them
    as it would have read after each of them (`playerLevel` over the first m at the m-th's time, for each m), so one of the first ones at
    the ban level still locks when the deep re-check finds it after newer ones (the delta 2 review's m1). Reviews and the
    closer watch go before a look's matches in the deep re-check, but a third of each day is kept for the looks waiting (`deep.lookShare`),
    their oldest match first, whoever's (Dec 22: `LOOK_JOIN`): players pooled together finish close together. A match played
    after the look's last and before the release counts once it's deep-checked (`weighed`). Every crowd match
    of a pooled player is queued for the deep re-check, quiet ones too, so the look and the lock read them all (`recordFairPlay`; the
    delta 2 review's P1). The sim with the lock after every match
    (`reports/fairplay-release.md`, 1,000 a kind, 60 matches): a look after every match freed 465 and 554 per 1,000 of the part-time
    engine users (20 to 40% of moves); one look frees 87 and 91, every other engine kind none, and 330 to 886 per 1,000 of honest players
    and Maia's strong people. Not out then: a person decides, with the pool tab's "Release?" (their newest matches). Kept in, 6 per 1,000
    of Maia 2600 (likeliest move) and 1 of Honest 2700 were locked within 60 matches: a person reviews them, never a ban by itself.
  - **Either release:** back to the usual queues (`setCase` "watch" by "anticheat", logged as a release, so the closer watch follows),
    their 1 v 1 rating, deviation, rank points, peak and streak put back to the row's record (`closePool`: one batch whose every write needs
    the row, so two ways out at once undo the pool once). A pooling within `againDays` (90) of any release goes to a person instead (never
    released on its own; a note in the log). A row with no mode is a person's to release; the pool tab's "Pooled by" column and its JSON's
    `mode` say which (the delta review's D6). The column also says a person releases them when the row is locked, pooled again (1 v 1:
    within `againDays`; the crowd: any second pooling) or past the crowd's one look (the JSON's `looked`; the delta 2 review's n1).
  - **Rank Protection** (#1143) reads `anticheat_events`: one `undone` per ranked 1 v 1 game a release undid (the opponent and the rank
    points it moved; for an adopted row only games after its record was taken, `snap_at`), so it never pays for a game the release gave
    back. It skips a pooled player's game by the same bound, `MAX(since, snap_at)`: a game before an adopted row's record (or before a
    guest's row came into the account) is one no release gives back, so a ban pays it (the delta 3 review's R1). A ban needs no event: it lists a banned player's victims from the games themselves. A banned pooled player's 1 v 1 pool games
    were against pooled players (made whole by their own release, or banned too) or residents (paid). Their 50 v 50 pool matches' victims
    are paid, pooled then or not: no release gives crowd rank points back.
  - **A pooled player's new account is linked** (Fable 1.4, Dec 2, and the #1169 review's fixes; [-new-account-link.md](../decisions/2026-12-02-anticheat-new-account-link.md)):
    a pooled account's sign-in identities are kept hashed while it's pooled (`setCase`; a pooled guest signing up in place or Google
    bringing an email too: fairplay-schema.ts `keepIdentities`; gone on release). An account or guest made after a pooling starts at watch
    by "evasion", its line "linked to pooled account …" (`linkPooled` in `banCheck`: PLAY, a lobby's hello, the Hidden Boss's door, friends'
    routes), when it has a variant of the pooled account's email (a "+tag", Gmail's dots), or plays from a device the pooled account played
    from within `link.deviceRecentDays` (30) of its pooling, or after, that `link.deviceAccounts` (3) accounts or fewer have played from.
    Families share devices and mailboxes, so an account made before the pooling is never linked. A link (`LINK_LIVE`) is to one pooling: it
    lives while the account it names is still pooled, until the case's next decision, and only while no person or the reviewer has ever
    decided on the account. A link to an account deleted while pooled ends `personAfterDays` (14) after the deletion, since nobody decides
    that account (`TARGET_THERE`; the #1169 delta review's S1). An account released from the pool since its link (the crowd's look, 1 v 1's
    rule) isn't linked to that pooling again; a watch that closed on its own is. An account made during a first pooling isn't linked to a
    second one: a wrongly released cheater's alt goes free, and an honest sibling isn't linked twice (deliberate; the delta review's N4). While linked at watch (`LINKED_SQL`) every game is deep-checked first (1 v 1 at tier 0: core
    `duelDeepTier`'s `linked`; every crowd match queued and read at any hour, in full, as a review's) and the crowd's review level pools it
    (mode "crowd": its one look may release it), as 1 v 1's review level pools anyone; its pool line names the pooled account. A case with
    a live link is a person's, whatever its status (a review from reports too, its results held until a person looks: the delta review's
    N2): the reviewer's open list leaves it out (in SQL) and `decide` refuses the reviewer's decision (409); the person's list marks it
    "linked". Nothing on its screen differs. An account deleted while pooled still sends a newer account with its identity straight back to
    the pool, and an older one (a "+tag" account from before the pooling, or an old guest signing up with its email) to review for a person
    (the delta review's N5). That review is a person's (`OLDER_REVIEW`, read from its line, "made before the pooling of deleted account
    <id>: …"): off the reviewer's open list (in SQL) and `decide` refuses the reviewer (409), while the deleted account's identities are
    kept and no person has decided it since; the identity is all the evidence there is (#1177's review, S1 b).
    Network addresses are never used (the privacy page says we never keep them).
  - **Nobody sits pooled forever** (Fable 2, Dec 2; [-pooled-no-end.md](../decisions/2026-12-02-anticheat-pooled-no-end.md)): a pooled
    player with no lock `personAfterDays` (14) after going in (the pool row's `since`), or after `release.personAfterGames` (20) read pool games,
    is listed in the review page's own block above the cases, "Pooled 14 days or 20 games, no lock: a person decides", the longest first, 20 of them and a link to the pool tab for the rest
    (admin.ts `longPooled`), and the morning digest counts and links them. The open list keeps reviews, watches and appeals only, so they
    never push those off it (the #1169 review's M2), and its SQL orders appeals, then reviews, then watches before its limit of 500, so
    many watches never do either (the delta review's S2). Never an automatic release. An account deleted while pooled isn't one: there's no one
    to decide for.
  - Players pooled before Dec 2 adopt a row (no mode) on their next pool game or match. Each mode keeps its own bars; summing evidence
    across modes, casual PvP read only for flagged players and the 50 v 50 score's retirement wait for a sim with more than 1 v 1.
- **Rank Protection's points back** (Eric, Dec 1 and 2; since Dec 3 the players' line says what's true: "If you lose rank points to a
  player who is later banned for cheating, you get every point back", `RANK_PROTECTION_TEXT.cheaters`; [2026-12-02-rank-protection.md](../decisions/2026-12-02-rank-protection.md),
  the review's fixes [2026-12-02-rank-protection-fixes.md](../decisions/2026-12-02-rank-protection-fixes.md); `rank-protection.ts`, table
  `rank_protection`, settings `RANK_PROTECTION`): a **person's** ban (`setCase` by "admin:…"; never a flag, the pool, evasion or a guest's
  merge) lists, in the ban's own write (`listOwed`), every opponent who lost rank points to them in a ranked match, at any age (a 1 v 1
  game past 30 days keeps a slim row with its points: ranked.md): 1 v 1's games (the other side's stored `white_points`/`black_points`
  below 0, the ladder's real change since the Wood floor is in the points; and a placement game they lost, `pre`'s games below the
  placements, for core `placementBack`: 2 × `placementLoss` (100) × the loser's expected score from `pre`, at most 100, so 100 at even
  and about 2 against a player 800 stronger: losing placements to a strong partner can't be farmed), and 50 v 50's results of the same match (its lobby code, within `crowdMatchMs`) outside the
  banned player's party (`rp_party`), and not from an account a shared device kept out of the match with them (Jan 1, `results.rp_apart`, written with the result), that finished behind them with `rp` below 0, for the pair's share, ceil(−`rp` ÷ `rp_opponents`);
  not Squads yet (a named follow-up: open items). Not a banned opponent, nor a 1 v 1 game they played in the silent pool after its row's
  record was taken (after `MAX(since, snap_at)`, the bound a release undoes from), or one with an `undone` event: a 1 v 1 release puts
  their 1 v 1 rank back to that record. 50 v 50 pays a player pooled then as anyone: no release puts crowd
  rank points back (a pooled player's crowd results move their points as anyone's). The crowd's one look frees few part-time engine users
  (87 and 91 in 1,000), so most stay pooled, unbanned, until a person decides, as do players pooled from a review: most of a pool match's
  victims are such engine users, paid as a banned player's victims too, which is harmless while pooled players stay off the leaderboards and
  a later ban holds their results (the #1139 delta 2 review). Residents are paid as anyone: they count everywhere
  a player counts. One row a player, match and banned player (the unique key), so two banned players in one
  match each give back their own, and a second ban decision or a retry pays nothing more. The 15-minute schedule lists again
  (`relistRecentBans`, INSERT OR IGNORE) what each ban a person decided in the last `relistHours` (24) owes, so a game or result
  written after the ban is paid too. Paid (`payPointsBack`: each row marked with its try's nonce, then the ladder and peak up by its
  points, and a pooled player's saved rank too; `payChunk` (25) rows to a D1 batch with one read back, `payBatch` (50) a run, a failed
  batch a row at a time) right after the review page's ban, and by the 15-minute schedule until done; a row waits while its
  player has no rank in that mode yet (in placements). `PAUSE_POINTS_BACK` holds the paying, never the listing. The hidden rating, the
  record and placements stay as played. A ban lifted keeps what was paid and forgets what wasn't (`forgetOwed`, also when a kept case is
  decided any way but a ban, review or the pool). A release restores the pool's saved rank from its row inside the release's own batch,
  so a give-back paid meanwhile stays. An account deleted while its case is open lists its opponents as it goes (`pointsBackErase`),
  paid if a person bans it. The player's next home visit shows "A recent opponent was found playing unfairly. You've been given back N
  rank points." once (per mode when more than one; the chat notice's sheet, OK: `PointsBackNotice`; `profile.pointsBack`,
  `POST /api/me/points-back` up to the notice's `upTo`). The case page shows the total given back and what waits. The download has each
  give-back's time, mode and points.
- **A judge's strikes** (Dec 3, the online audit's issue 3; [2026-12-03-judges-audit.md](../decisions/2026-12-03-judges-audit.md)): a device
  that judges a 50 v 50, Classic or raid round and is struck (a failed audit, its answer alone `soloBlame` off the engine server's, a
  dispute it lost, a report that doesn't hold together) has each strike kept with why, and written with the match's results to its account
  as a watch case by "judges" (`recordJudgeStrikes`, once a match; never more than a watch, never for a resident: "judges" is one of the
  automatic sources). Before, a strike was a log line that reset each match. A **host passed over** for `JUDGES.hostFaultRounds` rounds of
  scores that don't hold together has those rounds written the same way (Dec 17, [2026-12-17-host-faults.md](../decisions/2026-12-17-host-faults.md)).
- **Judges' checks replayed after the fact** (Dec 4, verify after; [2026-12-04-judge-verify-after.md](../decisions/2026-12-04-judge-verify-after.md)):
  once the day's checks on the engine server are spent, an audit or an answer used alone no longer fails closed. The job scores on the
  devices' numbers, and the check waits in D1 (`judge_replays`, `judge-replays.ts`) for the residents' host, which replays it with the
  engine server's own program and Stockfish 17.1 (`scripts/residents/replay.ts`). The Worker judges the replay with the lobby's code: 60
  points (`soloBlame`, 50 until Dec 5) or more off, here or in the match, and the host runs the job again on the devices' own build (kind `own`, Jan 1;
  [the decision](../decisions/2027-01-01-own-build-before-a-strike.md)). Their numbers within `blameMargin` of it: nothing. Further: a strike on each
  judge's account by `recordJudgeStrikes` (an audit: both; a lone answer: its own), in a note of its own on the match. A check the host hasn't replayed within
  `JUDGE_REPLAY.keepHours` (24) is dropped and strikes no one; a stall pages (ops.md, "The judges' replays"). A judge with no
  account can't be struck, nor one whose page runs another build than our run (`build`, named with its speed check), so its check fails closed as before the replays (Dec 5).
- **Signals come from the server's own judged data** (the judges' or the engine server's scores for each human pick),
  never numbers a browser makes up: strength, hard finds measured against the crowd, timing. The one exception is the
  look-away count (only the browser can see the page hidden), weak evidence that can add a few points, never ban.
- **Recording.** During a match the lobby records each human pick's signals (`noteFair`, the `fair` record). Turns a
  boss power touches (`powerTurn`) don't count (Big Boy's toy blocks only on a turn they take one of the crowd's legal moves
  away, Eric's (b), Nov 18: his tower stands nearly every turn, so before that his battles gave no signal turns;
  [docs/decisions/2026-11-18-bigboy-powerturn.md](../decisions/2026-11-18-bigboy-powerturn.md); the Abominable Snowman's frozen turns
  only when his freeze held the engine's best move of every legal move or left one move, `BossRules.heldOnly`, the runner's
  `heldTurnCounts`: on his 3-minute clock a third of your turns are frozen, Dec 21,
  [docs/decisions/2026-12-21-snowman-clock.md](../decisions/2026-12-21-snowman-clock.md)), nor a crowd move a power crossed out after it was played (Folio's
  Revision: the runner asks `BossRules.crossedOut` after the move and marks that round `power` in its report;
  [docs/decisions/2026-10-27-folio-rules.md](../decisions/2026-10-27-folio-rules.md)). Where a boss's judge changes the numbers (Chub & Chirp's carrot race),
  a turn counts only when the engine's best move is also the race's best move, and is then recorded with the engine's
  own numbers, as any turn without the race (the runner's `resolveBoard` and its `fairScored`); the other race turns
  don't count (about 4 in 5 of those not already decided, in the review's sample:
  [docs/decisions/2026-10-18-carrot-patch.md](../decisions/2026-10-18-carrot-patch.md)). Nor do picks made with the
  engine's moves on screen that the game showed: a power-up (`powerUp`), Squads Mercenary's Stockfish token
  (`engineToken`: sanctioned help, skip reason "engineToken"), or the Battle Tower's Crystal Ball (Dec 7: only its user's move that turn,
  chess `tower-uses.ts` `helpedOn`; at most `TOWER_SHOP.helpedMax` a floor whatever a device sends, one in play; no move that turn earns
  a best-move ticket, anyone's; a tower floor records no signals anyway, solo played on the device and a party seeing its teammates' picks). Nor
  does a board scored on one judge's answer alone, or one no device could score, its picks all scored the same (`alone` in the lobby's
  `afterJudging`; the second since Dec 18, the review of #1508: before, every pick there was noted as the engine's best). Squads is
  recorded too: "Squads" below.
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
  still with the judge (`fairOpen`, `writeRewardQueue`), so a match's last half goes in with it. **A lone party's bot work** (Dec 17,
  [2026-12-17-squads-lone-sample.md](../decisions/2026-12-17-squads-lone-sample.md)): a share is sampled on the engine server, and an
  answer `JUDGES.soloBlame` points or more off strikes the device, takes its squads' crates and opens a watch case by "judges" on its
  account (`loneWhy`, written on its own by `writeLoneStrikes`, so a resigner's is recorded too: [squads.md](squads.md), "One party's
  word").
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
- **The Weekly Cup's prize hold** (Dec 3; [events.md](events.md)): its games are `ranked_1v1_games` rows (`event` set, never rated), so
  1 v 1's checks read them. The deep check (tier 0) reads each winner's games (`eventDeepCheck`, from the cron's `advancePayouts`), and
  then nothing is paid until a person signs the event off on `/admin/events` (the audit's look, then pay, Dec 3). A winner in review,
  pooled, locked or with unread games (a locked player's are never scored, so they count as unread at once, freed or banned since too) waits there while the others are paid; `cupReading` reads each winner's Cup games alone. Its card shows
  each prize player's case or link, reports on their event games, games the deep check gave up on or didn't finish in 72 hours, and
  devices shared with other entrants. Fair play never refuses a sign-up (a line only held accounts got would be a tell: the Weekly Cup
  review's M5); only an account sharing a device with an entrant (30 days) is refused. **A ban disqualifies** from any event running or
  not yet signed off (setCase → events.ts `disqualifyBanned`, logged as `fairplay:<by>`); a lifted ban doesn't undo it (the events
  page's Undo does). Disqualify on `/admin/events` strikes the player; whoever moves up after being paid is owed the difference,
  and taking back a banned player's paid prize is a follow-up.
- **Santa's prize hold** (Dec 18; [santa-match.md](santa-match.md); `santa-match.ts`): a server-refereed win against Santa grants
  the Claus Crate only when that match's own check is clean, at least `FAIRPLAY.score.minCounted` of the player's own moves counted, no more turns left out for his powers than counted,
  and the account's case isn't open (a watch that only an earlier held crate opened aside). Otherwise the crate is held
  (`claus_crate_holds`, one row per account) and a watch case is raised by "santa" (an automatic source: never for a resident, never
  lowering a case). A person grants it or closes the hold on the case page ("Santa's prize", `claus:grant`, `claus:void`), each
  with a reason on the case's log. Tests: `santa-match.test.ts`.
- **The boss results guard** (Nov 30; `fairplay-bosses.ts`, `packages/anticheat/src/boss-guard.ts`, `FAIRPLAY.bosses`): every boss battle is a `fairplay_bosses` row (online: who hosted
  him, checked or why not; shown, never weighed; a Boss alone game left: its loss); the schedule takes the longest waiting and weighs Boss alone and tower wins against
  online strength (none counts as 1,800; one from under 5 judged matches 400 above its reading, up to 1,800 (a reading of 1,800 or more counts as read); quick wins only against bosses they'd probably lose), flagging only the extreme: the `bosses`
  tab, a player's page ("Weigh now", Clear), the digest, `NOT_BOSS_FLAGGED`. Never a ban or the pool. A weigh marks its rows read only with its verdict (one batch
  with the flag; rows recorded during it wait), so a failed one is weighed again next run. About 6 queries a player, up to 302 a run beside the deep re-check (323 measured at its worst: `deep.perRunPlayers`, 8 players a run);
  at most 50 players a run (`perRun`), so about 4,800 a day: past that, each player is weighed less than daily. Old battles go every run, whatever a weigh does.
  A solo tower floor's row carries the piece item that landed on it (`item`, from the ledger's use for the floor: the device's report of the landing, paid for
  with the item; Dec 6, the review of #1283; since the shop v2, Dec 7, a floor can carry up to 3: `item` is the first of them with a use, `items`
  every one it used and `helps` the moves a Crystal Ball helped, 0 or 1; a party floor's row the same from its room: phase C), shown on the player's page: it still counts as a win or a loss, but never as the strongest boss beaten or the
  highest floor won, and the reason line says how many wins those leave out. Helped wins must keep counting in the wins and their tail: the mark is the
  device's to make, so leaving them out there would let a cheat's device hide every win behind an item.
- **Each banned account keeps its own identity rows** (`fairplay_identities` is keyed by identity and account), so
  clearing one forgets only its own: another ban with the same email still catches new accounts, banned owners
  first. For an account cleared by a person or the reviewer (its latest "cleared" line in the log), `banCheck`
  leaves out the rows written by then (that clearing weighed them) and the rows of accounts banned by evasion (they
  only repeat a ban). So a cousin cleared of an evasion ban stays cleared through a report, a watch or its closing:
  those open a watch or a review, never a ban. A real ban of another account with its identity after the clearing
  catches it. A watch closing on its own doesn't count as a clearing. An account never cleared counts every row
  ([docs/decisions/2026-10-16-integrity-followups.md](../decisions/2026-10-16-integrity-followups.md)).
- **A guest's file stays with the guest** (Dec 14: the sign-in merge is deleted,
  [2026-12-14-guest-merge-deleted.md](../decisions/2026-12-14-guest-merge-deleted.md); a guest plays nothing with others where sign-in is
  set up, so it has no file). Until then a guest's reports, log, judged matches, appeals, device markers, boss battles and case joined
  the account it signed in to (`fairPlayMoves`, deleted); the rows it moved stay, its log lines marked "guest …", which banCheck's links
  still leave out.
- **The crowd's review** (Dec 31, [2026-12-31-fair-reviews.md](../decisions/2026-12-31-fair-reviews.md)): the scores of the newest
  `levels.windowMatches` (10) matches with `reviewCounted` (4) counted moves or more, whatever the mode, averaged over `reviewOver` (5)
  matches at least, at `reviewAverage` (3.5) or more, `reviewMatches` (2) of them at `levels.watch` or more (`reviewAverage`, `atReview`). One match at `levels.watch` opens a watch.
- **The room record** (Jan 1, 2027; [decision](../decisions/2027-01-01-room-record.md); anticheat `room-record.ts`, settings `FAIRPLAY.room`): in a crowd match everybody answers the same position at the same
  moment, so what the others picked, with their ratings, says how hard it was. A player's own picks are then read as a person's of some strength and as an engine's on some share
  of the moves, over their newest `room.matches` (30) matches. At `room.watch` it opens a watch with its own reason line ("the room record: …"), beside the one-match rule, and **nothing more**: no
  review, no pool, no prize held, no deep check asked for in any mode, and nothing for the automated reviewer to decide (`path: "room"`; server `ROOM_ONLY`: at watch by this record alone, with no other evidence in `evidenceDays` (1 v 1's "back to none" line is none), so its lines never keep another watch's holds alive). A watch by
  anything else on the same case does all it did before. Past a player's newest 20 matches only this record reads on. A pick counts only with `room.others` (9) others in the room, and its line is logged once a day at most. It's free: the round's own numbers. Each pick keeps the room's answers (`FairMove.room`: each move's count, its pickers' ratings added up and
  what it gave away, never a name or id; one object for everybody in the position, since a match's picks are one stored value, 1.6 MB at the longest match of the 8 it may be: docs/decisions/2027-01-02-lobby-save-size.md), deleted with the moves; the match's summary keeps a few numbers a pick (`summary.room`), so the record outlives them. Squads has no crowd and isn't read. The full file reads it too (`roomReader`).
- **Reports** never ban anyone, and a cheating report opens no case (Dec 31, the same decision): it gives the player a place in the deep
  check's queue (`askDeep`: a `note` line in `fairplay_log` by `reports`), and only their games decide. The place takes in their newest `reports.placeGames` matches
  and 1 v 1 games (1 v 1: those read past Maia's range), the one reported, and what they play in the next `placeNextDays`; one a player in
  `placeDays`. The reporter must be signed in, have shared a match with them (`SHARED_MATCH`) and be no test account; `placesPerReporter`
  and `cleanReports` limit each. A report made during the match gets its place from the 15-minute schedule once both results are in (`placeWaiting`). The review page's `reported` tab lists the players reported for cheating with no case open. Other reasons open a watch, for a person to read. A report of a line in
  the town square's chat ("Offensive chat", Oct 28: [chat.md](chat.md)) carries the line's text and time, read from the
  server's room, and the case page shows it under Reports. So does the profile sheet's chat report ("Something they typed in
  chat", Dec 3): the player's recent typed lines the server held (`reports.lines`), with Remove on the player's own global chat
  line (logged in `chat_mod_log`, which answers the report); counted apart from the other reasons, and a quiet Discord line says how
  many chat reports from the last `CHAT_MOD.keepDecisionsDays` wait (`chat-reports.ts`), and "Needs you" has a line for each reported player ([ops.md](ops.md)). Both keep their words `CHAT_MOD.keepDecisionsDays` after the report. The automated reviewer's API gets
  either without the words and refuses to let it clear such a case: a moderator reads the lines first. The schedule lets go of cases open from
  before Dec 31 that rest only on the rules that ended then (`letGoOld`); one a person opened, decided or added to stays.
- **The full file** (Jan 1, 2027; [decision](../decisions/2027-01-01-full-file.md); anticheat `full-file.ts`, server `fairplay-file.ts`, table `fairplay_files`, settings `FAIRPLAY.file`): one
  player's stored games (the newest 100 of each kind) read by every check, on the case page for a person to weigh. Two different people's cheating reports (within the limits above; two accounts on one device are one), a review or the
  pool, a 1 v 1 watch (never a crowd one: a fifth of honest people get it), or the page's button asks for it; the schedule builds it. **Logged only:** nothing reads it, and it asks for no deep reads, which would move the live levels; it's built again as the ones asked for come in. **For launch:** raise `perRun` (3, so 288 a day) at a few thousand players.
  To add a check, write a `Reader` and add one line to `READERS`. The 1 v 1 ones start at each game's 5th judged move (`skipMoves`). Checks of the same games are averaged, then different games added (`addUp`). `trial: true` keeps an unproven one stored only: now [plain answers](../decisions/2027-01-01-plain-answers.md) (how fast they take back), [quick moves](../decisions/2027-01-01-quick-move-prices.md), and `fitted-readers.ts`'s two (hard moves; newest games together), which read the newest 25 games from move 15 on (`fromMove`).
- **Residents** (Nov 25; [accounts.md](accounts.md)): their matches are recorded as anyone's, with what detection would have done in
  `fairplay_matches.would`. Detection, reports and evasion never open or move their case (`setCase`, `raiseCase`; a person still can); their
  own reports are dropped; a report of one is kept, with no case; never pooled; the deep re-check skips them. A real person's crowd
  (`crowd`, `crowdFound`, `picks` in their judged moves) leaves residents' picks out; a resident's own rows keep everyone. Each resident
  shows a 1 v 1 flag of its own (Dec 6, [country flags](../decisions/2026-12-06-country-flags.md)): core's `residentCountry`, a country
  of its home region by `RESIDENTS.regions[].countries` from its seed (ops.md, the roster), saved by the residents route before its first
  GET `/api/me`.
- **Deleting an account never gets around fair play** (`account-data.ts`; [accounts.md](accounts.md)). A banned,
  in-review or pooled account's case, log, hashed identities and device markers stay under its old id; its judged moves, match
  summaries and appeals go. A new account with one of its identities is banned again, or goes to review or the pool (`banCheck`).
  A decision by a person or the reviewer since evasion put an account in review or the pool for an owner (a deleted or banned account
  with its identity, a banned account on its device) weighs that owner (`WEIGHED`, in `identityOwner` and the banned-device query), so a
  Watch holds at the next PLAY instead of a new review holding the results again each time; another owner is weighed afresh, and a
  clearing still leaves out every row it weighed (#1177's review, S1 a).
  The review page shows it as "Deleted player", and a person can still decide it (the automated reviewer can't: 409).
  Lifting a ban, or deciding a review any way but a ban, forgets that account's identities (not another's), and a deleted account's
  device markers too. An in-review or pooled one's identities and device markers go `FAIRPLAY.deletedKeepDays` (90) after the deletion
  (`purgeEvidence`); a ban's stay while it stands ([-evasion-followup.md](../decisions/2026-12-02-anticheat-evasion-followup.md)). An account fair play hasn't acted on leaves nothing in fair play's tables.
- **What a player wears is the server's word** (Dec 6, audit job D; [2026-12-06-audit-d.md](../decisions/2026-12-06-audit-d.md)): every
  lobby, Squads lobby and party reads a player's look from their inventory as they join (`wornLook`, `locker.ts`) and ignores the `look`
  their app sends, so a modified app can't show others items it doesn't own. Guard: `packages/server/test/looks-from-locker.test.ts`;
  the shop's page ([shop.md](shop.md)) has the rest.
- **A ban needs the deep re-check:** a flagged player's counted moves searched again on the engine server (its own
  instance, `fairplay-1`, its own daily budget, from the Worker's schedule: cases in review at once, the rest
  off-peak), over every legal move in groups of at most 8 (`moveGroups`), never the judges' list, which a device
  sent (Nov 10); every match of a pooled player is queued, whatever it scored; a position's whole budget taken before its first search, and outside a review, a ban or the pool a match only as far as
  `levels.banMatchChecked` (8) moves (a review queues the rest: `setCase`), but for one scoring `deep.fullScore` (8), before its reads or after, read as a review's are. A report's places wait behind watch's and the pool's matches. The judges' quick numbers can open a review, never a ban. **Detection never bans since Nov 10**
  (the outside review's finding 3): at the ban bar it pools (`FAIRPLAY.enforcement: "pool"`); bans are a person's. A move in a position Stockfish refuses is
  passed over (the engine server never gets one: [engine.md](engine.md)), so it can't stop the queue.
  When a search gets no answer, the run asks a known position (two kings, `KNOWN`), then the first one again. The known one silent too: the
  server is down or still starting, so the run ends and nothing is counted. The first one alone silent: its match has had a try and is passed
  over for the run (three matches at most a run). After `deep.failTries` (3) tries its match waits behind every other, never counted as read
  (`deep_fails`), with one line on the ops page (`fairplay-deep`), and a look with one gives up its place to the others' until it's answered.
  While the crowd's one look waits, `deep.lookShare` (a third) of the day's searches is kept for it (`lookKept`): off-peak it goes first until
  that's spent, and what's left when those hours end goes back to reviews and the closer watch.
- **Near the engine's best** (Eric, Nov 11): a deep-checked pick counts as the engine's best at rank 1 or within `deep.nearBestLoss` (1 point)
  of it (`nearBest`): the share bars read that, and the evidence never counts such a pick as "neither". The review page says "82% near the
  engine's best" and marks a move "≈ engine". Its numbers: `reports/fairplay.md`, "Near the engine's best" (`fairplay-maia.ts`: Maia 2200-2600 people).
- **1 v 1** (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; [ranked.md](ranked.md); settings `FAIRPLAY.duel`; numbers
  `reports/fairplay-duel.md`): every ranked game is checked automatically (but an admin's test-ladder game against the server's bot: kept
  with `test_ladder` 1, no `pre`, settled at once, no device asked; [ranked.md](ranked.md), "The test ladder"). The decisions, in order:
  [2026-12-01-duel-detection.md](../decisions/2026-12-01-duel-detection.md) (devices first, the fast path),
  [-v2.md](../decisions/2026-12-01-duel-detection-v2.md) (the human-move check, the anchor),
  [-top.md](../decisions/2026-12-01-duel-detection-top.md) (past Maia's range),
  [-simplify.md](../decisions/2026-12-01-duel-detection-simplify.md) (Dec 1: no side left alone, the evidence alone decides, the deep check
  on the residents' host, Maia's unscored moves scored, bars past the range as a start and a step),
  [-simplify-review.md](../decisions/2026-12-01-duel-detection-simplify-review.md) (its review's fixes: differences never a watch, the deep
  read replacing the devices' in range, stale waits ended, two draws pooled), and
  [-theory.md](../decisions/2026-12-01-duel-detection-theory.md) (opening theory is never evidence) and its review's follow-ups,
  [2026-12-02-duel-detection-theory-followup.md](../decisions/2026-12-02-duel-detection-theory-followup.md).
  - **Opening theory is never scored** (Dec 1; chess `theory.ts`): a move played into a well-known position, every move before it too,
    is preparation. The set (`packages/chess/src/theory-data.ts`, built by `packages/chess/scripts/build-theory.ts` from the Lichess masters
    explorer's games up to a fixed month (`THEORY_DATA.until`), whose kept positions are committed in `data/theory-masters.txt.gz` so `pack`
    rebuilds it exactly, and our named openings' TSVs) holds every masters position reached by moves of 500 games or
    more (`THEORY_DATA.bar`) and every position along a named line, 14,887 in all, as 32-bit hashes. The hash's starting value
    (`THEORY_DATA.basis`) is chosen so no position one move outside the set matches a hash in it, so no game leaves theory unscored by
    chance. The first move into a position outside it counts, and so
    does everything after it, even a move back into a known one (`theoryPlies`). The book's 8 plies never count either way
    (`duelCountFrom`: the later of the two). Real online games leave theory early (`reports/fairplay-duel.md`, "Opening theory").
  - **Both devices score it** (a game between two people). A finished ranked game's outcome names the plies to score (`judge`: from
    the book on, both sides', at most `maxPlies` counted from the book, then the theory plies left out (`duelCountFrom`), so theory only
    takes plies away; `judgeAsks`; a side stored before theory was left out is read without its theory plies); each player's app scores them with the judge's own job (the top 8 at
    the game's engine budget and the pick: chess `duel/judge.ts`, app `duel-judge.ts`, on its own engine, a dozen plies a post) and
    posts the raw numbers with its build (`version: { app, engine }`, chess `duelJudgeVersion`: the engine file, its budget and the
    judge's revision `DUEL_JUDGE_REV`, which is bumped whenever a change alters a device's numbers) to `POST /api/1v1/judge`
    (`acceptJudging`: a player of the game only, until it settles; each report worked out by `judgedBoard`, one that doesn't hold
    together dropped; kept in `ranked_1v1_games.judged` by the poster's side). The answer is only `{ settled }`. A player's moves are
    taken from the other's device and count as **agreed** when their own device's number is identical on the same build.
  - **Our residents' program scores what the devices didn't agree on** (Dec 1, simplified; Fable's points 1 and 9; it runs this and every check
    below with no resident playing too, `RESIDENTS_PLAY` "0", Dec 26: [ops.md](ops.md), "Residents, the host"): a ply one device
    never scored, a difference, two builds, or two accounts on one device (`fairplay_devices`: no device's number counts). It's listed
    `settleMinutes` after the game (`GET /api/admin/residents/judge`, `residentsJudgeList`: the plies needed), scored by the same job on
    the same WebAssembly build in Node (`scripts/residents/judge.ts`), and posted with its build (`residentJudging`, kept under `r`); the
    game settles when every person's ply has a number standing. Against a resident neither app is asked and the program scores the
    person's moves the same way (the resident's side holds them); between two residents nobody is checked. **A device whose number
    differs from ours on the same build** is recorded against its owner only (`x` on the side: `own` the mover's device, `theirs` the
    other's), with each device's app version (`a`, the #1127 review's N1), and shown on the case page. It's never scored while
    `disputeWatch` is off (the #1127 review's S1): ours replace any difference, so lying gains nothing, and an honest device can differ in
    ways the build doesn't name (an ARM phone, a page whose engine file was updated under it). Turn it back on once real phones' logs show
    no honest mismatch. Two
    builds are never compared: a mismatch is a missing check, never a dispute. A game our program hasn't scored within
    `programWaitHours` settles with those plies left out (`n.missing`) and the side asks for the deep check; the program's late numbers
    still fill it (`lateNumbers`: what's still missing is the plies still listed less those filled, so a side stored before theory was left
    out clears too). `n` on the side: `agreed` (both devices), `ours`, `missing`, `builds` (plies the devices scored on
    different builds), `spot` (plies drawn, and scored since). **Once a game both devices scored has settled, our program scores `spotPlies` (2)
    plies a side too** (Jan 1, [the decision](../decisions/2027-01-01-duel-rescore.md)), drawn at random, after everything else it's asked for; one that
    differs, whatever build the device names, and it scores the rest (after every other game's draw, one game at a time); a moved player's case says so. Then ours stand in the side's numbers (`spotNumbers`; `judged` is kept until then). Nothing waits for it. No move counts from one device alone, so nothing waits on the engine server first and no evidence is projected.
  - **The human-move check** (v2): every settled side's moves are priced by our residents' program with Maia-3 at the level the side is
    read against (`scripts/residents/human.ts`; `GET`/`POST /api/admin/residents/human`: `residentsHumanList`, `residentHuman`; `h` on the
    side; `human_wait` 1 to price, 2 only plies priced before and corrected since, 3 only what it failed on, listed last: S4). The level is who they were going in (core `duelAnchor`: the
    lower of their rating now plus `human.anchor.rdTimes` deviations and their rating `human.anchor.games` games before plus
    `anchor.growth`, from `fairplay_duel_trail`; a new account's 1500 ± 350 reads as 2200; after a person's decision never below the top
    of their rating then, nor above the top of their rating now: S2, N4). Past `human.levelMax` with a settled deviation (about 2380) it's
    read at `levelMax` and marked (`hi`): only its own bars read it. **An anchored game** (below the top of their rating, held down by
    their rating 50 games before: core `duelGameAnchored`) is priced at that top too (Fable's point 5, Dec 2:
    [2026-12-02-anticheat-anchored-review.md](../decisions/2026-12-02-anticheat-anchored-review.md); core `duelReviewTop`): the
    side keeps it as `T` (`Thi` past the range), its prices as `ht`, the deep check's as `dht`; the pricing list asks for the side twice,
    and the deep check's list names the `top` it prices its group at too (`topPrices`). The level holds while those prices wait. The
    top is read with a settled deviation, the level at which the game stops being anchored (the #1157 review's S3: with a deviation
    widened by a break, a climb of 200 was read for a review 170 points more leniently than a climb of 140). A deep read of an anchored
    side without its `topPrices` for every ply it scored is refused (400; the program then posts it as failed, and after
    `deep.failTries` the devices' read stands): within the range the deep read replaces the devices', so it would leave a review
    nothing to read in that game for good (S1: an older program answers a newer server's asks until its games end). The case page
    names both levels for an anchored game (each move's "a person plays it" is the watch level's: N3). **Unscored moves** (Fable's point 7): in a ply whose judge's top
    `human.fullTop` moves are all near the best or good, in a position with more (core `duelFullTop`; the list sends the judge's best score,
    `best`), the program first scores Maia's moves of `human.scoreChance` or more that the judge didn't, with the judge's own search
    (`human-price.ts`): Maia puts 13% of her chance on sound moves the judge never scored there (4.6% elsewhere, where the 8th move is
    mostly a mistake already), which read as mistakes before. Leaving those plies out instead cost a third of the first game's catch at 1800 and
    above. An unpriced move isn't read; while a game
    in the window waits for its prices the level never falls (S1), unless the program failed on it or the level is from before the
    case's last decision (N3).
  - **Quick moves, logged only** (`q`; `duel.quick`; [why](../decisions/2027-01-01-quick-move-prices.md)): the program also prices fast moves
    at a level `below` the side's, except for new accounts (`quickKnown`). Only `duelQuick` reads them, and no level, case or result. On public
    blitz and rapid games (24 quick moves each), none of 120 real 2200s read 20 to 1 as a much weaker player; 44 of 120 1400s read as 2200s did.
  - **The deep check** (Dec 1, simplified; Fable's point 4, the #1126 review's S4, S5): the full network at `deep.nodes` on the
    residents' host (`scripts/residents/deep-check.ts`, run by the pricing loop when nothing waits to be priced), one search a position over
    `duel.deep.group` moves: the move played, the judge's best, the moves Maia gives a person at the level `deep.realChance` or more, then
    her next likeliest (core `duelDeepGroup`), priced by Maia over the group's own classes in the same pass (`GET`/`POST
    /api/admin/residents/deep`: `residentsDeepList`, `residentDeep`; `dm`, `dh` on the side, beside the devices' `m`). About 7.6 s a search
    and 2.5 minutes a side on one vCPU, about $0.003 a side (the engine server's would be about 0.9¢, and its budget about 13 sides a
    day: the report's "The deep check's queue"). Its order (core `duelDeepOrder`, the tier kept on the row in `server_wait`): tier 0
    the games of a player in review, the pool or with a cheating report's place, and the new games of one at watch; 1 a watched player's other games, the
    verdict's ask past Maia's range (`deepFirst`: the newest game there it hasn't read, once a watch) and upsets (`upsetGap`); 2 new
    accounts (`newGames`) and fast risers (`riseGap` over `riseGames`); a case's or a place's first within a tier, then the newest; a side it failed
    on last, and after `deep.failTries` it stops waiting. A tier 2 or 3 wait ends `deep.waitDays` after its game (`endStaleWaits`, run by
    `duelRun`; the #1127 review's S5: at launch nearly every account is new), unless the side's player is at watch, in
    review or the pool (D2): a case moves the player's waiting games up as it comes (`fairplay-queue.ts` `raiseWaits`), and a cheating report's place the games it asks for (`askDeep`). The pricing loop reads a deep side whenever a pass priced
    nothing (M1), starts its engines outside the per-side catch so one that won't load charges no side, and posts a deep read refused
    as malformed (400) again as failed (D1). The case page's press sends a player's 20 newest games at tier 0
    (`checkDuelGames`), with or without the engine server (N2). Dec 31: the list looks through the newest 100 of each tier
    ([why](../decisions/2026-12-31-bounded-deep-queue.md)), and between two of a read's positions the program prices the games that came
    in meanwhile (`deep.priceEvery`; [why](../decisions/2026-12-31-pricing-between-deep-reads.md)).
    The engine server no longer checks 1 v 1.
  - **The 1 v 1 level** (core `duelLevel`, after every check: `duelRelevel`): the newest `windowGames` checked games of `windowDays`
    since the case's last decision. Every counted, priced move is near the engine's best, good or a mistake; a person at the game's
    level plays each with Maia's chances (`human.blend` of them v1's fitted `honest` chances; none under `human.floor`), an engine user
    with `cheat`'s. The evidence is a **mixture**: the most, over an engine share p, of how much likelier the moves are from someone
    using the engine on that share than from the person (`mixtureFit`), with **critical moments** (a person goes wrong there
    `human.critMistake` of the time or more) given their own share. **The evidence alone decides** (Dec 1, simplified: accuracy,
    results and the climb once added points that never changed a level):
    - **Over the games:** the strongest run of the newest `minRun`+ games within Maia's range: a watch from `levels.watch`, a review from
      `levels.review` over the games as a review reads them: an anchored game at the top of their rating, as everyone else's games are
      read, its watch at the anchored level (an honest improver's rating trails them; Fable's point 5, Dec 2: before, a review didn't read
      an anchored game at all, so a climb of 150 put an every-move engine user out of a review's reach); never with fewer than `minGames`
      games of `minCounted`+ priced moves.
    - **The slow total** (Fable's 1.1, Dec 3; [2026-12-02-anticheat-slow-total.md](../decisions/2026-12-02-anticheat-slow-total.md),
      numbers in `reports/anticheat-slow.md`; anticheat `duelSlowTotal`, `signals.slow`): that run goes on past the window, to the
      newest `slow.games` (30) of the last `slow.days` (90) since the case's last decision, read as the run is (within Maia's range, an
      anchored game at the top of their rating for a review), so engine help on a third of the moves adds up. Each game past the
      newest `windowGames` allows `slow.step` (0.3) of evidence; the bars are the run's own. Up to ten games nothing changed. On real
      games it reviewed no clean player today's rules don't (320 of them) and takes the engine on 30% of moves from 43% to 62%
      reviewed within 30 games. The sims' honest people, the upper bound, pay: steady held-out people reviewed 87 per 1,000 within 30
      games from 67, pooled 31.8 per 1,000 in 21 days from 27.4, none locked. The server reads those games for every relevel (`duelInputs`), the case page the same ones.
      A game cleared after `gamesKeepDays` is read from the summary it leaves (Dec 22; `kept`, core `duelKeep`: each side's weights in the
      evidence, no moves), so the total reads all its games for all its days; the newest ten are always whole games.
      A summary keeps the settings of the day it was made, and `signals.slow.summaries` counts the ones read. Results
      as evidence were measured and left out (they reviewed an honest improver wherever they added catch): a fact on the case page.
    - **The guard** (Jan 2027; `guard`, anticheat `duelLaterAgrees`): a review stands only if the moves past each game's first `guard.after`
      (4) counted ones say an engine by themselves too, critical moments given their own share as above, by `guard.evidence` (4, 55 to 1) over
      some run of the newest games; without that it's a watch. A person can know a line's first moves by heart; nobody knows the rest. On every
      path, past Maia's range too.
    - **The two-game rule** (Jan 2027; `odds`, anticheat `duel-odds.ts`; [decision](../decisions/2027-01-01-two-game-rule.md)): every move past
      theory but lost and forced ones, won positions too, is priced: an engine's chance of a move at that place in the judge's list over a
      person's chance of that move (Maia's). Two games in a row past `odds.bars[0]`, or 3 to 6 past theirs, are a review, so the silent pool,
      if the moves past each game's first 8 agree (`late`: an opening learned at home). Winning more than their rating expects in the ten games
      before the run raises the bar, at most by 5 (`results`; results from before the case's last decision count here alone, the pool's never), so
      nobody's own cheated wins count for them. A game not settled or priced yet breaks a row until it's read (`duelAround`). It never locks a
      pooled player (`duelLockSettings`): a rating too low for someone stays too low there. It does hold up their release. One game past `notice.bar`: **noticed**
      (`fairplay_duel_noticed`): our program reads their next games first, as each ends, and their next search meets nobody for up to
      30 s while it does (`noticedHold`, the ticket's `holdUntil`), with nothing shown. Table: games where every move is the engine's, on 114
      people's real positions. The fit has met these engines; fitted without it, each was caught about as often (Stockfish 19: 69%).

      | Played by | Noticed after 1 | Pooled by game 2 | By game 4 | By game 6 |
      |---|---|---|---|---|
      | Our judge's engine | 95% | 89% | 98% | 99% |
      | Stockfish 19 | 86% | 68% | 90% | 96% |
      | Stockfish 16, a phone | 85% | 68% | 91% | 98% |
      | Stockfish 10 | 73% | 28% | 62% | 80% |
      | Ethereal 12 | 52% | 18% | 43% | 61% |
      | Stockfish 16, weak | 50% | 18% | 44% | 58% |
      | Toga II 3 | 39% | 13% | 29% | 46% |
      | Glaurung 2.2 | 34% | 5% | 21% | 27% |

      Honest people: none of the 835 who set the bars was pooled (the highest pair 3.1 against 9.6), nor any of 145 hard ones kept unseen and read
      once on the frozen numbers (the highest −0.4): that alone fits a true rate of up to about 2 in 100 of such people. Carried on to 100 games each, about 1.8 per 1,000 pooled wrongly by two
      games and 1.6 by longer runs. **Limits:** those rates are a curve past what was seen, not a count, and 8 to 16 people stand for each hard
      kind (opening experts, strong new accounts and improvers about 6 per 1,000 by two games). **Kinds to watch** by the longer runs: premovers
      (2.8 per 1,000 by two games, 4.6 by three to six) and very slow players (0.7, 2.5); the digest counts the two apart.
      Games past Maia's range aren't read here, nor ones under 4 readable moves (1 player in 11 has one in their first two).
      A later 300 unseen people (the second reading's, below): none pooled, but one honest pair read 7.4, and by themselves they carry on to 14.4
      per 1,000 over 100 games (90% range 0.6 to 81; most of it that one player), against 0.6 on the 835. All 1,135 together: 1.7 (0.4 to 8.2).
    - **The second reading, for people who mix in the engine's 2nd and 3rd choices** (`odds.mix`; Jan 1;
      [decision](../decisions/2027-01-01-mixed-choices.md)): the same moves and prices with a fit of its own, bars for 2, 4 and 6 games in a
      row, and its own notice. Past either reading is the pool; the rest is as above. Pooled by game 2 / 4 / 6, Stockfish 19 on 114 people's
      positions (Stockfish 16 within 3 points), skipping a choice over 100 centipawns worse, each read by a fit of the other half:

      | They play | The first reading alone | Both |
      |---|---|---|
      | Any of the top 3 | 25 / 53 / 73% | 39 / 70 / 88% |
      | Best half the time, else 2nd or 3rd | 35 / 65 / 83% | 43 / 73 / 90% |
      | Only the 2nd or 3rd | 4 / 17 / 29% | 37 / 69 / 87% |

      Honest people: none of 300 unseen ones pooled in 12 games each (the highest pair 5.7 against 11; almost nobody there was above about
      2400, past Maia's range). Both readings together: about 4 per 1,000 wrongly over 100 games, 9 to 10 for the hard kinds.
      It keeps mixers in the pool: of those on any of the top 3, 1.6% are let out within 40 games (9.2% with the first reading alone); only the 2nd
      or 3rd, 12% (64%). People on their own moves get out as before (`two-games-mix-pool.ts`).
      **How soon a wrongly moved player gets out:** the one test on 211 people nobody had tuned on (`anticheat-real/WAY-OUT-PASS.md`; all 28 lines passed):

      | Out within 10 / 20 pool games | Before `release.odds` | With it |
      |---|---|---|
      | Everybody | 83 / 97% | 97 / 99% |
      | The tenth likeliest to be moved by mistake (21 people) | 79 / 95% | 95 / 100% |
      | That tenth, on half-length games | 62 / 89% | 76 / 93% |
      | An engine on 3 moves in 10 | 15 / 47% | 27 / 54% |
      | The best move in their first 8 moves alone | 1 / 19% | 8 / 22% |
      | Any of the top 3; the best move always | 0.2 / 0.5%; 0 / 0% | the same |

      Of its people 2 are improvers, and nobody is prepared or titled. The pool simulation's made-up players got out slower before it (22 of 97 within 10, 35 of 86
      within 20) and haven't been run with it.
    - **The fast path** (`fast`): one game's evidence over `fast.minCounted`+ moves, `fast.one` or more, or the newest two in a row
      `fast.two` or more: a review at once. An anchored game: a watch at its anchored level, a review at the top of their rating.
    - **Past Maia's range** (`above`): every run of their games there in a row (a short game between two others passed over), their
      moves together, against a bar of `start` plus `step` for each game after the first: `above.review` on the devices' numbers,
      `above.deep` when the deep check read every game of the run, `above.watch` for a watch; each allows for their strength
      (`above.drift`: `per100` a game for each 100 the top of their rating is past `from`, core `duelAboveDrift`), since an honest
      player's evidence a game there grows about 0.44 for each 100 rating points. An anchored game whose top is past the range is read
      here at that top (Fable's point 5), by the review bar and the watch bar; its anchored level still counts toward a watch within
      the range.
    - **The deep read:** within Maia's range the deep check's numbers replace the devices' for the games it read, as main's server check
      did (`deep.inRange`, the #1127 review's S2: keeping the higher of the two raised honest improvers' reviews by a third or more). Past
      the range a game it read is read twice, as the devices' numbers and as its own, and the higher level stands (S4).
    - Numbers that differed from ours against `disputeWatch` different opponents: a watch, while that's on (off since the #1127 review).
    - **Set on real games** (Dec 2; [2026-12-02-anticheat-real-games.md](../decisions/2026-12-02-anticheat-real-games.md), the review's
      fixes [2026-12-02-anticheat-real-games-fixes.md](../decisions/2026-12-02-anticheat-real-games-fixes.md), numbers in
      `reports/anticheat-real.md`), each over the window's games; the first two within Maia's range on the read the main check takes there
      (the deep check's numbers where it read a game, so the deep check, "Weigh now" and the deep-read release can lower them: the #1155
      review's S3):
      - **An engine's 2nd or 3rd choice** (anticheat `duelSecondChances`, `duelSecondRatio`; Fable's idea 3): someone who plays the engine's
        second or third move every time is rarely near its best, so the main check reads them as a strong person. Each counted, priced move
        within Maia's range is read against a player who picks the judge's 2nd or 3rd best move (their outcomes from the check's own `near`
        and `sound` counts, half each, `second.mix` of it), as a mixture; `second.watch` evidence a watch, `second.review` a review over
        the games as a review reads them (an anchored game toward its watch at its anchored level, as the main check's: the #1155 review's
        M2; toward its review at the top of their rating: Fable's point 5), each with `minGames` solid games. The anchored re-read of
        real clean improvers: the report's "Anchored improvers".
      - **Hard finds** (anticheat `duelFinds`; Eric's idea, Dec 1): past ply `finds.from`, the counted moves near the engine's best where a person
        at the level finds that at most `human.findMax` of the time, against the number such a person would find there (a z-score), once
        such a person would find `finds.minExpected` or more. Shown as a fact and never a flag (`finds.watch` null): on real players it
        separated the marked ones best of all (AUC 0.73), but as a watch it caught no one the level didn't already, since the evidence
        weighs the same moves.
      - **Timing** (anticheat `duelTiming`; Fable's idea 1): each player their own control, over moves past move 8 with `timing.calm` seconds or
        more on the clock (by speed, `duelSpeedOf`; each move's clock from the game's control and think times, `duelClocks`, the first two moves untimed as the game's clocks are: Dec 4): how think time
        relates to loss (an honest person's long thinks end worse), good moves among slow ones, instant moves, a recapture's time and the
        spread of think times, each against clean real players' (`timing.clean`, by speed: since Dec 28 1+1 is bullet, 3+2 and 5+3 blitz, 7+2 and 10+0 rapid; bullet, 1+1 and the old 2+1 alike, uses blitz's until
        a new run measures bullet: the scale run's rule 4 was never read, since its count needed the run's private key, which is gone;
        that run should read 2+1 players under any 1+1 numbers before they apply to 2+1), added up; a window of mixed speeds reads the
        games at the newest game's speed. Shown as a fact and never a flag (`timing.watch` null; the score has no ceiling, so a finite
        "never" could be reached: the #1155 review's S2): over ten games on our own numbers it told marked players from clean ones too
        weakly (AUC 0.58), though on Lichess's own evaluations over more games it adds to accuracy (the report's "Timing").
      - **The bars of the games and the fast path** were lowered on real players (Dec 2: `fast.one` 8 and `fast.two` 11, `levels` 10
        and 14): 236 clean real players over 30 games never came near the old ones (the highest one game 5.8, the highest run 7.3). Past
        Maia's range they stay as set (#1126's N3). At scale (Dec 3; [2026-12-02-anticheat-real-scale.md](../decisions/2026-12-02-anticheat-real-scale.md),
        the report's "At scale") no bar moved: 3 of 5,125 random clean players were reviewed over 30 games (0.6 per 1,000, 95% range 0.2
        to 1.7; the tail fit 0.48 to 0.91 within Maia's range, about 0.7 to 1.1 overall), and none of 600 in 1+1. Honest improvers miss
        the definition of done under main's rules with #1157 and the slow total: 5.5 per 1,000 reviewed, rapid ones 11. Rule 2, read as
        meant, passes the run's review at 12 alone; a call made after the numbers (it tests only the joint steps) kept it out, and it's a
        proposal for Eric.
    **Facts for a person, never scored:** strength against what their rating shows, results against Elo's expectation, the climb (their
    rating `anchor.games` games before against now), mistakes made against those a person at their level makes (core `duelMistakes`;
    measured in the report, "Mistakes"), think time at critical moments against the rest, and page switches: each move's count of the
    times the player's page was switched away from during their move (app `duel.ts`, the move's `away`, kept by ply in
    `ranked_1v1_games.away`; only a browser can see it, so it's weak and only shown). A flag raises the case (`raiseCase`, by
    "detection", the reason starting "1 v 1:"; held to watch under `enforcement: "watch"`), adds no line when it's already there, and
    never bans; since Dec 2 a review level pools them quietly (HunChess AntiCheat, above; under `enforcement: "review"`, a review as
    before). Residents are never acted on. The level
    is kept for the review page while it's watch or review (`fairplay_duel`); when it falls back to none while the case still holds
    them on a 1 v 1 reason, a note says so for a person to release them (N3).
  - **The review page:** the `1v1` tab lists flagged players with their level, evidence, case and signals, reviews first, then by the
    level's strongest reason past its bar (`signals.strongest`: the check whose evidence is furthest past its bar at that level; the #1155
    review's S1, so a review by the 2nd/3rd check alone isn't listed last), each row's 2nd/3rd check, hard finds and timing shown. A case page's "1 v 1 games"
    shows the level with its reasons and facts, "Weigh their 1 v 1 games now" (`duel:weigh`), and each game: who scored it (the counts,
    a shared device, a device that lied), whether it waits for the deep check and why, and two reads when the deep check read it (each
    with the human-move check's summary, mistakes against a person's, think time, page switches, and every move: Maia's chance a person
    plays it, "a person almost never finds it", critical moments). The reviewer's API has `duel` (and `policy.duel`).
  - **One-sided pairs** (Dec 31; [decision](../decisions/2026-12-31-one-sided-pairs.md); numbers `reports/one-sided-pairs.md`): the review page's `pairs`
    tab lists two accounts with `duel.pairs.minGames` (15) rated games against each other in 30 days, one winning `minShare` (70%) or more and
    `bar` (3) standard deviations above what their ratings said (anticheat `pairs.ts`, server `fairplay-pairs.ts`). Worked out as the tab opens; it opens no case and moves no level.
    A second list (Jan 1; [decision](../decisions/2027-01-01-pairs-many-and-looked.md)) shows one account that gains from several (`duel.pairs.many`, `gainsFromMany`).
    "Looked at" (`/admin/fairplay/looked`, table `fairplay_looked`) takes a row off until the games after it are one-sided by themselves.
  - **Settling and the digest:** the schedule (`duelRun`) settles games past `programWaitHours` with what came, the oldest first, until
    it has spent its share of the run's D1 queries (`OPS.schedule`, [ops.md](ops.md)); the daily digest's 1 v 1 line (`duelDigestLine`) gives the flags, the games
    waiting to settle, the deep check's queue by tier and the games waiting for prices, with "⚠️" first when the oldest waits
    `alertHours` past its time. A device's post costs the server about 30 ms of CPU (285 ms before `legalMoves` was fast, Dec 3);
    re-reading the player's window and their level, about 5 ms a player.
  - **Reports** from the profile, as everywhere (one opened from the game names it). A player in review plays and is rated like anyone
    (Dec 3: no hold), is left off the ladder (`LEFT_OUT`) and earns no play coins; their games are kept past 30 days only while their case is open or an appeal of a ban is waiting
    (purgeEvidence's rule).
- **The review page** `/admin/fairplay` (admins only, `ADMIN_EMAILS`; a tab bar on top since Dec 2 leads to the Payments tab beside it,
  [payments.md](payments.md)) and the reviewer's API `/api/admin/fairplay/*` (a bearer token, `FAIRPLAY_REVIEW_TOKEN`). Every decision goes in the case's log with who and why; the automated
  reviewer never bans (409: a ban is a person's), decides appeals nor changes a ban, and
  reads no email: admins are "admin", typed addresses "[email]" (`forReviewer`; Nov 10). A player's page also has chat moderation's section (warn, chat
  ban, lift, reset the name and icon; admins only: [chat.md](chat.md), "Moderation") and an Account data card (Dec 2: **Download data**
  and **Erase** for a banned or closed account, greyed with why otherwise; the Payments tab's actions, [payments.md](payments.md); an
  erased banned account keeps its file, as when the player deletes it), and a box on the list opens any player's page by id or profile
  link. A player's page reads top to bottom (Dec 23): one plain line (`caseLine`: what was seen, how far past the bar, over how many games),
  the games, Decide, Account data, Chat. Enter in a field presses nothing (`NO_ENTER`), and every button that acts on the account asks
  first, naming the player and what it does (`askButton`; the pressed button's `data-confirm`, else its form's). The 1 v 1 level shows one
  line, its numbers folded, and the games that were read come before those not checked yet.
- **Emails:** a ban notice (the ban screen's line, with the admin's note if any), a ban lifted ("Sign in again to play online") and a
  review cleared go to the player's sign-in address through Resend, from fairplay@; an answer to one goes to support@ (`reply_to`, Dec 31). An
  appeal turned down says to email support; neither email says solo stays open.

- **The bench** (`/bench`, admins only; Jan 1, 2027; [guide](../fairplay-bench.md), [why](../decisions/2027-01-01-the-bench.md)): a volunteer plays the practice bot
  on their own and through a second board, 25 moves a game (`BENCH`), and copies each move's time to us. On their device only: nothing is stored by us, and
  nothing that judges people reads it. Code `packages/app/src/bench/`, reader `scripts/bench-read.ts`, tests app `bench.test.ts`, `e2e/bench.spec.ts`.

## Open items

- **1 v 1's re-score, left for later** ([the decision](../decisions/2027-01-01-duel-rescore.md); its review's F5 and F7): the digest counts a corrected game's wait for prices from when it
  settled, so an old game corrected late reads as pricing being late; and a price asked for just before a correction can stay on a corrected ply,
  only when that side had failed pricing once.
- **The one look reaches few crowd poolings:** a case in review pools with no mode (D5), so the one look applies only to crowd poolings
  that skip a review, such as a deep read that lifts a watch to the ban level (the #1139 delta 2 review).
- **Ranked 1 v 1 after N unranked games for a linked account** (Fable 1.4): not built. A gate only a pooled player's new account meets is a
  tell; one for every new account changes the front door for everyone, which is Eric's call.
- **1 v 1, the engine's 1st and 2nd/3rd choices mixed:** a cheater who plays both splits the evidence across two mixtures that never
  combine (the report's top 3 at random: reviewed 44% within 10 games, against 93% and 69% for each alone). A three-way mixture would read
  both (the #1155 review's nit; [2026-12-02-anticheat-real-games-fixes.md](../decisions/2026-12-02-anticheat-real-games-fixes.md)).
- **1 v 1's gaps on real games** (the report's "What the numbers don't show"): Maia's levels read on Lichess's ratings, not our own
  pool's; an active player's exposure over a year at the fitted rate (at scale, 5.7% to 10.5% for ten ranked games a day).
- **1 v 1 and engine preparation** (the director's and Eric's call): the judge's best planted on real players' first counted moves after
  theory in every game is reviewed 942 per 1,000 at eight a game (874 at the old bars) and 602 at four (243 at the old bars); at scale,
  under today's rules with #1157 and the slow total, 988 at eight and 888 at four (1,100 improvers). The check can't tell memorized
  engine lines from engine use. Real players repeat their own lines past public theory for 0.05 to 0.21 moves a game.
  If deep preparation is a kind of player to keep, leave out moves that repeat the player's own earlier games past theory (the report's
  "Anchored improvers"). The pool sim at the shipped bars: without the theory skip, the lock holds 128 of 525 prepared players
  (`reports/anticheat-pool.md`). The slow total reads more of it: on fresh real players four prepared moves a game are reviewed 838
  per 1,000, from 706 (`reports/anticheat-slow.md`).
- **Fable's whole look (Dec 2; `review.md` on `review/fable-anticheat-whole`), written down, not built:**
  - 1.1: built Dec 3 without the results (the slow total, above). Open: results as evidence, which need a larger improver sample
    to show they don't cost honest improvers (`reports/anticheat-slow.md`, "Results as evidence").
  - 1.3: past 2380, deep-check every game there from the first (the 4 points the real-games report calls spare); 67% of every-move
    engine users there are still free after 21 days in the pool sim at the shipped bars.
  - 1.4: a new account made on a pooled account's device cookie or network starts at watch with tier-0 deep checks, and ranked opens
    after some unranked games (the pool follows the account; the cookie is checked only against banned accounts).
  - 1.5: Squads, score the move played for every member of the duty at a lower weight (a pick a teammate made first is never counted).
  - 1.6: done Jan 1, a few plies of every game (`spotPlies`, above).
  - 2: a pooled player with no lock after N days goes to a person, first in the list (nobody is told, nothing times out, and half are
    still pooled after 21 days).
  - 3: complexity to cut: timing, hard finds and disputes (computed on every relevel and switched off), and 1 v 1's device agreement
    (our program prices every move anyway). Missing: results as evidence (marked players with standout results separate best), and
    resident engine users playing ranked on production for a live catch rate in the digest.
  - 4.5: most numbers still stand on the sim's people (the crowd's evidence model, 1 v 1's cheat model, the bars past Maia's range, both
    releases), which the real-games report found more engine-like than any real player.
  - 4.6: untested scales: bullet 1+1 is offered and no real game that fast was read (read at scale since Dec 3: none of 600 clean 1+1
    players reviewed); Maia's levels are Lichess ratings, not our own.
- **Mixed speeds under one rating** (the #1157 review's S4): the real improvers were read in their main speed alone, and our 1 v 1
  rating is one across every clock (bullet 1+1 to rapid). A player who climbs by moving from bullet to rapid is read for a review at
  the top of a bullet-made rating; before Fable's point 5 the watch-only anchor was their cushion. Not measured: Lichess keeps a rating
  a speed, so there is no real player to read that way.
- **A falsely pooled steep climber** (the #1157 review's S4): a release puts the rating and rank back to the pooling (`closePool`), so
  they lose the pool games' climb (a median 30 games), are then read further below their strength, and a second pooling within 90
  days goes to a person. The pool sim's steep kind counts them (`reports/anticheat-pool.md`).

## Where the code is

| What | Where |
| --- | --- |
| HunChess AntiCheat (pure): the crowd's adapters, the pool's rules; and the scorers it holds: the crowd's signals and score, 1 v 1's level, the boss results guard | `packages/anticheat/src/` (`adapters.ts`, `decide.ts`, `fairplay.ts`, `room-record.ts`, `duel-fairplay.ts`, `boss-guard.ts`); thresholds `FAIRPLAY` in core settings.ts |
| The silent pool's rows, its lock and release, Rank Protection's events | `packages/server/src/fairplay-pool.ts` (tables `anticheat_pool`, `anticheat_events` in `fairplay-schema.ts`); the 1 v 1 read in `fairplay-duel.ts` (`poolAct`), the crowd's in `fairplay.ts` (`crowdPoolAct`); its matchmaking `queue.ts` (`poolMayMeet`) |
| Recording each human pick's signals | `packages/server/src/lobby.ts` (`noteFair`, the `fair` record only; premoves told ahead: `premoveAhead`, `sealPremoves`, `takePremoves`); Squads: `squads-fair.ts` (pure), `squads-lobby.ts` (`askFair`, `fairDue`, `noteFair`), `squads-do.ts` (`writeReward`) |
| Rank Protection's points back: the listing, paying, the notice, the case page's total, the download and deleting | `packages/server/src/rank-protection.ts` (table `rank_protection` in `fairplay-schema.ts`); `setCase` in `fairplay.ts`; the pay after a ban in `admin.ts`, the schedule in `index.ts`; app `components/ChatNotice.tsx` (`PointsBackNotice`), `account.ts` (`pointsBackLine`, `pointsBackSeen`) |
| Reports, cases, bans, appeals, device markers, `eligibleForRanked` | `packages/server/src/fairplay.ts`, tables `fairplay-schema.ts`, emails `fairplay-mail.ts` |
| The deep re-check | `packages/server/src/fairplay-deep.ts`, `fairplay-engine.ts`; the cron in `wrangler.jsonc`, `scheduled()` in `index.ts` |
| Opening theory (the set, where a game leaves it; its builder; real games' measurements for the sim) | chess `theory.ts`, `src/theory-data.ts`, `scripts/build-theory.ts`; sim `scripts/theory-real.ts` → `packages/sim/data/theory-real.json` |
| Ranked 1 v 1's checks: the level, the fast path and the server's order (pure); the jobs; the devices' posts, settling, the server, the flag, the digest line; the app's judge; the residents' judge | core `duel-fairplay.ts`; chess `duel/judge.ts`; server `fairplay-duel.ts` (`/api/1v1/judge` in `index.ts`, `/api/admin/residents/judge` in `residents.ts`, the outcome's `judge` in `duel-do.ts`, `pre` in `ranked.ts`); app `duel-judge.ts`; `scripts/residents/judge.ts` |
| Enforcing bans | the ban gate `ban-gate.ts` (its answers kept per instance: `ban-cache.ts`), run in `index.ts` before every route; `signInBan` in `fairplay.ts`, called by `api.ts`'s sign-ins and `test-accounts.ts`; `banCheck`'s evasion at PLAY (`index.ts`), the lobby's hello (`lobby-do.ts`) and the Hidden Boss's door |
| The review page and API | `packages/server/src/admin.ts` |
| The report sheet, the ban screen and the app's watch for the ban answer, look-away counter | `packages/app/src/screens/PlayerProfile.tsx`, `components/FairPlay.tsx`, `ban.ts`, `main.tsx`, `lookaway.ts`, `net.ts` |
| Simulations | `packages/sim/scripts/fairplay-bank.ts` (the position bank in `packages/sim/data/`), `fairplay-sim.ts` → `reports/fairplay.md` (`FAIRPLAY_RELEASE=1` → `reports/fairplay-release.md`, one kind a shard on GitHub's runners: batch.yml with the script's path, `4000 65`, 23 shards; the shards' rows in order under the header a one-box run writes), `boss-guard-sim.ts` → `reports/boss-guard.md`, `fairplay-duel-sim.ts` → `reports/fairplay-duel.md` (1 v 1; the deep check emulated on the bank by `fairplay-duel-deep.ts` → `packages/sim/data/fairplay-duel-deep.json.gz`; Maia's weight on unscored moves: `fairplay-duel-unscored.ts`) |
| The cheater demo on a real server (test accounts: Engine Eddie, Strong Sam, two judges; its result comes from the deep re-check later: `--report`) | `scripts/cheater-demo.ts`; accounts `test-accounts.ts` ([accounts.md](accounts.md)) |

## Settings

`FAIRPLAY` in settings.ts (HunChess AntiCheat's pool: `FAIRPLAY.anticheat`; Rank Protection's points back: `RANK_PROTECTION`, its kill
switch `PAUSE_POINTS_BACK`); Worker secrets/variables `ADMIN_EMAILS`, `FAIRPLAY_REVIEW_TOKEN`, `RESEND_API_KEY`,
`EMAIL_FROM`. The support address is core's `SUPPORT_EMAIL`, the one source for the ban line, the ban emails and the app's mailto link.

## Tests

- The judges' strikes from replays after a spent day: `packages/server/test/judge-replays.test.ts` (the queue, a replay that differs
  striking each account once, and only when our own run on the devices' build differs too, a lone answer's its own, a host that's behind striking no one, a deleted account never struck).
- Unit: HunChess AntiCheat's `packages/anticheat/test/` (`adapters.test.ts`: the crowd's and Squads' picks and their skips;
  `room-record.test.ts`: a person's and an engine's picks, an easy position, known openings, what's kept and for how long, a watch and nothing more, the full file's Reader;
  `decide.test.ts`: a second pooling, the lock's bars, the lock, the release on the sum and on
  the later moves alone, short games counting for what they have, however old, waiting for the deep check and prices, only 1 v 1's own
  pooling released, a locked player not read; and the moved `fairplay.test.ts`,
  `duel-fairplay.test.ts`, `boss-guard.test.ts`); the pool on the server in `fairplay-duel-detection.test.ts` ("the silent pool": entry,
  its mode and the level kept, the lock and a locked player's moves never scored (their device still asked, its answer dropped), the
  release with the 1 v 1 record put back and `undone` events, games nine days apart released (D1), the line after `release.personAfterGames` games, two locked players'
  devices never told "settled" early (D4), short games counted, a crowd's or a person's pooling not released by 1 v 1, a review
  staying a review, a second pooling, two releases at once, an adopted row), the crowd's release, its one look (D2), the look waiting for
  every one deep-checked and the lock over them before it (m1), "Pooled by" past the look or pooled again (n1) and its second pooling in
  `fairplay-bosses.test.ts` ("the way out of the engine pool"), the crowd's lock in `engine-pool.test.ts` ("the level path"), a case in
  review pooled with no mode by both the level path and the new-account rule (D5), every pool match queued for the deep re-check (P1)
  and the pool tab's "Pooled by" (D6), and its
  matchmaking in `duel-queue.test.ts` (a resident takes a person's game after a minute, pooled or not), `engine-pool.test.ts`; `packages/server/test/fairplay.test.ts`, `fairplay-review.test.ts` (the crowd's review at its bar, old cases let go), `fairplay-reports.test.ts` (a report's place and its limits), `fairplay-lobby.test.ts`,
  `fairplay-deep.test.ts`, `fairplay-admin.test.ts`, `engine-pool.test.ts`, `fairplay-bosses.test.ts`,
  `squads-fairplay.test.ts` (Squads: a pick recorded, a pick outside the top scored after it or bounded by the top's lowest, idle
  devices only, each skip, a test lobby, guests, never the pickers' own parties' devices, whose word a job rests on read as it settled,
  a twin's work, fair strikes and the bots' order, written once with the result and then trimmed, a result waiting for its person's
  open picks, the score and the review page),
  `fairplay-duel.test.ts` and `fairplay-duel-detection.test.ts` (1 v 1: theory plies never asked for nor read back,
  both devices on one build, two builds never a dispute, our
  program scoring what they didn't agree on and naming the device that lied, lies and their watch, a device that never answers, our
  program's wait and its late numbers, a shared device, residents' games, the flag, the deep check's list, read, failures, press and
  tier 1 ask past Maia's range, the read twice, pricing and its holds, the digest line, the note when a level falls back; the deep
  check's group and read and the judge's build; with core `duel-fairplay.test.ts`: signals, the evidence alone deciding, the fast path,
  the anchor and its floor, anchored games, past Maia's range (a bar for every run, the start and step, a strong person's surplus
  under every bar), the deep read beside the devices', the plies whose top moves are all sound, mistakes and page switches as facts,
  lies, the order; `residents-human.test.ts`: Maia's unscored moves scored by the judge first, and the pricing loop's pass reading a deep side whenever it
  priced nothing and posting a refused read as failed; the #1127 review's fixes in `fairplay-duel-detection.test.ts`: differences never
  a watch with each device's app version kept, the deep read replacing the devices' in range, stale tier 2 and 3 waits ended, the press
  without the engine server; chess `theory.test.ts`: the set, a game scored from the move that leaves theory, no way back in, the book
  still never counted, the cap counted from the book, the review's colliding line leaving theory; the #1131 review's old side whose
  missing count held theory plies, cleared by late numbers, in `fairplay-duel-detection.test.ts`; the checks set on real games in anticheat
  `duel-fairplay.test.ts` (the 2nd/3rd model, a review at `second.review` and a watch under it, none under `minGames`, anchored games toward
  its watch only, the deep check's read lowering it, timing's parts and its null bar, mixed speeds, clocks and speeds, hard finds) and
  `decide.test.ts` (the lock doubling the 2nd/3rd review), and on the server the 1 v 1 tab's order by the strongest reason and each move's
  clock and the game's speed (the #1155 review's fixes); an anchored game's review at the top of their rating (Fable's point 5): anticheat
  `duel-fairplay.test.ts` (Fable's probe, a climb of 200 then the judge's best every move, a watch before and a review now; the deep
  check's read; past Maia's range at the top; the 2nd/3rd review; an honest improver unchanged), server `fairplay-duel-detection.test.ts`
  (the side priced twice, kept apart, the deep check's `top`) and `fairplay-duel.test.ts` (the deep check's second pricing); the
  #1157 review's fixes: anticheat `duel-fairplay.test.ts` (the review level on a settled deviation, two anchored games in a row over
  the two-game bar at the top, a pool game anchored against the pooled record, games from before the second pricing not counted as
  waiting), server `fairplay-duel-detection.test.ts` (a deep read without the top's prices refused, the list still asking for the top
  once every side has its level's prices, the level held while the top waits and prices at another level not read, a pooled player
  whose rating rose locked, pooled while anchored, pooled before any ranked 1 v 1 game and never anchored by the live rating) and
  `residents-human.test.ts` (the loop posting `topPrices`); the slow total:
  anticheat `duel-fairplay.test.ts` (the total and its allowance, engine help every other game a review only past the window, a
  person's games and results never, a small surplus not adding up, the games and days read), `decide.test.ts` (the lock reads the
  newest ten pool games only) and server `fairplay-duel-detection.test.ts` (never pooled over ten games alone,
  pooled once the older games add up, the case page's level the same)),
  `ban-sign-in.test.ts` (sign-ins refused, evasion and
  its clearable account, the gate on a signed-in session and a marked browser, the whole device (the sister's tablet), the stale token, lifting, the pool
  and guests passing, test accounts); app `ban.test.ts` (the ban screen's asks); `rank-protection.test.ts` (points back: exactly each lost
  game's points, once; a won game nothing; a second ban decision or a retry nothing more; lifted keeps them; never a flag, the pool or
  evasion; the kill switch; banned opponents and 1 v 1 pool games; any age; the Wood floor; placements and their `placementLoss` cap; the
  re-listing; two runs at once; the batches; a release meanwhile; 50 v 50's pair share, party, two banned players and a pool match's
  victim released later; the notice once; the case page; the download and deleting), core `ranked.test.ts` (`placementBack`'s cap) and app
  `points-back.test.ts` (the notice's line).
- Fable 1.4 and 2 (Dec 2): `engine-pool.test.ts` ("a pooled player's new account": a device-linked new account at watch, every match
  queued, pooled by one review-level match with no email; a +tag email on another device linked, the identity kept only while pooled; an
  honest new account on a new device and an older account on the shared device left alone; a person's Watch ends the link, no line after;
  the review's fixes: a linked case off the reviewer's list and refused it; the link ends with the pooling, even pooled again; the crowd's
  release holds, a closed watch is linked again; a device used long ago or shared by more than 3 accounts links nobody; an older +tag
  account isn't linked; a pooled guest signing up keeps its identity; a deleted pooled owner counts first; "nobody sits pooled forever":
  the block, its order, 20 shown and a link, the open list and the reviewer's list unchanged, the days from the pool row, deleted
  accounts left out, the digest; the delta review's fixes: a link to a deleted pooled account ends after 14 days, a deleted pooled or
  in-review account's identities and markers go after 90 days or a person's decision, a ban's stay; an older account of a deleted pooled
  one goes to review; a Google sign-in's email kept for a pooled account; 500 watches, a ban's appeal and a review; #1177's review:
  that older account's review a person's until a person decides it or the 90 days pass, a Watch holding at the next PLAYs, a live
  account's device markers kept at a decision), `fairplay-deep.test.ts` (a linked account's match read at peak hours, in full),
  `fairplay-duel-detection.test.ts` (a linked account's games at tier 0), core `duel-fairplay.test.ts`.
- The full file: anticheat `full-file.test.ts` (each check, the sum, what's missing), server `fairplay-file.test.ts` (who gets one; building one changes no other table).
- e2e: `e2e/fairplay.spec.ts` (HunChess AntiCheat's silent pool in ranked 1 v 1: pooled accounts meet each other, never an honest
  one, and a pooled one alone meets a resident after a minute; a ban means you can't sign in: a tab open drops to the ban line, every URL and API route answers
  only it (sign-in's included), signing in again is refused, a lifted ban signs in, phone and
  computer; reporting; the engine pool; the boss results guard; 1 v 1: two real browsers score a finished game alike, and a cheating
  account's games, posted through `/api/1v1/judge` by both devices, put it in the silent pool on their own, on the `1v1` tab; the review token
  is set in `playwright.config.ts`); Squads: `e2e/squads.spec.ts`, "fair play (Dec 2)" (a real lobby's picks judged on another
  player's device and written as the player resigns the moment a half with a pick the game counts is played (the bots' Start vote can
  put her first picks in the book), its pick waited for when still with the judge; on the case page as squads); Rank Protection
  (`fairplay.spec.ts`, phone and computer: a ban on the case page gives the opponent their lost points and the page says how many; the
  opponent's notice once, with OK; a second ban decision pays nothing more).

## Rules for this area

- **A route a program calls is tested through the real router, from the program's own paths** (Dec 4, the deep check's route was 404
  for weeks: [2026-12-04-audit-residents-deep.md](../decisions/2026-12-04-audit-residents-deep.md)). Calling the handler's functions
  directly, or faking the server's answers in the program's tests, never shows a path the router doesn't serve.

- A test's "fresh browser" after a ban is a new context, not the banned tab's data cleared: that tab's late ban answers mark
  it again (Nov 15, [2026-11-15-fairplay-fresh-browser.md](../decisions/2026-11-15-fairplay-fresh-browser.md)).

- Measure false bans before switching anything on: simulate every threshold change (catch rates per cheater type
  within 1, 2 and 5 matches; false flags and bans per 1,000 honest players at every strength).
- Borderline cases go to review (a person), not a ban. A false ban of an honest player is the worst outcome.
- Only a person changes a banned case, and a ban stands whatever arrives at the same moment: change a case through `setCase` or `raiseCase`
  only. A row that goes with a case is written in `setCase`'s batch, and a decision made from an earlier read passes that case (Dec 24, `ban-stands.test.ts`, [2026-12-24-a-ban-stands.md](../decisions/2026-12-24-a-ban-stands.md)).
- No invasive fingerprinting; admin emails live in a Worker variable or secret, never in the repo.
- A ban means you can't sign in (Eric's rule: `docs/rules/eric.md`): a new way to sign in, or a new route outside the Worker's
  `route()`, goes through `signInBan` or the ban gate in the same PR.

- **The ladder and a left-out player (Nov 25, the ladder's delta review D2):** a pooled or reviewed player's ladder is built "as ever" (as an
  honest player's in their spot), so near the Transcendent or Pearlescent line a row's tier there can differ from that player's own profile
  (counted without them). Accepted: the alternative is viewer-relative places on every screen with a tier. A third party can also notice a
  pooled friend missing from the ladder, and a pooled player can notice that some of their own opponents (the pooled ones) are missing
  from it while their profiles show placed ranks (Dec 3, #1195's second delta review, S1). Accepted: listing pooled players gives a
  suspected cheater a place until the lock or release, and Rank Protection counts on pooled players staying off the leaderboards.
  `docs/decisions/2026-11-25-ladder.md`.

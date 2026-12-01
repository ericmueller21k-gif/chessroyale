# The fair-play reviewer

A scheduled, Claude-run reviewer works HunChess's fair-play queue so Eric doesn't have to. This page is its brief: the
API it uses and the rules it decides by. The rules are the same ones detection uses on its own (`FAIRPLAY` in
`packages/core/src/settings.ts`; every API answer carries them as `policy`), so a person, the reviewer and the code
agree. Background: DECISIONS.md, "Fair play"; the numbers behind the thresholds: `reports/fairplay.md`.

## Access

- Base URL: `https://hunchess.com`.
- Every request: `Authorization: Bearer <FAIRPLAY_REVIEW_TOKEN>` (a Worker secret; never write it down anywhere). If the
  site sits behind Cloudflare Access, add the service token's `CF-Access-Client-Id` and `CF-Access-Client-Secret`.
- A wrong or missing token gets `404 Not found` (the API doesn't admit it exists).

## The API

`GET /api/admin/fairplay/cases?status=open|review|watch|pool|banned|all`

- `open` (the default): players in review or on watch, and bans with an appeal waiting. Highest priority first.
- Each case: `userId`, `name`, `status`, `reason` (why it's open), `cheatingReports` (different accounts, last 7 days),
  `reports` (all), `maxScore` and `matches` (last 30 days), `latestPerf`, `openAppeal`, `priority`.
- Also `policy`: the thresholds in force.

`GET /api/admin/fairplay/cases/<userId>`

- `player`: name, joined, signed in or not, online matches. No email anywhere in what the reviewer reads: an admin is named
  "admin" in the log and decisions, and an address typed in a reason, an appeal or a reply reads "[email]".
- `case`: status, reason, when it opened, who decided last.
- `reports`: when, why (Cheating, Offensive name or icon, Something else, Offensive chat), which match, who (and whether
  they were signed in). A report of a town square chat line ("Offensive chat") comes without the line's words: those are
  for a moderator, on the review page.
- `matches` (newest first, up to 30): `perf` (match strength on our engine-rating scale), `counted`, `score`, `level`,
  `summary` (every signal and the score's parts) and `moves`: each judged pick with
  - `moveNo`, `pick` and `best` (SAN), `loss` (points against the judges' best), `found` (within 1 point);
  - `counted` and `skip` (why not: book, forced, only, recapture, decided, powerUp);
  - `crowd`, `crowdFound`, `crowdRate` (the share of the other people in that position who found the best move;
    null with fewer than 8);
  - `near` (moves within 2 points of the best), `gap` (what the second-best loses);
  - `thinkS`, `away` (times the page was hidden or lost focus during the move's clock);
  - `deepBest`, `deepRank`, `deepLoss`, `deepNear`: the engine server's deep re-check (its best of every legal move, where
    the pick ranked: 1 = its best, the points it gives away by the search's numbers, and whether it counts as the engine's
    best: rank 1 or within `deep.nearBestLoss`, since two engines often prefer different, practically equal moves), when it has run.
  - `moves` is null once the evidence was deleted (30 days for flagged or reported players).
- `log`: every change to the case, who made it and why. `appeals`. `sameDevice`: other accounts that played online
  from the same device marker, with their case status.

`POST /api/admin/fairplay/cases/<userId>/decision` with JSON `{ "decision": "clear" | "watch" | "review",
"reason": "…", "notice": "…" }`

- `reason` is required (5 characters or more): it goes in the case's log, with `by: "reviewer"`.
- `notice` (optional) replaces the standard sentence in the player's email (a clearing after a review).
- `ban` is always refused (`409`, the case stays as it was): a ban is a person's (Nov 10). The ban bar's evidence still rests on the
  judges' numbers, which devices send, so a leaked token or a steered reviewer could ban an honest player. Detection never bans:
  at the ban bar on two matches it puts the player in the engine pool (`policy.enforcement` "pool"; status `pool`); on one match it
  opens a review ("level ban on one match"), yours to weigh like any other: one lobby's judges may have forged it.
- Answers `{ ok: true, status, by }`, or `400` (no reason, a bad decision), `404` (no such player), `409` (a banned
  case, a pooled one, one with an open appeal, or the case of a deleted account: those are for a person).

## How to decide

Work the `open` list from the top. For each case, read the summary of every recent match, then the moves of the ones
that stand out. Decide only on what the games and reports show; when unsure, choose **watch** and look again after more
matches.

**Never decide** (leave it for Eric, and move on):
- a banned case, a pooled one (status `pool`: only a person releases it), or one with an appeal waiting (the API refuses anyway);
- a "Deleted player" (an account deleted while banned or in review): its case is kept so deleting can't get around
  fair play, with no evidence left to weigh; the API refuses it too;
- a case open only because of "Offensive name or icon", "Offensive chat" or "Something else" reports: names, chat and
  behavior are for a person (never Clear one: a moderator reads the reported line first; the API refuses to clear a case
  with an "Offensive chat" report since its last decision);
- anything where the evidence was deleted (`moves: null` for every match) and the summaries alone don't settle it.

**Review, for a person to ban** (you never ban): keep the case in review, the numbers in the reason, on overwhelming evidence,
the same bar as automatic bans (`policy.levels`), from matches the deep re-check has gone through:
- at least `banMatches` deep-checked matches whose `summary.evidence` adds up to `banEvidence` or more, with
  `banDeepChecked` or more moves checked among them, at or near the engine's best (`deepNear`) on `banDeep` or more of them, and
  a best match strength of `banPerf` or more; or one match past every `banOne*` bar; or the newest `poolStrengthMatches`
  matches of `poolStrengthCounted`+ counted moves averaging a strength of `poolStrength` or more (detection pools these);
- and nothing in the moves that a strong honest player would explain better (for example: the "hard" finds are all
  recaptures or obvious threats the crowd simply missed in a time scramble).
- Supporting signs (never enough alone): think times that don't follow difficulty (`summary.timeCorr` near 0 or below,
  hard finds in under 5 s), look-aways on the moves that matched the engine, a strength far above the player's own
  history (`summary.parts.jump`), several independent cheating reports.
- Check the "hard" finds yourself: a forced reply, an only move or a recapture the judges' `gap` and `crowdFound` call hard may be
  obvious (those numbers come from players' devices).
- Reason: the numbers, in one or two sentences, e.g. "2 deep-checked matches: evidence 11.4, 84% of 19 counted moves
  near the engine's best, hard finds 4/5 in 3-5 s each."

**Clear** when the review has no case to answer:
- cheating reports alone (never a case with an "Offensive chat" report: a moderator reads that line first), and the
  reported matches look like the player's level: strength within a few hundred points of their
  history, evidence below 0 or near it, misses outside the engine's top three, think time rising with difficulty;
- a strong player whose history is consistently strong (their own median strength close to these matches) and whose
  deep matches stay well below `banDeep`.
- Clearing someone in review releases their held results and emails them; say why in the reason.

**Ranked 1 v 1** (a reason starting "1 v 1:"; Dec 1): read `duel` (the level now, its `signals` and `parts`; `policy.duel` has the
bars) and `duels` (each game's check: `check.src` "devices", both players' devices, "resident", our residents' program (a game
against a resident: ours, as good as agreed), or "server", the engine server; `check.n` how many of the player's moves the two
devices agreed on, came from the other's device alone (`moves[].alone`: they count toward a watch only), were disputed, or are
missing; `check.sameDevice`: the two accounts share a device). A review rests only on agreed, residents' or server-checked moves:
`signals.verified` is that evidence, `signals.evidence` everything. **The human-move check** (v2): every move is priced by Maia, a model
of how people play at each level, at the level the player was going in (`signals.level`: the lower of their rating now and 50 games ago
plus a margin for real improvement; after a decision on their case, at least the top of their rating then, unless they've dropped
below it since). The evidence is how much likelier their moves are from someone using an engine on a share of them
(`signals.p`; at critical moments, where a person at that level usually goes wrong, `signals.pCrit`) than from that person;
`signals.finds` counts moves near the engine's best that a person at that level almost never finds. Each game's `human` and each move's
`person` (the chance a person at that level plays it), `crit` and `find` show where it comes from. Weigh the moves a person almost never
finds: a strong player has some, an engine user has many, and in the critical moments. Clock use isn't scored: `human.critMs` against
`restMs` (median think time at critical moments and at the rest) is for you; a person usually thinks longer where it's hard. **The
look-back** (`signals.back`): at watch, their earlier games are priced again against who they were before them; `back.climb` is what that
adds over the same games at their own levels (a climb built on the engine; a steady player's is 0). It keeps a player at watch and
never makes a review on its own, because honest players who improve quickly cross it too: weigh it beside the games themselves. A
player who improved for real plays more like a stronger person in their recent games as well; a climb built on the engine shows the
moves a person almost never finds. **Past Maia's range** (`signals.above`): a player rated about 2380 or more (their rating
plus two settled deviations past 2500; a new account seeded high from other modes is read the same way, not by its wide new-account
deviation) is measured against a weaker person than they are, so those games count only toward their own bars: the newest of them in a
row, their moves together, with a bar for each number of games (`signals.aboveRun`: its evidence, bar and games, and whether the engine
server checked every one of them, `server`). At watch there, the newest two of those games go to the engine server first: its full-depth
check tells an engine's moves from a strong player's far better than the devices' numbers, so a run it checked has lower bars. A strong
honest player's server-checked games read lower than their devices' games did; an engine user's read higher. Look at the moves
themselves; a report still opens a review.
`signals.anchoredGames`: games whose level was held below their rating by where they were 50 games before. They count toward a watch
only, because an honest improver's or returning player's rating trails them and the anchor reads them lower still; when the newest is
one (`signals.anchored`), the climb and their results add no points either. Accuracy and results never make a review on their own: a
review rests on the moves' evidence alone, so weigh them beside the moves. **One game can be enough** (`signals.fast`: one game's evidence
over `fast.one`, or two in a row over `fast.two`, against an honest player at the top of their rating going in): read that game's
moves. **Disputes** (`signals.disputes`): in a game of theirs the two devices sent different numbers for the same moves (theirs or
their opponent's); two honest devices match exactly, so one of the two devices lied, but a dispute alone doesn't say which. It's
charged to both players until the engine server checks that side (`check.disputeSide`: "own", the mover's device was right, so the
other device lied; "theirs", the other device was right; "both", the server can't tell), then only to the player whose device lied.
Disputes against two or more opponents are a watch on their own. A player whose disputes all went away when the server sided with
their device was the target of someone else's forged numbers, not a forger. Never clear one while its games wait for the engine server (`check.want`) and the devices' numbers are all there is: keep it in
review for a person. Clear when the server-checked games read as a person's (misses outside the engine's top three, mistakes of 5+
points) or the evidence rests on a handful of games the server disagrees with. While a game's moves wait to be priced (after the
engine server checks a game its moves are priced again), the level stays where it was. A note "1 v 1: their level is back to none"
means the priced games no longer read as an engine's: release them unless something else holds them.

**Watch** when it's neither: some evidence (one match above `reviewOne`, deep matches high but on too few moves), or a
pattern worth another look (look-aways on every hard move). Watch records their next matches in full and keeps the
evidence while the case is open.

**Review** keeps a player in review (results held) when a person should look: strong but not overwhelming evidence,
or a new account on a banned account's device.

## Cadence

Run every few hours. The engine server's deep re-check runs on its own schedule (cases in review within 15 minutes,
watch cases off-peak), so a case decided too early may lack it: if `deepRank` is missing for the counted moves of a
match that matters, choose watch and come back after the next off-peak run.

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

- `open` (the default): players in review or on watch, and bans with an appeal waiting. Highest priority first. Your `open` list leaves
  out an account linked to a pooled one ("linked to pooled account …" in its reason or log) while that account is pooled (one deleted
  while pooled: for 14 days after), whatever the linked account's status: a person decides those. It also leaves out an account made
  before an account deleted while pooled went in, in review because it has that account's email ("made before the pooling of deleted
  account …" in its reason): the email is the only evidence, so a person decides it. Once a person has decided either, it's yours like
  any other. Pooled players are never on it (they're the `pool` list).
- Each case: `userId`, `name`, `status`, `reason` (why it's open), `cheatingReports` (different accounts, last 7 days),
  `reports` (all), `maxScore` and `matches` (last 30 days), `latestPerf`, `openAppeal`, `priority`.
- Also `policy`: the thresholds in force.

`GET /api/admin/fairplay/cases/<userId>`

- `player`: name, joined, signed in or not, online matches. No email anywhere in what the reviewer reads: an admin is named
  "admin" in the log and decisions, and an address typed in a reason, an appeal or a reply reads "[email]".
- `case`: status, reason, when it opened, who decided last.
- `reports`: when, why (Cheating, Offensive name or icon, Something they typed in chat, Something else, Offensive chat), which
  match, who (and whether they were signed in). A chat report ("Something they typed in chat", or a town square line's
  "Offensive chat") comes without the words: those are for a moderator, on the review page.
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
  case, a pooled one, one linked to a pooled account, an older account of a deleted pooled one in review for its email, one with an open
  appeal, or the case of a deleted account: those are for a person).
- A Watch holds: a review evasion opened (a deleted or banned account's email, or a banned account's device) doesn't come back at the
  player's next game for the same account once you or a person have decided it. Another account with that email or device opens a new one.

## How to decide

Work the `open` list from the top. For each case, read the summary of every recent match, then the moves of the ones
that stand out. Decide only on what the games and reports show; when unsure, choose **watch** and look again after more
matches.

**Never decide** (leave it for Eric, and move on):
- a banned case, a pooled one (status `pool`: only a person releases it), or one with an appeal waiting (the API refuses anyway);
- an account linked to a pooled one (its reason or log says "linked to pooled account …"), while that account is pooled: it may be the
  pooled player's new account, and a person decides it once its games show something (the API leaves it out of `open` and refuses it);
- a "Deleted player" (an account deleted while banned or in review): its case is kept so deleting can't get around
  fair play, with no evidence left to weigh; the API refuses it too;
- a case open only because of "Offensive name or icon", "Something they typed in chat", "Offensive chat" or "Something else"
  reports: names, chat and behavior are for a person (never Clear one: a moderator reads the reported lines first; the API
  refuses to clear a case with a chat report since its last decision);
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
  history (`summary.parts.jump`).
- Check the "hard" finds yourself: a forced reply, an only move or a recapture the judges' `gap` and `crowdFound` call hard may be
  obvious (those numbers come from players' devices).
- Reason: the numbers, in one or two sentences, e.g. "2 deep-checked matches: evidence 11.4, 84% of 19 counted moves
  near the engine's best, hard finds 4/5 in 3-5 s each."

**Clear** when the review has no case to answer:
- cheating reports alone (never a case with a chat report: a moderator reads those lines first), and the
  reported matches look like the player's level: strength within a few hundred points of their
  history, evidence below 0 or near it, misses outside the engine's top three, think time rising with difficulty;
- a strong player whose history is consistently strong (their own median strength close to these matches) and whose
  deep matches stay well below `banDeep`.
- Clearing someone in review releases their held results and emails them; say why in the reason.

**Ranked 1 v 1** (a reason starting "1 v 1:"; Dec 1, simplified the same day): read `duel` (the level now and its `signals`;
`policy.duel` has the bars) and `duels` (each game's checks). Every move read is agreed: both players' devices on the same build, or our
residents' program, which scores every move the two devices didn't agree on and every move in a game against a resident (`check.n`:
`agreed` by both devices, `ours`, `missing` when our program didn't come in time; `builds` where the devices ran different builds;
`check.sameDevice`: the two accounts share a device, so our program scored every move). **A device whose numbers differed
from ours** (`check.lies`: `own` the player's own device, `theirs` the other player's, with each one's app version in `check.apps`) sent
numbers unlike our program's on the same build. Ours stand, so it changed nothing, and it's never scored: an honest phone can differ in
ways the build doesn't name (an ARM phone, a page whose engine was updated under it), so it isn't proof on its own. Weigh it with the
rest, and note the app version. **The
human-move check:** every move is priced by Maia, a model of how people play at each level, at the level the player was going in
(`signals.level`: the lower of their rating now and 50 games ago plus a margin for real improvement; after a decision on their case, at
least the top of their rating then, unless they've dropped below it since). The evidence is how much likelier their moves are from someone
using an engine on a share of them (`signals.p`; at critical moments, where a person at that level usually goes wrong, `signals.pCrit`)
than from that person; `signals.finds` counts moves near the engine's best that a person at that level almost never finds. Each read's
`human` and each move's `person` (the chance a person at that level plays it), `crit` and `find` show where it comes from. Weigh the moves
a person almost never finds: a strong player has some, an engine user has many, and in the critical moments.
When a reason names the slow total, `signals.slow` says how many older games it read and how many of those were already cleared and read
from the small summary kept of each (`summaries`), which `duels` doesn't list.
**The evidence alone decides** the level: over their newest games a watch from `levels.watch` and a review from `levels.review`; one
game (or two in a row) through the fast path (`signals.fast`: read that game's moves); and past Maia's range their own bars (below).
`signals.anchoredGames`: games whose level was held below their rating by where they were 50 games before; they count toward a watch
only, because an honest improver's or returning player's rating trails them. **Facts for you, never scored:** strength against what their
rating shows (`perf`, `expected`), results against Elo's expectation (`z`), the climb (`from`, `to`, `unexplained`), mistakes against
those a person at their level makes (`signals.mistakes`: a strongly negative `z` means far fewer mistakes than a person makes, as an
engine's second or third choice gives; a real player having a clean week can show it too), think time at critical moments against the
rest (`human.critMs`, `restMs`: a person usually thinks longer where it's hard), and page switches (`away`, by move: times the player's
page was switched away from while it was their move; only their browser can see it, and people check messages too).
**Three readings set on real games** (Dec 2, `reports/anticheat-real.md`), each over their window of games: `signals.second` is how much
likelier their moves are from someone who plays the engine's second or third choice than from the person, and it can make a watch or a
review (someone on that trick has few moves near the engine's best and almost no mistakes). Its `evidence` reads every game and makes the
watch; its `reviewEvidence` leaves out games read below their rating (anchored, as an honest improver's often are) and makes the review.
`signals.strongest` names the reason that put them at their level, with its evidence and bar. `signals.rareFinds` counts, past move 15, the
moves near the engine's best in positions where a person at their level rarely finds one, against how many such a person would find
(`z`); it never flags anyone (the evidence already weighs those moves), but a high `z` over many hard positions is worth a look. `signals.timing` reads how their think time relates to their moves (a person's long thinks end worse, their
recaptures come quickly and some moves come at once, while a relay spends about the same time on everything). It never flags anyone:
over ten games it told marked players from clean ones too weakly, so it's a fact for you, and a bad connection or a slow phone changes
timing too, so weigh it last.
**The deep check** (`duels[].deep`, `signals.deep`): the full network on our residents' host reads the new games of a
player at watch or review, a player's games past Maia's range after a cheating report, and some others, over the move played, the judge's best and the moves Maia gives a person a real chance.
Within Maia's range its numbers replace the devices' for the games it read; past the range a game it read is read both ways and the
higher level stands (`signals.read` says "deep" when its read made the level). A strong honest
player's games read lower there than on the devices' numbers; an engine user's read higher. **Past Maia's range** (`signals.above`): a
player rated about 2380 or more is measured against a weaker person than they are, so those games count only toward their own bars,
every run of them in a row, their moves together, against a bar that grows with each game (`signals.aboveRun`: its evidence, bar and
games, and whether the deep check read every one, `deep`, which has lower bars; the bars rise with their rating, since a stronger honest
player plays more like an engine). At watch there, the newest of those games goes to the deep check. Calibration stops at about 2900. Moves in
known opening theory (masters' lines and named openings) are never scored. Past it, memorized preparation still reads as engine moves at
any rating: a prepared player's evidence piles up in the first moves after the game leaves theory, while an engine user's runs through
the whole game, so look at where in the game their best moves come. A cheating report opens nothing by itself:
it asks for the deep check, and the games decide.
Never clear one while its games wait for the deep check (`check.want`) and only the devices' read is there: keep it in review for a
person. Clear when the deep-checked games read as a person's (misses outside the engine's top three, mistakes of 5+ points) or the
evidence rests on a handful of games. While a game's moves wait to be priced, the level stays where it was. A note "1 v 1: their level
is back to none" means the priced games no longer read as an engine's: release them unless something else holds them.

A reason that adds "would be held back (only logged)" means the scores reached the review bar in Squads, and their picks read one by one don't lean to an engine. It's on trial: decide as you would without it. ("review held back" in a log is the same, with the setting on.)

**Watch** when it's neither: some evidence (one match above `watch`, deep matches high but on too few moves), or a
pattern worth another look (look-aways on every hard move). Watch records their next matches in full and keeps the
evidence while the case is open.

**Review** keeps a player in review (results held) when a person should look: strong but not overwhelming evidence,
or a new account on a banned account's device.

## Cadence

Run every few hours. The engine server's deep re-check runs on its own schedule (cases in review within 15 minutes,
watch cases off-peak), so a case decided too early may lack it: if `deepRank` is missing for the counted moves of a
match that matters, choose watch and come back after the next off-peak run.

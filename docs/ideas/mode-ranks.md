# A rank of its own for 50 v 50 and for Squads (design, Nov 27, 2026)

`ranked` lane. Builds on the Nov 16 design (branch `design/mode-ranks`, `notes/designs/mode-ranks.md`) and the 50 v 50 rework's
places (`design/crowd-rework`, C5), updated to today's main. PR 1 (the pure math) is on this branch; the rest is the plan below.

**Eric's words.** Nov 9: "one rank per mode is perfect"; a ranked leaver's seat is taken by a bot at that player's strength.
Nov 16: "When you play a 50v50 or squads it also counts toward your rank for that mode"; "Squads do yes cause each has their own
rank in profile"; the RP from your placement and your engine score, judged against the lobby's average ("100 super strong
players... you should not lose a lot"); Squads' RP "entirely on your placement". Nov 25: "a ladder board for all rank modes".

## 1. What is reused as is

| From 1 v 1 | Where |
| --- | --- |
| Glicko-1 (`expectedScore`, `ratingNow`: start RD 350, floor 60, idle growth 18 a day) | core `ranked.ts`, `RANKED_1V1.rating` |
| The ladder integer, tiers and divisions (80 RP), the top two tiers (top 500 / top 100 from 2800), `rankView`, emblems, pills | core `ranked.ts`, `RankEmblem` |
| The RP rule `2 × perGame × (S − E)` + catch-up `0.05 × (hidden − ladder's rating)` within ±10, placements capped at Radiant 5 | `pointsFor`, `placeLadder` |
| The top tiers' place (one `COUNT(*)` on a ladder index, a minute's cache), the season ladder page and `LEFT_OUT` | `ranked-schema.ts` (`topPlace`), `ladder.ts` |
| Leave and dodge marks with a `mode` column, their fees and 90-day purge | `ranked_conduct`, `LEAVES` |
| One results row per real player per match, written from the lobby's keyed, retried queue | `results`, `lobby-do.ts`, `squads-do.ts` |
| The profile card's 1v1 / 50 v 50 / Squads menu (two of its entries empty today) | `app/src/public-profile.ts` (`RANKED_MODES`) |

Every mode's settings are `RANKED_1V1` with its own placements and points (core `modeRankSettings(mode)`), so `rankView`,
`placeLadder` and `pointsFor` take them unchanged, and every mode's hidden rating is on one scale: each mode's expected score reads a
rating gap `spread` times smaller (PR 1b; c), so its luckier results settle on 1 v 1's scale instead of bunching.

## 2. How a match becomes RP

### a. Who you're measured against

- **Real players only.** You're compared with each real player in the match **outside your party** (50 v 50), or each other squad
  with **at least one real player** in it (Squads). Bots never count as opponents and their ratings never move (the lane's rule); a
  party can't feed a friend, since friends aren't in each other's comparison.
- **Nobody to compare with** (alone with bots, or only your party): no rank change ("No rank change: no other players"), and it
  isn't a placement match. This replaces the 30% rule (`RANKING.rankedMinHumanShare`) for the mode ranks; the 30% rule stays only
  for the move-quality Rating.
- **Which matches:** every public 50 v 50 and Squads match. Private and test lobbies, solo, raids and Classic never count.

### b. Your result against each opponent (S)

**50 v 50: placement and engine score.** For each real opponent *j*:

`s = placeWeight × place part + (1 − placeWeight) × score part` (`placeWeight` 0.7, in `MODE_RANKS`)

- **Place part:** 1 if you finished ahead of *j*, ½ on an equal place, 0 behind. The places are the rework's (those still in at the
  end, the winning side's first, then each cut back by their score at it), so winning the game counts as it does today.
- **Score part:** your points a move (the judge's loss a move, the results' `perMove`; lower is better) against *j*'s **over the
  moves both played** (each one's as it stood at the earlier one's last cut, so someone cut at move 14 isn't set against the
  winner's 60 moves, harder ones included): 1 if lower by more than `scoreBand` (0.1), ½ within it, 0 if higher. If either of you
  played fewer than `scoreMinMoves` (6) counted moves, or either has no score, the score part is the place part.
- **Why the score part:** the rework's sim found the cuts mostly luck with today's players (rank correlation 0.1-0.32); a whole
  match's points a move is the steadier sign of skill, so a strong player cut on a near-tie isn't charged a full loss. It also
  stands in for the rework's "tie band" (a pair split by a cut within 1 point counting as a draw), which would need every survivor's
  score at every cut: the same effect, from numbers the results already carry.
- **A leaver** gets the place part only (no credit for a good score before leaving): the last place still open, as today.

**Squads: placement only** (Eric). Your squad's place of 8 (1, 2, 3 = 3rd-4th, 5 = 5th-8th) against each other counted squad's: 1
ahead, 0 behind, and an equal place your expected result against them (`squadPairScore`, PR 1b: four squads share 5th-8th without
meeting, so ½ gave a squad that loses every round a floor of 0.21; among equals it's still ½). Every member gets the same result;
their RP can differ a little, by their share (c).

### c. The expected result (E): "judged against the lobby's average"

`E` against each opponent is Glicko-1's expected score from the two hidden ratings (the opponent's uncertainty flattening it), with
the gap read `spread` times smaller (`modeExpected`; `MODE_RANKS`: 50 v 50 9, Squads 1.05; PR 1b), and your match's `E` is its
average over the field: your expected share of the lobby. A match carries more luck than a 1 v 1 game: read as 1 v 1 reads a gap, true
900-2100 settled within 1425-1563 in 50 v 50 and its tiers bunched (76% in Paragon). In a lobby of 100 super strong players a weaker
player's `E` is smaller (a 1200 among 1900s: 0.39, the share 50 v 50's luck gives it), so finishing low costs less than among equals
and finishing high pays more.

- **A squad's strength** is the mean hidden rating of its **people** (`squadStrength`). Bots never count: ranked Squads' fill bots
  play at that mean (`squadFillBotSkill`, through the bot curve as a leaver's bot), so the squad plays at the level its people's
  ratings say and no bot's number reaches anyone's rating. The opponent counted is the squad; your own squad's strength is yours for `E`.
- **Your share** (Squads): the match counts min(1, (your deviation² + k²) ÷ (your squad's mean deviation² + k²)) for you
  (`squadShare`, k = `shareSoften` 100), in the hidden rating's step and the RP. Teammates as sure as each other take all of it.
  With brand-new teammates the result says little about you and much about them, so a settled main with three new low-seeded
  accounts takes about 0.13 (+5 RP for the first win, about 31 over ten straight) while the accounts climb. k keeps ordinary
  gaps small (friends 9 days away: 0.87; one back after 30 days: 0.85), so the most active player isn't held back for good. So
  **teammates' RP can differ** (a 1st among equals with one returner: +18 for the regulars, +23 for the returner).
- **Read at join, your own row fresh:** the other players' mode rating, deviation and record are read into the lobby when they take
  their seat (as `joiningProfileOf` reads `users.rating`), never from an app. Your own row is read fresh when your results row is
  written (section 3), so a match that ends while another of yours is still on counts both, in either order.

### d. The hidden rating and the RP

- **Hidden rating:** Glicko-1 at the mode's spread with the match as one rating period against the field, each pair weighted `w = min(1, fullField / n)`
  (`n` opponents; `fullField` 2 in both (50 v 50's was 3 until PR 2's sim, Nov 30): a whole match is worth about that many 1 v 1 games,
  however many play).
- **RP:** `(2 × perMatch × (S − E) + the catch-up) × min(1, n / fullField) × your share`, `S` and `E` the field's averages. On a
  loss, a catch-up that would deepen it (the rank above the hidden rating) counts `min(1, lossCatchUp × (E − S))` of itself
  (`lossCatchUp` 2): a near-expected finish in a strong lobby costs little whatever the rank, a full loss among equals takes all of
  it. `perMatch` 20: about ±20 for a typical match with a full field, as a 1 v 1 game; one other real player, half of that.
  Finishing above `E` never takes RP, below never gives it; a 1st place never loses RP (the hidden rating can still drop), and
  **50 v 50's last place** (the worst place among the real players who didn't leave, `crowdLastPlace`: a bot cut below or a
  leaver below doesn't lift you off it; ties all count) **never gains RP** (Eric's rule; the hidden rating may still rise).

| A 50 v 50 of 100 real players, all settled (worked out by PR 1b's code, place alone) | E | Finish | RP | Hidden rating |
| --- | --- | --- | --- | --- |
| You 1500 among 1500s | 0.50 | 50th | 0 | 0 |
| You 1500 among 1500s | 0.50 | last | −20 | −2 |
| You 1500 among 1500s | 0.50 | 1st | +20 | +2 |
| You 1400 among 1700s (a strong lobby) | 0.45 | last | −18 | −2 |
| You 1400 among 1700s | 0.45 | 10th | +18 | +2 |
| You 1200 among 1900s (Eric's "super strong" lobby) | 0.39 | last | −16 | −2 |
| The same, your rank 400 above your hidden rating (worth 1600) | 0.39 | last | −23 | −2 |
| The same, an equal points a move (place and score) | 0.39 | last | −10 | −1 |
| You 1900 among 1200s | 0.61 | 10th | +12 | +1 |
| You 1900 among 1200s | 0.61 | 1st | +16 | +2 |
| You 1500 and one other real player (1500), you 2nd | 0.50 | last | −10 | −1 |

(The RP include the catch-up, which moves a rank toward its hidden rating by at most 10; the engine score adds to or takes from the
place part by up to 30% of each pair. A settled hidden rating moves about ±2 a match at 50 v 50's spread, since one match says
little; the rank moves by RP as before. Before PR 1b, read as 1 v 1 reads a gap, the strong-lobby rows' E were 0.15 and 0.02 and
last among 1900s cost −1; once ratings settled they sat close and cost about −16 anyway (reports/mode-ranks.md, section 3).)

### e. Placements, seeding, leavers, holds

- **Placements:** 3 counted matches per mode (each compares you with many players; 1 v 1 has 5), then placed from the hidden rating,
  at most Radiant 5 0. "Placement N/3" until then. Thin ones before launch: 3 wins against one settled 1500 place a player at 1613 in
  50 v 50 (RD 344: at its spread one match says little; 1784 before PR 1b) and 1789 in Squads (RD 196).
- **Seeding** (anti-smurf; on 1 v 1's scale, which is the mode's own since PR 1b, so a settled player starts near even): 50 v 50 from the account's move-quality Rating (`users.rating`, clamped 800-2400), else the 1 v 1
  rating, else 1500; Squads from the 50 v 50 rating, else the 1 v 1 rating, else the Rating, else 1500. RD 350.
- **Leaving** (Nov 9's rules, as 1 v 1; **50 v 50 as built differs**, PR 3's decision 4: leaving before move 1 records nothing, a bot
  takes the seat; and its marks aren't read for lockouts yet): before move 1 a dodge (`dodgeRp`, a mark, no hidden-rating change); after it a leave (the
  last place still open as the result; in Squads, the worst place the squad could still finish, `worstPlacement`, while the
  teammates keep the squad's; then `leaveRp` and a mark); nothing once you're cut or your squad is out. 50 v 50's away
  removal is a leave. The marks go in `ranked_conduct` with mode `crowd` or `squads`.
- **A leaver's seat** (Nov 9): the bot that takes it plays at the leaver's own mode rating (`leaverBotSkill`: the temperature that
  plays like it, `botSkillForRating`), not today's fixed `botSkill` 4. In Squads the leaver stays among the squad's people, so its
  strength stays as it was read and the teammates' `E` stays right.
- **Fair play's hold:** a held player's rank doesn't move; everyone else's match counts as usual.

## 3. Stored data (full lane; the smallest that works)

- **`ranked_modes`** (new): `user_id, mode ('crowd' | 'squads'), rating, rd, games, wins, ladder (null until placed), peak, last_at`;
  PK `(user_id, mode)`; partial index `ranked_modes_board (mode, ladder DESC, user_id DESC) WHERE ladder IS NOT NULL` (the ladder
  page and the top tiers' `COUNT(*)`). `wins` = 1st places (the podium's winner; a squad's 1st). No season column: 1 v 1 has none
  either, and the season job (S1) adds one to every ranked table at once. 1 v 1 stays in `ranked_1v1`.
- **`results`** gains `rp INTEGER` (the points that match moved; null: none, in placements or held) for the profile's Recent rows.
- **One write:** the rank update rides in the results row's own keyed batch. It reads the player's own `ranked_modes` row fresh,
  works the update from it with `crowdRankOf` / `squadsRankOf` (that player only, their row swapped into the join snapshot; the
  opponents and teammates from the snapshot), and writes guarded on that `games` (as built, PR 3's decision 3: on `games`, `ladder`
  and `last_match`) (compare-and-set, as
  `recordDuel`); on a miss it re-reads and recomputes, a few tries. So a retry can't count a match twice, and two of a player's
  matches ending close together both count, in either order (a leave from match A, then match B ending first, no longer lets
  A's leave go uncharged). `now` is the match's end time (its results row's), never the retry's, and `lastAt` never moves back.
- **Accounts:** `ranked_modes` in `ACCOUNT_STORES` (download, delete), a guest's merge as `ranked_1v1`, `SCHEMA_COLUMNS` pinned, the
  privacy policy's ranked line. No backfill: everyone starts at "Placement 0/3" in both modes.

## 4. On screen (hub and the director)

- **The 50 v 50 podium:** "— RP · ranks soon" (`Podium.tsx`) becomes your rank and its change ("Gold II – 45 (+18)", "Placement
  2/3", "No rank change: no other players"), in the same fixed box. Squads' result card the same.
- **The profile card:** the menu's 50 v 50 and Squads entries show that mode's rank, games, 1st places and peak; Recent rows their RP.
- **Home:** the RANKED row's line reads the picked mode's rank.
- **The ladder:** `GET /api/ladder?mode=50v50|squads` from `ranked_modes_board`, the same page with the mode picked; the top tiers
  per mode (top 500 / top 100 of that mode).
- **The FAQ:** the ranks entry gains a line per mode (quoted from settings).

## 5. The PRs

| PR | What | Lane, effort |
| --- | --- | --- |
| 1 | **The math** (this branch): core `mode-ranks.ts` (pair results, the field's Glicko-1, RP, a squad's strength, placements, seeding, the leaver bot's skill), `MODE_RANKS` in settings.ts, unit tests. No stored data, no screens | ranked, targeted, xhigh |
| 2 | **Measure:** `packages/sim/scripts/mode-ranks-sim.ts` → `reports/mode-ranks.md`: convergence from 1500, the tier spread, Eric's three lobby cases, a party throwing for a friend, few real players, bot-heavy Squads; the weights tuned in settings | ranked, targeted, high |
| 1b | **Fix the math before it's stored** (PR 2's findings): each mode's `spread` in its expected score, Squads' equal places counted as expected, the sim's settled field and seed section | ranked, targeted, xhigh |
| 3 | **50 v 50 recorded:** the table and column, the join snapshot, the fresh-row write, leaves, the leaver bot at its level, each player's `perMove` kept at every cut (the runner), a `PAUSE_MODE_RANKS` kill switch, account data and privacy, the results message's optional `rank`, `/api/ladder?mode=50v50`, the profile API | ranked, **full lane**, xhigh |
| 4 | **Squads recorded** (built Nov 30: [the note](../decisions/2026-11-30-mode-ranks-pr4.md)): the same through `squads-do.ts` (its `ranked: false` goes), a squad's strength from the join snapshot, ranked fill bots at `squadFillBotSkill`, `?mode=squads`; a place written once it can be compared | ranked + director, **full lane**, xhigh |
| 5 | **Screens:** the podium's and Squads' rank line, the profile card's entries, home's line, the ladder's mode pick, the FAQ | hub + director, targeted, high |

**Notes for PR 2 and PR 3** (the delta review's nits). PR 2: rounding at small shares isn't symmetric (the review, at share 0.04:
a 1st or 2nd +1, a 5th-8th 0; the softened share's smallest is about 0.13), so check it at the shares the sim sees. PR 3:
`scoreMinMoves` is checked on the whole match's moves, so keep each player's counted moves per cut beside `perMoveAt` and check the
pair's window; key each `perMoveAt` entry by its cut's `after` (or test that a player cut at cut k has k + 1 entries), since one
stray entry shifts a window without a sign.

**Risks.** (1) 50 v 50's RP rests on the judge's scores from players' devices, and the score part raises their stakes: `engine` and
`fairplay` look before launch ("no ranked launch until scoring is trustworthy"). (2) Squads' fill bots play at their people's level
through the bot curve (`botSkillForRating`), so a party of one's three bots follow its own rating: whatever flattens results
(Squads' tied places: a squad 100 above seven equals scores about 0.62 against Glicko's 0.64) counts about 3× in where it settles,
and slowly (the review's model: a true 1800 settles near 1743 alone, 1766 as a duo, 1783 as a full squad; a curve 50 too strong
settles a true 1500 near 1600; a true 2600 alone near 2456, its bots capped at 2400). PR 2's sim measured 1626 / 1709 / 1746. PR 1b
found the cause: an equal place counted ½ gave a squad that loses every round a floor of 0.21. Counted as expected, with Squads'
spread 1.05, it measures 1780 / 1807 / 1796; a 2600 alone still settles near 2515, its bots capped at 2400. (3) Few real players
pre-launch: the weights keep moves small. If real players show more (or less) strength than today's bots, a mode's tiers spread too
wide (or bunch): one settings edit per mode, its `spread` (PR 1b). (4) About 100 more row updates a 50 v 50, inside writes already made.

## 6. Calls made (Eric can reverse any)

1. Real players only, outside your party; no other real player: no change (the Nov 16 default; the lane's rule).
2. 3 placement matches per mode.
3. 50 v 50: 70% placement, 30% engine score (Eric's "placement and engine score"); Squads 100% placement (Eric).
4. The score part replaces the rework's tie band (the same purpose from numbers already in the results).
5. No season column yet (none for 1 v 1 either).
6. The fix round (Nov 29; `docs/decisions/2026-11-29-mode-ranks-fixes.md`): a squad's strength from its people only, its fill bots
   at their mean, each member's share (softened by k = 100 in the delta round); the loss catch-up scaled; 50 v 50's last place
   (among the real players who stayed) never gains RP; points a move over the moves both played.
7. PR 1b (Nov 30; `docs/decisions/2026-11-30-mode-ranks-pr1b.md`): each mode's expected score reads a gap `spread` times smaller
   (50 v 50 9, Squads 1.05), not a ladder mapping, so the hidden rating settles on 1 v 1's scale; Squads' equal place counts as
   the expected result, not ½.

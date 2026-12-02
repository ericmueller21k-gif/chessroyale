# HunChess AntiCheat: the review's fixes (Dec 2, 2026)

The review of #1139 (`review.md` on `review/anticheat-unify`) and the director's calls (`notes/briefs/anticheat-unify-fixes.md`).

- **M1 and the design gap: the pool row keeps the mode that pooled them** (`anticheat_pool.mode`: "1v1", "crowd", or none). 1 v 1's pool
  games release only a "1v1" row. The crowd's own pooling (50 v 50, raids, Squads, the new-account rule) is released by the pool tab's
  "Looks human now" applied automatically on a first pooling, after each recorded match and deep re-check. Any mode's pooling can be
  locked, and a pool match at the crowd's ban level now locks (it was only a note). A row with no mode is a person's to release: a
  pooling by evasion, a row adopted from before Dec 2, and a crowd pooling of a case in review.
- **A case in review stays in review.** 1 v 1 pools only from none or watch. The crowd still pools a review case at its ban level (Nov
  10's protection: a ban-level player stops meeting honest people), with no mode, so the review is never closed with nobody looking.
  Squads and the crowd share one mode ("crowd"): one score and one table read them both, so a separate name would change nothing.
- **M2: the release reads the newest 10 solid games**, passing short ones over (and games the deep check gave up on); a game it still means
  to read holds the release. The newest 60 pool games are read for it (`release.read`; the sim keeps as many, where it kept 10). Real games' share of short sides was measured with the game's own
  judge on Lichess games (`reports/duel-short-games.md`: 68% of 1,120 sides are short), and the pool sim reran with each game's counted
  moves drawn from it (`reports/anticheat-pool.md`): honest players released after a median 30 pool games (6 days), 1.6 per 1,000 pooled,
  none locked. A solid game at 8 counted moves would make it 19 games (4 days) but free three times as many release gamers: 12 stays,
  and the director decides.
- **M3: a pooled ticket's wait for a resident is drawn per ticket from 2 to 8 s** (`residentAfterMs`), by the ticket's id: nothing stored,
  the same on every batch. A setting can't draw, so `queue.ts` gained the five-line `residentWaitMs`.
- **m1: `closePool` is one batch whose every write needs the row**, rather than the brief's `DELETE … RETURNING` first: the same effect,
  and a failure between the two can't lose the rating's restore.
- **m2: no `confirmed` events.** Rank Protection (#1143) lists a banned player's victims from the games themselves at the ban and reads
  only `undone`; a pooled cheater's pool games were against pooled players (made whole by their own release) or residents. The unread
  `confirmed` and `lifted` events are gone.
- **m3: documented, not doubled.** Past Maia's range only the lock's starting bars double; the pool sim measured exactly that (0 honest
  players locked, 48% of engine users past Maia's range locked).
- **m4:** a locked player's device is still asked to judge, and its answer dropped. **m5:** the standard record (`record.ts`), its 1 v 1 and
  crowd conversions, `modeOutcome` and `strongest` are deleted: only tests read them. **m6:** `anticheat_events` is indexed by player
  (the same index #1143 adds) and by opponent. **n1:** an adopted row records when its record was taken (`snap_at`); a release writes
  `undone` only for games after it. **n2:** a crowd board's legal moves are counted only where a person picked.

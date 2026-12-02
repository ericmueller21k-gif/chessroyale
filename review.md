# HunChess AntiCheat, read whole (main at 73cda60, Dec 2)

Read: `packages/anticheat/src`, its server feeds, `FAIRPLAY` (settings.ts:5455-5987), and the fairplay, anticheat and duel reports and sims. "(run)" marks the one claim run against the package's code; the rest is from reading. No code changed.

## 1. How I'd cheat it, worst first

1. **Use the engine on a third of my moves.** The pool sim pools 0% of engine users on 30% of moves and 4.8% on 40% (anticheat-pool.md:63-64). On real positions, 9% at 30% and 2% at 20% are reviewed within 10 games (anticheat-real.md:177-179). The level only ever adds up the newest 10 games (settings.ts:5910). To close: a second, slow total over every game since the last decision, with results as evidence (section 3).
2. **Climb 150 points, then turn the engine on fully.** A game "anchored" below the top of my rating counts toward a watch only (duel-fairplay.ts:410, :520, :867). (run) Ten games of nothing but the judge's best move, rated 1700 with 1500 fifty games before: evidence 95.6 against a review bar of 14, verdict watch, review evidence 0. The same games with no climb: review. The climb costs item 1's dose (the sim's slow climber gains 600 points with 4.5% reviewed, fairplay-duel.md:217) or 50 thrown games. To close: section 5.
3. **Get past 2380.** There the 2nd/3rd check doesn't read (duel-fairplay.ts:983), the bars start at 17 and grow 2.5 a game (settings.ts:5872), and the sim leaves 57% of every-move engine users free after 21 days (anticheat-pool.md:67). The 61 real players there never came within 8.7 of the bar (anticheat-real.md:135). To close: take the 4 points the report calls spare and deep-check every game there from the first.
4. **Make a new account when pooled.** The pool follows the account. The device cookie is checked only against banned accounts and only opens a review (server fairplay.ts:338-345); kept identities cover only banned or deleted accounts (:333). To close: a new account on a pooled account's cookie or network starts at watch with tier-0 deep checks, and ranked opens after some unranked games.
5. **In Squads, let my partner click first.** A pick a teammate made first is never counted (squads-fair.ts:69; anticheat fairplay.ts:113). An alt in my party runs the engine and clicks; my account is never scored. To close: score the move played for every member of the duty, at a lower weight.
6. **Two colluding devices write the evidence.** Numbers both devices post on one build stand unchecked (fairplay-duel.ts:298-307), and "same device" is a cookie (:314). It only helps boosting with my own alt. To close: our program re-scores a random share of agreed games.

## 2. How it hurts an honest player

- **Deep opening preparation.** Theory is 15,000 positions (chess theory.ts:19). Four engine-checked moves past it every game: 602 per 1,000 reviewed, so pooled, and they "stay pooled while they play it" (anticheat-real.md:281, :288-289). The pool sim without its theory skip: 745 per 1,000 pooled, 319 of 525 still in at day 21 (anticheat-pool.md:50).
- **The most active players.** The report's own tail: 4% a year of honest players at ten ranked games a day (anticheat-real.md:302-305).
- **What the pool does to them.** They aren't told, so they can't appeal. Their games are read at the level fixed when pooled (fairplay-duel.ts:718-719), the number most likely to have been wrong. A release takes a median 30 pool games, and half were still in at 21 days (anticheat-pool.md:16-17); at three games a week that's ten weeks. Nothing times out (decide.ts:90). They score 27% against the engine users there (anticheat-pool.md:34), and a release takes their pool results away (fairplay-pool.ts:145).
- **Strong crowd players.** The crowd's release looks once (server fairplay.ts:882-900). It frees 330 per 1,000 honest 2700s and 752 of honest 2400s (fairplay-release.md); the rest wait for a person.
- **A banned player's family.** Same cookie: review, results held (server fairplay.ts:345, :170).
- **How it would notice:** one person reading the digest and the pool tab. The only automatic hint is "getting crushed" (settings.ts:5488). Missing: pooled N days with no lock goes to a person, first in the list.

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **Timing, hard finds, disputes.** Timing is 140 lines and three per-speed tables (duel-fairplay.ts:537-678; settings.ts:5965-5985; bullet's is blitz's copied), AUC 0.58, bar null. Hard finds (:881-899) "caught no one the level didn't". `disputeWatch` is null. Three detectors computed on every relevel and switched off.
- **Device agreement in 1 v 1** (fairplay-duel.ts:284-357, :436-486, :661-700): builds, versions, lies, shared devices, late numbers, a 24-hour wait. Our program already re-scores what isn't agreed and prices every move, at 1,200 sides an hour on 4 cores (anticheat-real.md:335). Device-first is Eric's rule; here it costs more than it saves, and it's the only place a client's numbers become evidence.
- **About a dozen routes to a level** (duel-fairplay.ts:798-1009), most added by a review's finding. Item 1.2 is what that produces. v1's evidence (:172-180, :488-496) and pre-Dec 1 branches (fairplay-duel.ts:161, :674) still sit beside them.

Missing:
- **Results as evidence.** The marked players any check separates are those whose results stood out (AUC 0.78 to 0.84, against 0.54 to 0.73 for all: anticheat-real.md:195-196). Results are shown as "facts" (duel-fairplay.ts:1019-1023).
- **Known cheaters on production.** A few residents play ranked with the engine at 30% and 100%, and the digest prints the week's catch rate. The crowd already records what detection "would" do to a resident (server fairplay.ts:639); 1 v 1 returns null (fairplay-duel.ts:1097). Nothing else gives a live catch rate.

## 4. Numbers that don't hold up

- **The pool sim never ran at the shipped bars.** anticheat-pool.md was last generated at 8edb640 (Dec 2, 10:17) on bars 11/15/20. 73cda60 (10:35) lowered them to 8/11/14 and added the 2nd/3rd review. "0 of 18,000 honest players locked" (settings.ts:5540) is at 22/30/40. Today's 2 times is 16/22/28, the sim's 1.5-times row: 64 of 525 prepared players locked (anticheat-pool.md:86). On the same sim people the new bars take steady honest reviews from 6 to 67 per 1,000 (anticheat-real.md:238).
- **"Theory skipped" assumes what it should test.** The shipped row deletes prepared moves outright (fairplay-pool-sim.ts:316), as if theory.ts knew them. The real re-read put preparation past theory and got 602 per 1,000.
- **The catch rate is planted.** "87% within 5 games" swaps the engine's move into an honest player's counted positions (anticheat-real/analyze.ts:419-436). Real marked players give 7.7 counted moves a game against 11.5 (anticheat-real.md:113); the check reviewed 8% of them in 10 games, 21% of those with standout results (:160-161). The definition of done, written first, was 90% of marked players; after the numbers it "can't be read" (:22).
- **The bars are tested on the players that set them.** 8 and 14 come from 236 clean players' highest (5.8, 7.3) and a tail fitted past anything seen. The one fresh sample, 103 improvers, reached 9.0 against a watch of 10 (:269). The two-game bar (15 to 11) isn't in the fit (:297).
- **The rest still stands on the sim's people,** which the report calls more engine-like than any real player (:36-38): the crowd's evidence model (settings.ts:5690-5696), 1 v 1's cheat model (:5828), the bars past Maia's range (:5862), both releases.
- **Untested scales.** Bullet 1+1 is offered (settings.ts:3856) and no real game that fast was read (anticheat-real.md:44). Maia's levels are Lichess ratings; HunChess's rating is its own scale (:316-321).

## 5. The one change first

Read an anchored game for a review at the top of their rating now, as everyone else's games are read, instead of not at all; keep the anchored level for the watch. It costs a second Maia pricing for anchored games only, and an honest improver is then treated exactly as a settled player is. It gives back what the anchor was built for: Eric's "what if somebody slowly cheats up to 2,000?" (duel-fairplay.ts:189) is answered today with a watch. Next, rerun the pool sim at the shipped bars before trusting `lockTimes: 2`.

# Modes without a check of their own
Branch `claude/anticheat-modes`. Read from the code and area pages (main 9404c071, Dec 31); no live data looked at.

| Mode | What lasts if you win | What is read today, and by which rule | Data behind it | Does an engine user matter there? |
|---|---|---|---|---|
| Squads | its own rank and ladder; 40/25/15/5 bonus coins by place; crates | every account's own picks, by the crowd's score with no crowd rates; the crowd's review and pool; pooled players queue apart | none of its own: 50 v 50's bars on simulated people | **Yes**, it takes rank from people |
| Weekly Cup | 24,000 down to 1,000 coins; 1st also wins a chest | all games, by 1 v 1's rules; the deep check reads each prize winner's games before a person signs off | 1 v 1's, real people included | **Yes**, the biggest prize in the game |
| Raids (public queue) | coins, boss tokens; no rank | every pick, by the crowd's rules | 50 v 50's | Little: a shared win |
| Boss Battle party, Hidden Boss's room | at most 30 coins a day (shared by all such games), no tokens | moves not read, since teammates see each other's picks; the result is kept for a person to look at | none needed | No |
| Battle Tower | the same 30 coins; tickets; alone, one boss unlock; in a party, 4 crates once an account; no leaderboard yet | alone: results only, by the boss results guard. In a party: kept, not weighed | `reports/boss-guard.md` (simulated) | Not until it has a leaderboard |
| Dungeon | nothing for the run; Santa's crate and the Snowman's present, once an account | those two fights are run by the server, and the prize is held unless that match reads clean with 8+ counted moves | the crowd's | No: once ever, and already held on doubt |
| Auto chess, Colosseum | nothing (Auto chess is casual and for testers; the Colosseum is a preview with bots) | nothing | none | No |

**Squads: does it need its own numbers?** Not its own bars, if `claude/fair-reviews` merges.
- Squads writes one record a lobby, so by my estimate it holds about 23 picks for a squad out in round 1, 60 in round 2 and 90 for a finalist. The bars were set on about 6 to 14 counted moves; these come to about 12, 28 and 43.
- I ran our simulated players through records that long: no crowd, 1,000 of each kind, 10 matches, half out in round 1 and a quarter each in the other two. Sent to review within 10 matches, per 1,000:

| Who | Today's rule, 50 v 50 length | Today's rule, Squads | fair-reviews' average, Squads |
|---|---|---|---|
| Honest 2000 | 47 | 52 | 1 |
| Honest 2400 | 104 | 96 | 1 |
| Honest 2700 | 212 | 320 | 22 |
| Engine every move | 1,000 | 1,000 | 1,000 |
| Engine only in hard positions (a 1500) | 867 | 989 | 972 |
| Engine on 20 to 40% of moves (a 1900) | 194 | 181 | 16 |

- Honest players pooled: 0 of 1,000 in every honest row above, at Squads' mix. Finalist-length records alone: 11 per 1,000 at 2700.
- Limits: simulated people, 50 v 50's positions, and I applied the average rule to the scores myself rather than running that branch. Part-time users stay unseen, as everywhere.
- **The cheapest honest numbers:** with no crowd, a Squads record is just one person's scored moves. So the people lane's real games, cut to 23, 60 and 90 picks, give a real honest rate. If their judged moves are kept, it needs no engine time. I haven't checked that they are.

**Weekly Cup: are games read before prizes go out?** Yes. The cron pays nothing: a prize waits for the deep check, then for a person's sign-off.
- **Fast enough:** 8 winners × 7 games is 56 reads, about 2.2 hours at 2.4 minutes each. With the 4 players below them, 84 reads and 3.4 hours. That's an estimate for one loop with nothing else at the front of its queue.
- **If the checks don't finish:** after 72 hours the prize can be signed off anyway, with a note on the card.
- **Gap 1:** sign-off never looks at the winner's case. In review or in the pool, the card says so, but the button still pays. Only a disqualification or a ban stops it.
- **Gap 2:** the pool doesn't cover the Cup. A pooled player is paired with honest people for 7 rounds. The planned lock line covers only locked players.
- **Gap 3:** seven games catch every-move users but few part-timers. On real positions, reviewed within 5 / 10 games: every move 91 / 97%, another engine 78 / 94%, 40% of moves 12 / 39%, 30% of moves 3 / 10%. The card shows only the case's status, so a winner just under the bar looks the same as a clean one.

**A fault found while building:** a Cup game that settled after the cron's first look counted as read, though the deep check was never asked for it. "The deep check reads each winner's games" above was therefore not always true. Fixed on the branch, with a test that shows it on the old code.

**Director's picks (Dec 31):** 1 a Cup prize waits while its winner's case is open; 2 each winner's reading on the sign-off card; 3 the Squads read on real people's games. Not now: pooled players barred from the Cup. Signing off by itself is Eric's to decide.

**Status:** 1 and 2 are built and reviewed (SHIP, once CI is green) on `claude/anticheat-modes` at 0ef11a7e3. PR body: `notes/pr-body-anticheat-modes.md`. 3 waits for `claude/fair-reviews`.

**Handoff (Jan 1, 02:20Z)**
1. **Wait for the director:** #2006 and #2004 go into main first. Then merge main once, run all server, app and core tests and the typecheck, put the new sha and numbers in the PR body, push once, and tell the director, who opens the PR. Then watch its CI.
2. **The clashes, tried in a throwaway copy** (typecheck clean; the events, account-data, alerts, detection, scheduled-run and schema tests passed):
   - `alerts.ts`, the morning digest: keep this branch's Weekly Cup line ("… left, … held by fair play … No prize is paid until …") and drop the chat reports line above it, as #2006 does.
   - `alerts.ts`, the imports: keep `needsDigest` from #2006 and `{ fairPlayDigest, noEmails }` from #2004, with the plain `fairPlayDigest` import gone.
   - `account-data.test.ts`: `event_payouts` ends with `unread paid_chest`, and #2004's four `control_…` lines stay.
3. **For the director:** #2006's to-do list (`needs.ts`, "Weekly Cup: sign off the prizes") also lists an event whose prizes left all wait for fair play, where there's nothing to sign off. `awaitingSignOff` gives `left` and `waiting`, so its title can say which.
4. **`claude/after-caught`** adds one line at the top of `advancePayouts`' loop; whoever merges second keeps it.
5. **Pick 3's data:** the learn part (run 53063231357, 2,952 good sides of 100 players) is downloaded and opens. Skip the 48 with `error`. Two players' clocks need the people lane's small fix for a side that gave up its increment (their message, Jan 1, 02:14Z). Choose's main part starts at 02:35Z. **The private key is only on this session's box.** If the box is replaced, both parts must be sealed again to a new key; GitHub drops the learn files on Jan 4 from 01:35Z.

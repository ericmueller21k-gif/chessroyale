# PR 1195, the ranked audit's fixes: an independent review (Dec 3, 2026; PR head 4d80766)

Read: the diff against main (`1327cd4`), the PR body (`notes/pr-body-ranked-audit.md`), the audit (`review.md` on `review/fable-ranked`),
`docs/areas/ranked.md` and `fairplay.md`, and the code each change touches (recording, the queue and matchmaker, the game and its room,
fair play's reports, Rank Protection, the pool's undo, the profile's read, XP). `check` is green on 4d80766; the full e2e run was still
going while I wrote this. I ran the server and core unit tests the PR touches (276 pass) and 21 mutations against them (below).

Every probe in `probes/` passes on the PR head and pins what it claims. To run them: `cp probes/*.probe.test.ts packages/server/test/ &&
npx vitest run packages/server/test/*.probe.test.ts`. `probes/farm-hidden-share.ts` is a scratch estimate: `npx tsx probes/farm-hidden-share.ts`.

**Verdict: FIX FIRST.** There is one Must, which is a design call for the director and Eric more than a code bug. The Shoulds are small,
and none of them blocks a merge once the Must is settled.

## Each audit finding: is it closed?

| Audit finding | State after this PR |
| --- | --- |
| 1. Two reports freeze a rank; a frozen account pays out forever | **Closed.** The hold is gone, a reviewed player's rank moves both ways (the probe now ends at 2276 to 2330, under the top tiers), strangers' reports open a watch only, 1 v 1 games count toward "new", and every new account is seeded at 1500 (`duelEntrant` reads the same `rankedRecordOf`). Review still withholds play coins (Nit 4). |
| 2. A free dodge after seeing the opponent | **Closed for the audit's path** (`town=1` is a hint only, a game's own players can't watch it, and a Cancel after being told is a dodge). It costs an innocent home player instead (Should 2), and a failed `townSeated` call leaves a table taken (Should 3). |
| 3. Farming between the same two accounts, or from throwaways | **Closed for one pair** (3 rated games and 40 RP a day). **Partly open for throwaways:** the PR's own table shows one-game throwaways still reach Radiant IV (Should 5). |
| 4. One account in two ranked games | **Not durable.** The open game is remembered only in the matchmaker's memory, which an eviction or a deploy wipes (Should 1, probe A). |
| 5. No message limit on a game's socket | **Depends on #1194**, which isn't merged; `SOCKET_LIMITS` doesn't exist on this branch. The repeated-hello guard is skipped by a burst (Should 4). |
| 2's promises | Rank Protection's line, the device cookie, the delayed queue's wait and Season 1 are all **closed**. The residents change **breaks the silent pool** (Must 1). "Both are ranked" is left to #1194. |
| The nightly ladder check | Deferred with a decision note. Fine. |

## Musts

### M1. Making resident games unranked for people exposes fair play's silent pool

`packages/server/src/ranked.ts:166` (`residentMeetsPerson`), `:202`; `packages/server/src/ranked-schema.ts:222` (the profile's recent games).
Probe: `probes/resident-profile.probe.test.ts`.

- **What happens.** A resident's game with an ordinary person is now unranked, and a pooled player's game with a resident stays rated so
  that "the silent pool stays silent." But the person's side of that rule tells everyone which accounts are residents, and the pool meets
  only residents:
  - **The result card.** Any player whose *first* game against someone ends "Unranked game" knows the opponent is a program. The PR lists
    this under "What players see." A list of resident names follows from a few games, and a pooled cheater who checks their opponents against
    it learns they are pooled.
  - **A resident's public profile.** `rankedSummary` now leaves out unrated games, and a profile shows anyone's recent 1 v 1 games with the
    opponents' names (`PublicProfile.tsx`, `ranked1v1.recent`). A resident's games with people are now unrated, and its games with pooled
    players are rated, so its profile lists **only the pooled players, by name**. The probe: a resident plays Ann, then Pia (pooled), then
    Ann again, and its recent games show `["Pia"]`. Before this PR the list mixed everyone the resident played.
- **Why it's a Must.** The silent pool works only while pooled players can't tell they are in it (`fairplay.md`). This PR turns it into
  something anyone can read off a profile.
- **Recommended fix.** This is Eric's design call, so the director should take it to him. The options:
  1. **(Recommended, the least code.)** Revert the `residentMeetsPerson` half of commit `f47f9c74`: resident games stay rated for everyone,
     as the residents design said. Keep residents out of the ladder and the top tiers' counts (`LEFT_OUT`). Then make the promise true by
     what it says: change the area page's "bots never move a rank" rule, and have the Handbook (and the terms' line on bots) say that the
     1 v 1 queue includes practice players we run. That disclosure was the audit's real complaint.
  2. Residents meet only pooled accounts and admins' test accounts, never an ordinary person (in `queue.ts` `residentTakes` and core
     `pairUp`). This closes every tell, but residents stop filling quiet queues for real players.
  3. Keep this PR's rule, and also make residents' profiles and result cards look like everyone's. That needs more than one change: unrated
     games shown in every profile, with no "Unranked" label on a resident's game. It's the most code and the easiest to get wrong.

## Shoulds

### S1. "One game at a time" lasts only while the matchmaker stays in memory

`packages/server/src/queue.ts:138`, `:251`; `packages/server/src/matchmaker.ts:124`. Probe: `probes/one-game-eviction.probe.test.ts`.

- **What happens.** `QueueCore.playing` is an in-memory map. A Durable Object is evicted after a short idle spell, and both players stop
  asking once they are in their game. In a quiet queue (pre-launch, or any night) that happens within a couple of minutes, and every deploy
  of `main` resets the object too. The next instance has forgotten the game. The probe rebuilds the matchmaker over the same storage and
  the same games, and Ann's second device is put in line and paired into a second game while the first is still in play.
- **Fix.** Store the account's open game in the matchmaker's storage: `ctx.storage.put("playing:" + uid, { code, at })` where `playing`
  is set, read it on a first ask when the map misses, and delete it in `forgetPlaying` (the object already stores `current` this way).
  Storing it in D1 instead (a column on `ranked_1v1` that the game clears when it closes) would also cover `CAPACITY.queue.byRegion`, which
  splits the matchmaker by continent. Also test the game's other phases: the check `phase !== "over"` survives a mutation to
  `phase === "play"`, so a second device during the first game's waiting, versus moment or vote isn't covered.

### S2. The town's seating counts the home player as told, so their Cancel becomes a dodge

`packages/server/src/duel-room.ts:466-468`, `:453`. Probe: `probes/town-home-cancel.probe.test.ts`.

- **What happens.** `townSeated()` sets `delivered` for both players. The player who searched from home hasn't seen anything yet: their
  stage still says "Finding opponent…" while the hub seats the pair (up to `seatWaitMs`, 1.5 s). If they press Cancel in that window (it
  waits for the seating, then goes to the game), they are charged −5 RP and a dodge mark that counts toward the lockouts. The same applies
  if their connection drops at the pairing and the code never reaches them (a no-show). #1027's review (S4) had made that Cancel never a
  dodge. The rule "every ranked point you lose should be lost fairly" (`RANK_PROTECTION_TEXT.promise`) argues against charging it.
- **Fix.** `townSeated(told)`: mark as told only the players whose ticket had `town: true` (the matchmaker knows them: `fromTown`). One
  gap remains: a home player with a second account in that town and a client that stops asking after the pairing (so the code is never
  delivered) could still cancel for free. If the director wants that closed too, treat a placed ticket whose player hasn't asked within
  `holdMs` plus a few seconds of the pairing as told. That gap needs a modified client and a second account, so I'd take the narrow fix
  now.

### S3. A `townSeated` call that throws leaves the town's table taken for up to 90 minutes

`packages/server/src/matchmaker.ts:440-445`. Probe: `probes/town-seated-throws.probe.test.ts`.

- **What happens.** The hub seats the pair, then `DuelGame.townSeated()` throws (for example a deploy's "Durable Object reset", the error
  `duel-queue.test.ts` already simulates for `create`). The game never gets `town`, so `tellTown` never fires, and `.catch(() =>
  undefined)` swallows the error. Nothing frees the table until the hub drops the match after `TOWN_TABLES.matchMaxMinutes` (90). Before
  this PR, `town` was set when the game was made, so the game always freed its table.
- **Fix.** Make any failure free the table:
  `.then(async (seated) => { if (seated && !(await game.townSeated().catch(() => false))) await hub.townMatchOver(code); })`.
  Add one test for it. The existing `false` branch also survives a mutation: no test checks that `townMatchOver` is called.

### S4. Issue 5 isn't fixed until #1194 lands, and a burst of hellos skips the new guard

`packages/server/src/duel-do.ts:410`, `:423`, `:441`; `docs/areas/ranked.md:143`; `docs/decisions/2026-12-03-duel-socket-hello.md:4`.

- **Depends on #1194.** #1194 is open and unmerged, and `socket-limits.ts` doesn't exist on this branch. The area page and the decision
  describe the per-socket rate and size limit as already in place. If this PR merges first, both are wrong, and moves, chat and draw offers
  can be flooded as before.
- **The burst (from reading; not probed: it needs the Workers runtime).** The `hello` flag is written to the socket after the first
  hello's D1 reads (`Promise.all`, line 423). D1 calls don't hold a Durable Object's input gate, so hellos sent together all arrive before
  the flag is set and all take the full path: three D1 reads, a storage write and a presence message to the opponent for each one. That is
  the flood `rewelcome` was meant to stop.
- **Fix.** Merge #1194 first, or change the page and the decision to say "once #1194 lands." Write `{ ...attached, hello: true }` to the
  socket before the first `await` in the full path.

### S5. One-game throwaway accounts are only slightly slowed (issue 3 is partly open)

`packages/core/src/ranked.ts` (`gainFromNew`, `pairCapped`); the PR's table; `probes/farm-hidden-share.ts`.

- **The numbers.** The PR's own table: a Paragon V player beating 400 one-game throwaways goes from Radiant III (2589) to Radiant IV
  (2519). The half share cuts only the rank points, while the hidden rating keeps climbing, and the ladder follows it. My scratch estimate
  also halves the hidden rating's gain against new accounts: that still reaches Sublime II (2266) with one-game throwaways, and Sublime V
  (2070) with four games each. Halving isn't enough either way.
- **Cost to the attacker.** Each throwaway needs its own sign-in identity and its own browser profile (the device rule is a cookie), so
  this is a real effort. That's why it's a Should.
- **Fix (the director's or Eric's call).** The simplest bound to add is a daily cap on rank points gained from *all* new accounts
  together, such as `newAccounts.pointsPerDay`, alongside the pair cap. The other option is the collusion signal the PR names, which would
  flag one account fed by many new accounts that each lose to it once. Either way, record finding 3 as partly closed in STATUS.

### S6. The tests don't catch several mutations

I ran 21 mutations against the 15 test files the PR touches. Seven survive (no test fails):

| Mutation | Where | What a regression would do |
| --- | --- | --- |
| Drop `AND unrated IS NULL` | `rank-protection.ts:83` | Banning a player would pay back their unranked wins as placement losses (`pts IS NULL AND lost AND g < 5`). **Guard written:** `probes/unrated-owed.probe.test.ts` fails under the mutation; please adopt it. |
| Drop `AND g.unrated IS NULL` | `fairplay-pool.ts:140` | Releasing a pooled player would also process their unranked games (a pooled player meets the same resident four times a day). |
| Drop the profile's filter | `ranked-schema.ts:222` | Untested either way. Its behavior is part of M1. |
| Drop `ended_at <= ?4` | `ranked.ts` `pairToday` | A game recorded late would count games that ended after it. |
| `phase !== "over"` → `=== "play"` | `matchmaker.ts:129` | A second device would be let in during waiting, versus or the vote. |
| The replay's `unranked` answer | `ranked.ts:335` | A retried recording of an unranked game would answer "No rank change" instead of "Unranked game". |
| `townSeated` false → `townMatchOver` | `matchmaker.ts:443` | The table would never be freed for a game that's gone (see S3). |

Caught, for the record: the town seating's told flag, the own-player watch refusal, the residents in `LEFT_OUT`, the shared-match rule
(both the 1 v 1 branch and the `results` branch), 1 v 1 games counting toward "new", the pair count, the pair cap, the pooled exception,
the delayed queue's `at`, the 1500 seed and the repeated hello.

## Nits

1. **The replay recomputes `unranked`** (`ranked.ts:202`, `:335`). A retry within the 24-hour retry window can disagree with the stored
   row, for example after a pooled player is released. Read `unrated` from the row with the nonce (`SELECT nonce, unrated …`) and answer
   from that.
2. **`SHARED_MATCH` can't use the index** (`fairplay.ts:750`). `ABS(b.played_at - a.played_at) <= ms` rules out a range on
   `results_user (user_id, played_at)`, so it reads the reporter's online results times the target's for each reporter. Write
   `b.played_at BETWEEN a.played_at - ms AND a.played_at + ms`.
3. **A dodge and a leave cost different amounts in an unranked game** (`ranked.ts:200`). A dodge against a resident, or in a pair's
   fourth game, still costs RP, but a leave in the same game costs nothing (`rp: 0`). Either is defensible: pick one and say it on the area
   page.
4. **Review still withholds play coins** (`xp.ts:299-308`), and the comment there still says "as ranked's," which is no longer true.
   Report-bombing now needs two accounts that shared a match with the target, but `SHARED_MATCH` accepts any online match in the same lobby
   within `crowdMatchMs`. Two throwaways who land in the target's public 50 v 50 qualify. That's less than before, but not nothing. If it
   matters, accept only a shared 1 v 1 game or a direct opponent for a review.
5. **Unranked games still pay XP and play coins** (`duel-do.ts` `withXp`). XP's own caps bound it. Confirm it's intended and say so in
   `ranked.md`.

## What held up

- **The migration.** `ranked_1v1_games.unrated` is a nullable INTEGER added through `RANKED_COLUMNS`, so the column check adds it once,
  and a race with another instance falls back on "duplicate column". Existing rows read NULL, which means rated, and an old Durable Object
  still running during the rollout writes NULL. It is safe on live data and idempotent.
- **Recording.** The pair's count and cap leave out Weekly Cup games, unranked games and the game itself. An unranked game writes its row
  (kept for fair play) and no rank, and the nonce guard still makes a second recording change nothing.
- **The app's side.** The 409 refusal reaches the player as its message (`duel.ts`, `!res.ok`). The matchmaker awaits `delivered` before
  handing out the code, so a told flag can't be lost in a race.
- **No path to lose coins or be paid twice.** The audit's "what held up" still stands.

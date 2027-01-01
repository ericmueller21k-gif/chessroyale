# Review: our program's say in every ranked 1 v 1 game (the re-score)

## Second look: 43066757 (`git diff 31d4bef10..43066757f`): SHIP, once its CI is green

F1, F2, F3, F4, F6 and F8 are fixed: their probes pass on this head. F5 and F7 still fail, left open on purpose and written in fairplay.md. The
author's two changed test files pass here (129 and 20). Two small things are new, and neither needs to hold the merge.

- **D3. One failed post holds up every other game's rest for 10 minutes (small).** `residentsJudgeList` (`rest`) names only the oldest game that
  differed. If the host's post for it fails once (a 500), `judge.ts` skips that game for 10 minutes, and the list keeps naming it alone. In the probe,
  three games still wait after 25 s. Nothing a player sees and no draw waits, only corrections; but if the server always refused a ply, they'd wait
  until that game is cleared (I found no way to cause that). **Smallest fix:** list as many rests as there are places left, and in `judgeLoop` stop the pass
  after a game of more than `CHUNK` plies, so the list is still read again after a long one. Tried in a scratch copy: D3 and F4 pass, and only the
  author's "comes after every game's draw, one game at a time" test changes (the list names both rests).
- **D4. Late numbers now take place 2 (a nit).** A side whose missing plies came late is written at place 1, then the list's repair moves it to 2, since
  its other plies were priced before. So it waits behind first prices, and "corrected since" in the comments isn't the only case. Say so in the
  comment, or leave it.

**The three parts the author asked about**
1. **Places 1, 2, 3: hold.** I ran both sides' prices, the list's repair, a Cup request and our numbers at once in 60 random orders, from three starting points: nothing
   was lost or left on no list. The author's message says a corrected game takes its rest after a first round of prices and is then priced twice.
   The code is simpler: nothing is written until the rest is in, so there's one correction and one new pricing (D1).
2. **The rest after every draw: holds,** apart from D3. With 100 or more differing games waiting, newer draws fall outside the 100 rows read and wait
   for those; that takes a flood.
3. **The case line: holds.** It's written once, only when the correction landed and only for a player in the pool. I read the other rules that
   read that log (the room record's watch, the old cases let go, the prize holds, the release, the digest): none changes its answer because of it.

An undone deploy: the old server reads place 2 in order and puts it back to 1.

**Checks changed since the first look, old → new**
- "another build of ours proves no difference…": the rest isn't asked for → the rest is ours, and still nobody is charged.
- "a price or a deep read at the same instant": one more read of the pricing list.
- "a player already moved stays moved": our numbers now change Bob's moves too, and the case lines are checked.
- `e2e/fairplay.spec.ts`: a side's counts gain `spot: [2, 0]`, and the case card's text gains "(0 of 2 drawn at random)".

Not done: real D1, the real host, e2e here (CI runs it; it was still running when I wrote this).

---

## First look: 31d4bef1

Reviewed: `claude/anticheat-judges` at 31d4bef1 against main 0b4a53f2. **SHIP AFTER FIXES: F1, F3 and F4 before the merge; F2 and F8 are small
and belong in the same PR; F5, F6 and F7 can follow.**

Nothing here touches a result, points, a rating or a prize, and no honest player is moved by it. The problems: two devices that lie together can
dodge most of the re-score (F1), and a corrected game can hold up everyone else's pricing for 10 minutes (F3).

Probes: `2027-01-01-duel-rescore.probe.test.ts` beside this file. F1 to F8 fail on 31d4bef1; the two named "OK" pass. (D1 to D4 are the second look's.)
`npx vitest run --config reports/reviews/duel-rescore.vitest.config.ts` (about 2 minutes; F4 and D3 run the real engine; `-t F1` runs one).
I tried the fixes for F1, F2, F3, F4 and F8 in a scratch copy: each makes its probe pass. None is on the author's branch.
The author's `fairplay-duel-detection.test.ts` passes on 31d4bef1 (125 of 125).

## Fix before the merge

### F1. Naming another build gets two lying devices out of the full re-score (important)
`packages/server/src/fairplay-duel.ts:431` (`spotWanted`), `:400` (`sideNumbers`)
- **Steps:** two changed apps agree on false numbers and both send the same made-up `version.engine`. The game settles as agreed, because
  `plyOf` only compares their two builds with each other. Our program scores the 4 drawn plies and they differ.
- **What happens:** a difference counts only when the device's build is ours, and the device writes that label. So the other plies aren't asked
  for, nothing is noted (`x`), and the game is read on their numbers: 24 of White's 26 plies in the probe. Under our own build's name, the same
  lie is found and all 26 are ours.
- **How bad:** it isn't worse than before this change, but lying pairs are what the change is for.
- **Smallest fix:** in `spotWanted`, drop `j.v?.[c] === j.v?.r &&`, so any difference in a drawn ply gets the whole game scored. Keep the build test
  in `sideNumbers`, so an honest old app is still never charged. Cost: a game between two people on an old build whose numbers differ is scored
  whole (10 to 20 s), as a game on two builds is today. The test "another build of ours proves no difference" then changes: the rest is asked
  for, and `x` stays undefined.

### F3. Corrected games hold up everyone's pricing for up to 10 minutes (important)
`scripts/residents/human.ts:190` (`tried`), with `residentsHumanList`'s order (`fairplay-duel.ts:786`)
- **Steps:** two games are priced, then corrected within 10 minutes. Both are listed for pricing again, ahead of newer games because they ended
  first. The program asks for 3 sides at a time and skips any side it priced in the last 10 minutes (`RETRY_MS`).
- **What happens:** the 3 places hold only sides it skips. A newer game isn't priced until they expire, so its players' notice and the two-game
  rule wait too. Only a noticed player's games still come first.
- **How bad:** a correction normally lands seconds after the first pricing, so it nearly always falls inside the 10 minutes. Two lying accounts
  could keep this going on purpose with two games every 10 minutes. It can also happen with nobody lying, around an engine update that changes
  the numbers.
- **Smallest fix:** when a price post answers `done: true` (nothing left to price in that game), delete that game's `:h:` entries from `tried`. A
  refused side still waits its 10 minutes. (Adding the plies to the key isn't enough: a side corrected on every ply asks for the same ones.)

### F4. The same in the judge's loop: a game that differs waits 10 minutes for the rest (medium)
`scripts/residents/judge.ts:83`
- **Steps:** the program scores a game's drawn plies and one differs. The server lists the other plies, but the loop skips the game for 10
  minutes because its key is the game alone.
- **What happens:** three such games fill the 3 places, and no later game's draw is scored meanwhile. In the probe the first three games stop after one
  post and the fourth gets none. Each loop can finish about 3 differing games every 10 minutes; past that the draws pile up. Unsettled games and
  late numbers come first in the list, so they aren't held up.
- **Smallest fix:** key `tried` by the game and its plies (`${g.game}:${g.plies.join()}`). A refused ply still waits its 10 minutes.

## Small, same PR

### F2. An honest device can be noted as differing "on the same build" (small)
`fairplay-duel.ts:670` (`spotNumbers` writes `v.r` over the build before)
- **Steps:** both devices are honest and on today's build, and one never sent ply 8. The host is still on the build before (it can be for about 22
  minutes after a deploy: a check every 2, then up to 20 to finish its games). It scores ply 8, restarts on today's build, and scores the draw.
- **What happens:** `v.r` now names today's build for ply 8 as well, so the devices' ply 8 is compared across two builds and charged:
  `x: { own: 0, theirs: 1 }`.
- **How bad:** no watch, review or move comes of it (`disputeWatch` is off), but the case page tells a person something false.
- **Smallest fix:** when `judged.v.r` is already set to another build, store `"two builds"` instead. Nobody is charged, and an `x` noted as the game
  settled is kept.

### F8. A corrected ply can end up on no list (rare)
`fairplay-duel.ts:879` (`residentHuman`'s last `human_wait` write)
- **Steps:** a side failed pricing once (`human_wait` 3) and is being priced again as our numbers land. `spotNumbers` only waits at 1, so it writes the
  correction and `human_wait = 1`. Then `residentHuman` writes the 0 it worked out before that.
- **What happens:** the ply has no price and no list names the game: 7 of 40 orders. The player counts as waiting for a price while that game is read,
  so a notice can't be taken back and the two-game rule can't read across that game.
- **Smallest fix:** add `AND checked = ?` (the row as just read) to that write. A leftover 1 is put right at the next pricing list. The author's "a
  price or a deep read at the same instant" test then needs the lists read once more (its order 6).

## Can follow

- **F5. A false ⚠️ in the daily digest.** `duelDigestLine` (`:1604`) counts from `fair_at`, so a correction to a game settled over 6 hours ago (after
  the host was off, say) reads as pricing being late until it's priced. Related: no line says how many draws are waiting, so nobody would notice
  the re-score stopping. One count of the `_spot` index with its oldest would show it.
- **F6. Nothing on the case says a moved player's evidence was corrected** (question 4 below). A `note` line from `spotNumbers`, when a changed
  side's player is in the pool, is enough.
- **F7. A price asked for before a correction can be kept for the corrected ply.** Only when a side that failed once is priced again in those same
  seconds. One ply's chances are then off. I'd leave it.
- **Text.** `DUEL_ABOUT` (`admin.ts:1215`) and step 1 of `docs/areas/anticheat-v1.md` still say our program scores only what the devices don't agree on.

## The brief's questions

1. **Results wait for nothing: holds.** The draw is made inside the write that settles the game. No points, rating, Cup or settling-time code changed.
   `/api/1v1/judge` still answers only `{ ok }`, and "Download my data" names its columns, with neither `checked` nor `judged`. One faint trace:
   a noticed player's search can be held its usual 30 s while a corrected game (ended under 30 minutes ago) is priced again. F3's fix shortens that.
2. **Two writers.** Read pair by pair:
   - Deep check, Cup, a report's request, `raiseWaits`, `endStaleWaits`: each writes its own fields in one statement, and the correction's
     `checked = ? AND judged = ?` turns it away if one came between. Holds both ways.
   - Prices: hold at `human_wait` 1. The gaps are F7 and F8, at 3.
   - A late device: refused once settled. Two devices at once: one settles, with one draw.
   - Clearing: the guard fails on the emptied row, and `residentDeep` no longer writes a cleared check back (better than before).
   - A review closing: games from before the decision aren't read. An account deleted: the row stays and its level is never worked out.
   - Late numbers: only for games with plies missing, where nothing is drawn.
3. **Honest players: nobody is noticed or moved for a difference alone.** Two builds, a shared device, a resident or a locked player draw nothing. Very
   short games draw what there is. An honest player's own device disagrees with a liar's, so our program scores that ply before the game settles,
   and false agreed numbers need the player's own device to lie too. F2 is the one false mark.
4. **The two-game rule.** With no difference, the stored moves, prices and level inputs are identical (only the counts change). A notice stays while
   prices wait, then goes or stays on the new numbers. A moved player stays until the normal release. The person looking sees the corrected
   numbers, the "drawn at random" count and, on the same build, the difference, game by game. The reason for the move still quotes the old
   evidence, with no line saying it changed (F6). It isn't unfair enough to need more, for the reason in 3.
5. **The host.** Draws come after unsettled games and late numbers, so those never wait on the list. A restart or a day off loses nothing. Deep checks run in another loop
   and aren't pushed out, though each new price goes before them. A loop scoring a whole differing game is busy for 10 to 20 s, and a noticed
   player's new game waits that long. A ply the server always refused would keep one of the 3 places until the game is cleared; I found no way
   to cause that on one build.
6. **Stored data.** The index builds on 20,000 filled rows (3 ms in local SQLite, not measured on D1) and making it again does nothing. The list reads along it with no
   sort. An undone deploy (by reading the old code): the old server ignores rows that still hold `judged`, clearing empties them, and a
   new deploy picks them up. Queries for one honest game: one more in each list (3, was 2) and 4 for the post. `judged` is about 8 KB for a 60-ply
   game, until it's scored. I counted queries, not D1's billed rows.
7. **Checks changed, old → new** (all in `fairplay-duel-detection.test.ts`):
   - "both alike on one build…": `judged` is null once settled → that check is removed; the judge list is `[]` → it's the drawn plies.
   - The dispute test: `ours: 1` → `ours: 1 + FAIRPLAY.duel.spotPlies`.
   - Everything else is added. No guard test of Eric's rules changed.

Not done: no run on real D1 or the real host, no e2e, and no other packages' tests.

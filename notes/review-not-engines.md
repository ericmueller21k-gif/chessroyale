# Review: win trading, second accounts, opponents who stayed (Jan 1, 2027)

Branch `claude/anticheat-not-engines` at `80e43f42c`. Probes: `packages/server/test/review-not-engines.probe.test.ts` on `review/not-engines`
(3 fail there on purpose: F1 twice, F2 once; 2 pass).

**Verdict: SHIP AFTER FIXES.** F1 is small and should go in before the merge. F2 needs a fix or a line saying it's accepted. The notes can wait.

## F1. A player can be told a match counts for rank, with the cost of leaving, when it can't for them (minor to medium, third commit)

- **Where:** `packages/core/src/mode-ranks.ts:319` (`crowdCounts`) and `packages/server/src/lobby.ts:1389` (`countsForRanks`), one answer sent to everyone.
- **Why now:** the comment at `mode-ranks.ts:315` says a field is empty only when everyone else is in your party, so a match counts for all or for none. That was
  true with parties. A shared device isn't shared by the whole group, so it no longer holds.
- **Steps:** three real players. P1 is in a party with P2 and shares a device with P3. Or: P1 played on P2's device and on P3's, and those two share none.
- **What happens:** P2 and P3 are measured against each other. P1 has nobody, so nothing is written for P1: no points, no fee, no mark. The lobby still
  sends P1 `ranked: true`, so the queue doesn't say "Unranked match", and the Resign confirm names a rank point cost and a mark that never come (`match-exit.ts:77`).
- **How bad:** no points move wrongly. It's an untrue line, in small matches only, which is most of them before launch.
- **Smallest fix:** work out `ranked` for each person (does this player have anyone in their field?) where the lobby's message is sent, and compare each
  person's answer in `keepModeSeat` (`lobby.ts:6566`), since a new seat can change it for one player and not the others. Correct the comments at
  `mode-ranks.ts:315`, `lobby.ts:1380` and `protocol.ts` (`ranked`).

## F2. After a ban, an honest player can miss points they did lose (minor, third commit)

- **Where:** `packages/server/src/rank-protection.ts:64` (`sharedThen`).
- **Why:** the match decides from the device rows as the player takes a seat. The ban decides again later from the same rows, but `last_seen` only
  holds the latest visit, so it can't say what was true at the match.
- **Steps:** Ann last played on the cheater's device 60 days before the match, so the two are measured against each other and Ann loses points. A week
  later Ann plays on that device again. Then the cheater is banned.
- **What happens:** the row now looks shared, and Ann is owed nothing. By reading, two more ways to the same result: the device read failed at the join
  (`lobby-do.ts:198` leaves nobody out), and a match whose seats were taken before the deploy and whose results were written after it (`rp_stayed` is set, no one was left out).
- **How bad:** a point or a few per match, and rare. But players are promised "you get every point back" (`common.rankProtectionAbout`).
- **Smallest fix:** keep what the match did instead of working it out again: the accounts left out of a result's field, on the result row (usually none),
  treated as `rp_party` is in the download and on deletion. Or accept it, and say so in the decision note.

## Notes (none blocks)

- **N1. The pairs tab sees one pair at a time.** Ten accounts that each lose 14 games to one account give it 140 wins, and no pair is listed (probe). The daily
  limits bound each pair, and the decision note says second accounts have no rule yet. A count of one-sided wins per winner would be the next step.
- **N2. A pair a person has looked at stays listed** until its games are 30 days old. Nothing marks it as read.
- **N3. Two leavers between the same two cuts get the same place.** If the first one's result is written late, the second isn't counted as having stayed, though
  they left after. It can only turn a match small for a leaver, so at most it trims a leaver's gain. "The places say which" in the decision note is slightly too strong.
- **N4. The Handbook** (`content.ts:342`) says you're compared with everyone "outside your party". For two people on one device that's no longer the whole story. Director's call.

## What I checked and found right

1. **Opponents who stayed.** Read through resign, away, AFK, kicked, left before move 1, cut and then left, everyone gone, bots' seats, parties, reconnects.
   A leaver always lands behind people still in, and ahead of people already cut. Only gains are limited; losses, places and the hidden rating are unchanged.
2. **Pairs.** It writes nothing: no case, level or log, so there's nothing to undo when someone is cleared. Equal friends, a strong and a weak player, and
   coaches stay under it in the author's simulation (read, not run again); a rating 300 too low is listed in up to 0.87% of pairs. A pair that trades wins
   evenly isn't listed, and nets about nothing. Giving away only some games can stay under it, as the report says.
3. **Shared device.** Families and roommates: one opponent fewer each, nobody flagged or told. A school computer: its accounts don't count against each other, up to the 100 most
   recent. A guest has to sign in to play online, and a guest who signs up in place keeps the same account. Clearing cookies avoids the rule, as with every use of this marker.
   Nothing new about devices is stored beyond the ids in the lobby's own record while it lives, and the lobby's message doesn't carry them.
4. **Privacy page.** Fair play's entry already names the identifier, the accounts that played with it, and keeping matches fair, kept until the account is deleted. It covers this use.
5. **Stored data.** One added column, empty on old rows, which count as before. Rows written by the old code after an undone deploy read correctly too. Download and deletion handle it.
6. **Cost.** A join adds one indexed read. A ban's check uses indexes throughout. The pairs tab reads 30 days of games by index and scans `users` four times, only when an admin opens it.
7. **Tabs.** `reported` and `pairs` are both there, in the nav and as sections. Names are escaped.
8. **Text.** No new player-facing text, so no translations are due. "You reached the daily RP limit for small matches." stays true, and no line says how anything was noticed.
9. **Changed checks.** All five match the PR text, and none says less than before. `resign.test.ts`, which guards the AFK rule in `eric.md`, only gained a test.

**Ran on `80e43f42c`:** the 9 test files the branch touches (189 passed) and the whole typecheck (clean). Not run: the full unit suites, e2e, the simulation.

## Second look: the fixes at `5d69dcd06` (Jan 1, 2027)

**Verdict: SHIP**, once the PR's own full e2e run is green. Only that commit was read; `134766813` is exactly what a plain merge of main gives.

- **F1 is fixed.** Each person gets their own `ranked`, from the same entrants their result is written with, in the lobby's message and on a rejoin. A seat's
  record tells only those whose answer it changes. Someone with no record is no longer told the match counts, which is right: nothing is written for them.
- **F2 is fixed.** The result keeps who was left out, and a ban reads that. A failed device read, or seats taken before the deploy, now leave the list empty, so the
  points are paid back. Later visits to a device change nothing.
- **Left out of the download:** agreed. It names other people's accounts, and fair play's device records are treated the same way.
- **Deletion:** what's owed is listed before the id is taken out of other players' results, and the update finds its rows by index.
- **N5 (trivial, no change needed).** By reading: someone who deletes their account while a match they're in is still going can leave their old id in a result written after
  that. It names no account by then.
- **Checks:** the two rewritten tests (`rank-protection`, `mode-ranks`) say as much as before. No guard in `eric.md` changed.

**Ran on `5d69dcd06`:** the 9 test files around the change and the probes (207 passed), and the typecheck of core, chess and server (clean). The F2 control probe now passes the
left-out accounts in, as `writeResult` does; the probes as first written expect `80e43f42c`. Not run: the full unit suites, app typecheck, e2e.

# Third review: one account that gains from several, and "Looked at" (Jan 1, 2027)

`pairs-many-and-looked.patch` (`84d567266` on `claude/director-notes`), applied with `git am` on `5d69dcd06`.

**Verdict: SHIP AFTER FIXES.** F3 needs a fix. F4 is small and can go either way. Nothing here can change a level or a case.

## Findings

- **F3 (medium): the two lists share one cap of 1,000 pairs, so on a busy ladder the new list loses what it was made for, and the old list loses rows.**
  `fairplay-pairs.ts`, `ORDER BY ABS(lead) DESC LIMIT ?7` (`pairs.read`). The query now lets in pairs from 7 games. An account fed 7 games by each of several
  others has a lead of 7 in each pair, the least of all, so it is cut first. Nothing on the page says so.
  - Made-up month, 300,000 games (the report's own size), 1,000 people who meet others near their rating, and one account fed 7 games by each of 5 others:

    | | One-sided pairs listed | The fed account |
    | --- | --- | --- |
    | The pairs list alone, as at `5d69dcd06` | 57 | (no such list) |
    | As sent (`read` 1,000) | 49 | not listed |
    | `read` 3,000 | 57 | listed, all 5 |
    | `read` 5,000 | 57 | listed, all 5 |

  - It took 1.1 s as sent, 1.9 s at 3,000 and 2.8 s at 5,000 in the test database. With 2,000 people, or with half the games, the fed account
    and the pairs list were whole, but the new list still showed only 20 of 93 accounts, and 20 of 45.
  - The accounts somebody has looked at add to it: all of their pairs are read from then on, one-sided or not.
  - **Fix:** give each list its own cap, so the pairs list reads what it did before; give the new one about 5,000; and show a line on the page when a cap is
    reached. Ordering by `lead * lead / n` alone isn't enough: the fed account came back, but the pairs list fell to 32.
  - Probe: "accounts that gain from several are still listed when a thousand pairs of strong players lead by more".
- **F4 (small): "Looked at" on an account also drops games the row never showed.** The look is kept as one time for the account. Accounts with 6 games each at that
  time weren't in the row, so nobody saw them, and those games no longer count: 5 accounts that go on to 12 lost games each aren't listed.
  Fix, if wanted: after a look, leave out an opponent's older games only if that opponent passed `manyBars` by then. Otherwise say it in the
  note's "Still missed". Probe: "a group the row never showed keeps the games it had before the look".
- **N6 (trivial):** a look older than the tab's 30 days stays, and still widens what is read, until the next press. `WHERE at > ?1` in `looked` ends the
  second part.

## The director's five questions

1. **The new address's permission: right.** It is reached only after `adminSession`; the reviewer's token works on `/api/` paths alone; another site's press is
   refused by the one Origin check in `index.ts`. Its row is in the permissions table with all three fields, and that test passes. Odd values store nothing.
2. **Account deletion: right.** Either account's deletion takes the row, also for a banned account whose case is kept (probe). The table and its columns are pinned.
   It is left out of the download like fair play's other records, which the privacy page says.
3. **Hiding: right between the lists, and for a group that starts after the look** (probes). The exceptions are F4, and F3's cap.
4. **Cost: fine as sent** (0.5 s for 3,000 people, 2.1 s for 300, over 300,000 games; 200 looks added nothing). The cap that keeps it cheap is F3.
5. **Levels and cases: none can change.** The press writes only `fairplay_looked`, nothing but the tab reads it, and the probe finds no case or log line.

## Checks run

- The pairs, account data and both permissions tests: 5 files, 457 passed. Typecheck of core, anticheat, server and sim: clean.
- Probes (`notes/probes/`, to copy to `packages/server/test/`): 4 passed, 2 failed on purpose (F3, F4).
- The report's simulation again with 600 accounts a row: it agrees with the report's tables within what 600 can show.
- It merges into main with no conflict.
- Not run: the full unit suites, the app's typecheck, e2e. The timings are from the test database, not D1.
- My timing script keeps everyone's rating fixed, so its count of honest accounts listed is too high and isn't a finding.

# Fourth look: the fixes for F3, F4 and N6 (Jan 1, 2027)

`pairs-many-and-looked.patch` as of `27ae1b828` on `claude/director-notes`, on `5d69dcd06`. The fixes-only patch on top of the version read before gives the same files.

**Verdict: SHIP.** As the full lane asks, its PR still needs its own green full e2e run. F3, F4 and N6 are fixed. No new findings that need a change.

- **F3, fixed.** Each list has its own cap, and the page says when a list had more. In the same month (300,000 games, 1,000 people) there are 57 pairs, and the fed account
  shows all 5. One case still misses it: 300 people playing those 300,000 games (about 67 a day each), where more than 5,000 pairs fit. The page says some may be missing.
- **F4, fixed, and better than what I suggested.** The look keeps which accounts the row named, so an account it didn't name keeps all of its games.
- **N6, fixed.** A look adds only its own pair, and only when the games after it lean one way.
- **The query's narrowing loses nothing in the lists:** on 6 random months of 14 people, with looks at about half of what was shown and some pairs turning around after
  the look, both lists were the same as a plain count of every pair, before the looks and after them.
- **Permission, deletion, cases and levels:** as before. Odd presses store nothing: an unknown list, no others, the account itself, or a pair with two others.
- **Time, in the test database:** 1.3 s with 1,000 people, 0.7 s with 3,000, 1.5 s with 300 and 200 looks, and 4.8 s with 300 and 4,000 looks. I agree with leaving the last one: it
  takes about 130 looked-at accounts a day for a month, and only an admin opening the tab waits.
- **Checks run:** the same 5 test files, 459 passed; my 12 probes passed (updated in `notes/probes/`); typecheck of core and server clean; it merges into main with no conflict.
  Not run: the full unit suites (the author reports the server's passed), the app's typecheck, e2e, and nothing was timed on D1.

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

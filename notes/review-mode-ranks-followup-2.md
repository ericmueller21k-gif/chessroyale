# Review: #1274, mode ranks follow-up 2 (the lobby's `ranked` means "this match counts") (Dec 5)

Reviewer: a fresh helper, read-only on `claude/mode-ranks-followup-2` (head `a1f20b30`) against `origin/main`. Brief: the director's
review brief (the four checks below). No unit tests run here (no `node_modules` in this container); CI decides.

## Verdict

**Merge-ready. No blocker.** The flag and the rank writes use the same entrants code and the same counted rule; the move changed nobody's
result; nothing else reads `ranked`. Two minors are rare stale or lobby-wide cases (one line each to fix, or a line in the decision
note's accepted gaps); two nits.

## What holds

1. **Flag vs. writes: same path.**
   - 50 v 50: `LobbyCore.countsForRanks` (lobby.ts:1151) = `crowdRankedLobby && !unvouched && crowdCounts(crowdEntrantsOf(...))`.
     The write (lobby-do.ts:1132) = `modeRanksOn && crowdRankedLobby && !unvouched && !unauditedFor(me) && modes[me]` →
     `crowdEntrantsOf(rec)` → `crowdRankOf` → `crowdField` → `modeMatch` (null on an empty field). `crowdCounts` uses the same
     `inCrowdField` predicate `crowdField` now uses, so they can't drift. The field relation is symmetric (party test both ways), so
     "some real player has a field" = "every real player has one": the lobby-wide flag is right for everyone in entrants. The parts the
     flag can't know (`modeRanksOn`, your own record read, your own audit) are per person and come from `/api/me` or are the accepted gaps.
   - Squads: `squadsRankedLobby && squadsCounts(squadsEntrantsOf(r))` (squads-lobby.ts:2872) vs. `squadsRankOf` (squads-do.ts:1170)
     and `countsFor` / `squadMemberRank`'s field (`o.id !== mine.id && o.people.length > 0`): the same "another squad with a person".
   - Entrants changing: the flag is recomputed at every lobby message. 50 v 50: none before the runner (no promise in the queue); the
     fill (lobby.ts:2171) and `begin` (2195) broadcast once the runner exists; every leave mid-lobby and mid-match goes through
     `leaveMatch` and broadcasts at its end (1857), including "early" leaves (the only change that removes an entrant). Mid-match
     leavers stay in entrants (`left: true`) on both paths. A late join read (`keepModeSeat`) is refused once the phase leaves "lobby",
     and `begin`'s broadcast follows any that land during the fill show. Party members: `crowdParties` is read the same way on both paths.
     Bots never enter (`isBot`, and `modes` holds people only).
2. **The move.** `crowdEntrantsOf` and `squadsEntrantsOf` bodies are identical to main's (diffed character for character); the only
   change is `crowdEntrantsOf`'s parameter type (`runner` as `{ state: { players } } | null`, so both the record's snapshot and the live
   `MatchRunner` fit; only ids, `isBot`, `placement`, `perMoveAt` are read). Every importer changed only its import: lobby-do.ts:4,
   squads-do.ts:7, the two test files. `squads-lobby.ts` imports `ModeSeat` from lobby.ts as a type only (no cycle); `worstPlacement`
   was already imported there.
3. **No other reader of the old meaning.** App: `net.ts:764` → `modeRanked` → `match-exit.ts:61` only; Squads: `squads-exit.ts:33`
   only. Server: nothing reads the message's `ranked`. e2e/stills: only the stills spec, which forces `modeRanked: true`.
4. **The replaced tests.** The old DO-level tests (one person: `ranked` true; private / test lobby: none) guarded "a ranked lobby says
   so". The new core-level tests guard more (bots-only, party-only, unread-only: none; one outside player: everyone; private / test
   control: none). The DO's part of the chain (the join's read fills `modes`) is still guarded by "the join's read" in
   `lobby-do-mode-ranks.test.ts` and "the read as a person takes a seat" in `squads-mode-ranks.test.ts`. N1's new test fails on the old
   code (it would keep asking). N2: `late` is still set by `waitForRank` and read by Squads' line (`modeRankLine`); only the podium's
   unreachable branch went.

## Minor

- **M1. 50 v 50: `unvouched` set mid-match doesn't resend the lobby message** (lobby.ts:3721 `unvouch`). The flag stays `true` until the
  next lobby message (someone leaving). A player who resigns in between sees "…costs 10 RP more.", but `writeResult` skips the rank
  (lobby-do.ts:1132 `!rec.unvouched`): no fee and no mark. Rare (the host scoring a round alone) and not a regression (main's flag
  ignored `unvouched` altogether). Fix: at the end of `unvouch()`, `if (crowdRankedLobby(this.r)) this.broadcast(this.lobbyMessage(), false);`
  (once per match at most). Or name it in the decision note's accepted gaps.
- **M2. Squads: the flag is lobby-wide, `unvouched` is per squad** (squads-lobby.ts:2539 `unvouchSquad`). A person in a squad whose match
  rested on its own party's devices sees the cost line while another squad keeps the lobby counting, but `squadsEntrantsOf` gives their
  squad no people, so `squadsRankOf` (squads-do.ts:1175) returns null: no rank, no mark. Rare (only when no other party's device was
  up). Fix: either name it in the decision note's accepted gaps next to "a seat whose read failed" (simplest), or make the field per
  viewer (`sendAll((to) => …lobbyView(…))` with `ranked` only when `to`'s squad has people), which touches every `lobbyView(null)` send.
  Recommend the note.

## Nit

- **N1.** The new tests start each lobby fresh; none changes entrants after the flag is on. One line in the 50 v 50 case would guard it:
  in `one`, the outside player (p3) leaves before move 1 (`core.resign("p3")` during the fill show) → `one("p1")` reads `undefined`.
- **N2.** The decision note says the app "no longer guesses"; worth one clause that the flag is per lobby, so the per-person gaps (a
  failed read, an unchecked judge, and M2's squad if taken as a gap) are the ones listed.

# Delta review of PR #1192: the review fixes

Branch `claude/money-audit-fixes` at `4ff4bcbb`, compared with `23189b2`, the head the first review re-checked
(`review/money-audit-fixes`). The fixes are `9d6d4104`, `685e0e7c`, `26834271` and `0e571c5f`. `4ff4bcbb` merges main (#1186, the
50 v 50's mid-game votes); its conflict resolution only joins the imports of `solo.ts` and `handbook.test.ts`, and I left the rest of
main's changes out. Dec 3, 2026. Full lane, read-only.

Probes: `probes/probe-delta.test.ts` on this branch. Copy it to `packages/server/test/` on the PR branch and run
`npx vitest run packages/server/test/probe-delta.test.ts`. Each of its 11 tests states what an outsider would expect, and 8 of them fail
on the PR's head. `probes/mutate.py` makes 17 mutations of the fixes, one at a time, and runs each one's tests.

## Verdict: ship

Every finding of the first review is either closed or kept open in plain words as a blocker for PR 12. The solo coin farm stays open by
design, and `payments.md`'s Open items now say so and name Eric's choice. That was the first review's option 2, and it was needed
either way. The three money fixes hold, and each one is caught by a test when mutated: a solo token waits for 5 minutes, a Refund pressed
after the dispute opened counts, and an unsent refund's dispute takes the spent coins. I found no new way to pay twice, lose a player's
coins, or leave a hold stuck in the fixes.

What's left is smaller. Four kinds of record with no game in them still pay, and the docs claim they don't (S1). A caller that forgets
the dispute's time quietly brings back the ordering hole (S2). Classic and the 50 v 50 have no honest-player test (S3). None of this
loses money while sales are closed, and PR 12 can't open sales until the farm is closed. S1 and S2 are a few lines each; S2 is best done
before PR 8.

| The first review's finding | Now |
| --- | --- |
| M1. Records with no chess pass | **Partly closed, and the rest is honest.** R1, R2 and R3 are refused (tests in `rewards.test.ts` and `solo-check.test.ts`). The farm with a legal made-up game is listed as a blocker before PR 12. Four new no-game records still pass (S1). |
| S1. A token in 10 seconds | **Closed.** `boss-tokens.ts:184` counts on the server's 5 minutes only. Probe R4 passes, and the mutation is caught. |
| S2. 0.8 s of CPU a record | **Closed.** The old worst case is refused before any replay (0 ms). The worst I could build within the new limits took 44 ms (8 Chess960 boards), and 150 Classic turns took 8 ms. |
| S3. The carve-out won by ordering, and the spent coins | **Closed for a part refund, as long as the caller passes `opened`** (S2). The spent coins are taken. A full refund in the same order still isn't counted (Nit 1). |
| S4. The kit's honest test | **Closed for boss battles.** Real picks are sent, and a battle a boss plays to the cap. Classic and the 50 v 50 have no such test (S3). |
| S5. The pages promised a key that can't be bought | **Closed.** The Handbook and the terms say keys and crates aren't on sale yet, and `UPDATED` is now December 3. |

**What I ran on `4ff4bcbb`:** `solo-check.test.ts` with the kit to the cap, plus `rewards`, `boss-tokens`, `refunds` and `accounts` (5
files, 178 tests, all pass). I also ran the first review's 7 probes and these 11 delta probes. Of the first review's probes, R1, R2, R4 and R5
now pass. R3 fails because of the farm that's still open (216 coins, 2,200 XP, 3 crates and 2 keys, the same as on main). R6 fails
only because it doesn't pass `opened` (S2).

**Mutations (`probes/mutate.py`; the chess test file runs only its "what the check …" blocks):**

| The mutation | Caught by |
| --- | --- |
| A solo token counts 10 of the record's moves | `boss-tokens.test.ts` (2 tests) |
| A pending refund counts as unsent whatever `opened` says | `refunds.test.ts` R6 |
| The carve-out leaves the spent coins | `refunds.test.ts`, the carve-out test |
| The carve-out counts after all | `refunds.test.ts`, the carve-out test |
| A base may bring back a position | `solo-check.test.ts` and `rewards.test.ts` R2 |
| No end at the third repetition | `solo-check.test.ts` and `rewards.test.ts` R3 |
| A Revision needn't be its position; a Revision doesn't count through | `solo-check.test.ts` |
| Classic allows a position any number of times; Classic pays the device's win | `solo-check.test.ts`, `rewards.test.ts`, `accounts.test.ts` |
| Turns not tied to the boards; one turn a position dropped; a pick needn't be legal | `solo-check.test.ts` |
| `maxAllPlies` off | `solo-check.test.ts` |
| **No end at fifty moves** | **survives** (S3) |
| **No end for too little material** | **survives** (S3) |
| **A base counts as a move of yours** | **survives** (S3) |

## Musts

None.

## Shoulds

### S1. Four kinds of record with no game in them still pay a day's farm, and the docs say they don't

`packages/chess/src/solo-check.ts:163`, `:172-173`, `:188`, `:199`, `:215`, `:228-240`. Each record below is a fixed list that a script
can send as is, with no chess program behind it:

- **D1: a base that changes nothing starts the repetition count again.** At `:172`, the "brings back a position" test runs only when the
  pieces changed, and `:173` then resets `counts`. So a base at every 8th ply that repeats the position the board is already in keeps the
  knights going out and back forever. The first review's R3 board with such bases, 60 of White's moves to the cap and claimed as a won boss
  battle, returns `{ ok: true, turns: 60, won: true }`. Through the API it pays **"30 min, Win, Daily reward": 54 coins, 550 XP, 2 crates
  and 1 key**. A base that only changes the side to move (a pass) resets the count the same way.
- **D2: a Chess960 base turns off the repetition, fifty-move and material rules.** At `:163` a 960 FEN gets no chess.js, and `:188` only
  checks with one. The standard start written with castling rights by file (`HAha`), then the knights out and back to the cap, returns
  `{ ok: true, turns: 60, won: true }`. The runner itself does end a 960 game at the third repetition (`gameEnd960`, `chess960.ts:541`), so
  this isn't "a game the runner could have played".
- **D3: a 50 v 50 base sets the move number.** `lastMove` is `moveNumber(fen)` (`:199`), and a base's FEN can say any move number. A base
  at ply 0 with the start at move 60, then 15 of the tests' made-up moves, returns `{ ok: true, turns: 15, won: true }`. Through the API it
  pays "30 min, Win, Daily reward" (54 coins, 550 XP, 2 crates, 1 key). A power never changes the move number.
- **D4: Classic pays for positions that aren't a game.** Its check is "each position at most twice, each move legal there" (`:228-240`).
  The 20 positions after White's 20 first moves, each sent twice with `a7a6`, as a 30-minute game, pays **"30 min, Daily reward": 54
  coins, 500 XP, 2 crates and 1 key**. That is the first review's R1 with 20 positions in place of one.

`payments.md` (Open items) says that "one position sent over and over, a board put back to the start by a power's change, or a game
played past a repetition's draw pays nothing", and `2026-12-03-solo-check.md` says the check "stops records that aren't games of
chess". D1 is a game played past a repetition's draw, and D1 to D4 aren't games of chess. These holes add nothing to what a script can
already farm with the tests' own `solo-games.ts`, and the same daily caps hold. So this isn't a Must. But the residual is wider than "a
chess program makes up a game": any record that passes once, made up or recorded from a real game, passes every time. That belongs in
the blocker's words, because it rules out any fix that only makes the check stricter.

Fixes (each is a few lines, and the kit to the cap guards against refusing honest games):
1. **D1.** First find out whether any power writes a base that leaves the pieces as they were. A kit assertion over every battle's bases
   will show it. If none does, refuse such a base. If some do (a pass), keep counting through them, or cap them per board at about twice
   what the kit sees.
2. **D2.** Count a 960 stretch's repetitions, fifty moves and material the way `gameEnd960` does. Export `positionKey`, or call
   `gameEnd960` ply by ply: it caches the last line, so that stays linear.
3. **D3.** A base keeps the board's move number. Refuse a base whose move number isn't the one of the position it replaces (1 at ply 0),
   or count the 50 v 50's limit from the plies played.
4. **D4 and the docs.** Classic is shelved until its rework, so the cheapest honest step is to say it in `payments.md` and
   `2026-12-03-solo-check-tied.md`: Classic's record is any list of positions with legal moves, and its minutes pay on it. Then reword the
   Open item to say what the check stops ("a record that isn't shaped like a game") and that any record that passes can be sent again.
   Eric's choice (the server plays the bosses, or solo pays no coins, crates, keys or tokens past a small cap) closes all four either way.

### S2. `chargeback()`'s `opened` defaults to now, and its unit isn't named

`packages/server/src/purchases.ts:1271` and `:1283`. With `opened = now`, every refund still pending when the webhook runs counts as made
"before the dispute". A caller that forgets `opened` brings back the first review's S3 without any test noticing. The first review's own
R6 probe calls `chargeback(…, "dp_1")` and still gets `{ chargebacks: 0 }`, and probe D7 shows the same for any caller. The PR 8 note in
`payments.md` says to pass Stripe's `dispute.created`, and Stripe gives that in **seconds**. Passed raw, `created_at < opened` (ms against
s) is never true, so the carve-out never applies. An honest player whose refund failed then gets counted, and a second chargeback closes
their account, against the terms' "it doesn't count against you".

Fix: make `opened` a required parameter in milliseconds, say so in its comment, and write `dispute.created * 1000` in the PR 8 note. The
callers today are only tests.

### S3. The honest-player tests cover boss battles only, and three of the check's rules aren't pinned

A record the check refuses pays nothing at all, so a rule that refuses a real game costs honest players everything for that game.
- **Classic and the 50 v 50 have no runner-played test.** The kit's tests are boss battles. Classic is tested only with `solo-games.ts`'s
  made-up game, and the 50 v 50 only with `longGame` boards. Main's #1186, merged in after the check was written, adds "start over" to
  the solo 50 v 50. It replaces the board under the same id, sometimes with a Chess960 freestyle start (`runner.ts`, the restart), and
  `SoloMatch.noteBoards` keeps the old board as it stood at your last turn on it. I read the order and found no case that fails, but no
  test proves it. Add one 50 v 50 played through the runner with a restart, and one Classic game, each checked
  as `soloLog()` builds the record.
- **Three rules survive mutation:** the fifty-move end, the too-little-material end, and "a base never counts as a move" (a board with 59
  of your moves and a base or two must not show the cap's win). One case each in `solo-check.test.ts`'s "what the check refuses".

## Nits

1. **A full Refund pressed after the dispute opened isn't counted** (probe D6; `purchases.ts:1284`). When the whole pack is unspent,
   `refundCoins` marks the purchase `refunded`, so the dispute takes the "refunded in full" branch, and that branch doesn't look at
   `opened`. The player keeps nothing (every coin went back with the Refund, and the money comes back once, from the bank), so the only
   cost is Stripe's dispute fee and a chargeback that goes unrecorded. To match the part refund, send a `refunded` purchase whose pending
   refund was made at or after `opened` down the counted path (it takes 0 coins).
2. **The 50 v 50's win at the limit shows one move early.** `solo-check.ts:215` uses `lastMove >= limit`, while the runner's
   `crowdLimitReached` uses `fullmove > limit`, which is after Black's move 60. It's lenient, so no honest game is harmed. Use `>`, and the
   test's `limit - 1` becomes `limit`.
3. **A chargeback's recorded amount leaves out a refund that was voided.** `money = cents - refunded_cents` (`:1310`) treats a voided
   refund's cents as already repaid, though the bank repaid the whole price. It's only the record. PR 8 records Stripe's `dispute.amount`
   in its place anyway, as `payments.md` says.

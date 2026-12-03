# Review of PR #1192: the money audit's fixes

Branch `claude/money-audit-fixes` at `dfc046e`, re-checked at `23189b2` (the director's merge of main with the Weekly Cup: no change to the
PR's money code), Dec 3, 2026. Full lane, read-only. Probes: `probes/probe-review.test.ts` on this branch
(copy it to `packages/server/test/` on the PR branch and run `npx vitest run packages/server/test/probe-review.test.ts`: 7 tests, each
states what an outsider expects, and all 7 fail on the PR's head).

## Verdict: fix first

Six of the seven fixes hold. The sales switch, the below-zero rule, the counts that follow the person, the unsent-refund carve-out, the
promises and the daily coins line do what the PR says, with tests that fail without them, and I found no double pay, colliding op id,
stuck hold or broken stored data in them. **The solo check (fix 2) does not fix the audit's issue 1.** A record with no chess in it still
passes, and the PR's own test helper, used as the script's game, collects exactly what the audit measured on main. It also makes a boss
token 30 times faster to farm, and a crafted record costs the Worker about 0.8 s of CPU. Merge the rest as it is; the solo check needs
either its cheap holes closed or its claim cut back to what it does (Must 1).

What I ran: at `dfc046e`, the server and core unit suites (157 files, 2,523 tests), `solo-check.test.ts` (30), the app's `coin-screen`
and `handbook` tests and the boss kit (92); at `23189b2`, the server and core suites and `solo-check.test.ts` again (161 files, 2,609
tests). All pass, and the 7 probes fail the same way at both. CI's `unit` and the e2e shards were still running when I wrote this.

| The audit's issue | Fixed? |
| --- | --- |
| 1. Coins, XP, crates, keys and tokens for HTTP calls | **No.** A script needs a `log` now, and a 40-line one passes (Must 1). |
| 2. "Not on sale" is a sentence | Yes. `salesOpen` gates every route that makes a checkout (the stand-in is the only one today). Two stale comments (Nit 1). |
| 3. A pack bought below zero | Yes, by greying Buy, in the rule and in the checkout's statement (`WALLET >= 0`). |
| 4. Delete account resets the hold and counts | Yes, for counts made before the delete (Nit 7 for one made after). |
| 5. A failed refund then a chargeback | Yes, as the note decides. The carve-out can be won by ordering, and it forgives spent coins the bank repaid (Should 3). |
| Promises | Key price, claw odds, the 7 years and the 08:00 UTC month now match. The key still can't be bought (Should 6), and the pages' date wasn't bumped (Nit 2). |
| Daily coins line | Yes (`coinsDay`). |

## Musts

### M1. The solo check lets through records that aren't chess, so issue 1 stays open

`packages/chess/src/solo-check.ts`, `packages/server/src/api.ts:1044`, `packages/server/src/boss-tokens.ts:183`.

- **Classic takes one position and one move, repeated** (`solo-check.ts:125-133`). Each turn is checked only against its own FEN, and
  Classic then returns the device's win. `turns: 30 x [START_FEN, "e2e4"]`, `mode: "classic"`, `won: true`, after 30 minutes pays
  "30 min, Win, Daily reward": 54 coins, 550 XP, 2 crates and 1 key for one post (probe R1).
- **A boss battle's board is whatever its bases say** (`:82-87`, `:114`, `:144`). A base is any FEN at any ply. Every base counts toward
  the move cap's win and toward the turns the boards "hold". A board of 60 x `e2e4` with a base at every ply putting it back at the start
  replays as legal, shows a win at the cap, and pays "30 min, Win, Daily reward" plus the boss quests (probe R2).
- **Turns aren't tied to the boards.** Nothing checks that a turn's FEN is a position any board passed through, so the turns and the
  boards can be two unrelated made-up lists.
- **The PR's own helper is the script.** `packages/server/test/solo-log.ts` (43 lines: knights out and back, then Scholar's mate with
  Black helping) as the `log` of the audit's probe 1, four posts: **216 coins, 1,900 XP, 3 crates, 2 keys**, the audit's numbers on main
  to the coin (probe R3).

The PR says, and the decision note repeats, that "a made-up but legal game still pays like a real one" and that the daily caps are the
limit. That's fair for a game made up by a chess program. R1 and R2 aren't games, though, and R3 shows the bar is a copy of a test
file. Recorded as fixed, issue 1 would drop off the list of what must close before PR 12 opens sales, which is the audit's point.

Either of these resolves it:
1. Close the cheap holes in this PR: tie each turn's FEN to a position its boards pass through (a real game's turns are the boards'
   positions: `fenBefore` is `board.fen` at the reveal, `runner.ts:1092`); count a base toward the cap and toward `held` only as a pass
   (a base that leaves the same side to move isn't one), and cap bases per board near what powers really write; and pay Classic's win
   bonus and win quests only when it sends boards, or never on the device's word, since Classic is being reworked anyway. Add R1 and R2
   to `solo-check.test.ts`.
2. Or keep the check as a first step, and say what it is everywhere the fix is claimed (the PR body, `2026-12-03-solo-check.md`,
   `payments.md`, `accounts.md`, STATUS): it stops a script that sends no game, and nothing else. Keep the audit's issue 1 open as a
   blocker for PR 12, with the real choice named (server-replayed play, or solo paying no coins, crates, keys or tokens beyond a small
   cap).

Option 1 still leaves "a chess program fakes a game", so option 2's note is needed either way. It costs a few lines.

## Shoulds

### S1. Boss tokens are now a 10-second farm (a regression in this PR)

`boss-tokens.ts:183`: `battleCounts({ moves: check.turns, ms })`. On main a solo token needed 5 minutes of the server's clock. Now 10
replayed turns count, and `SOLO_CHECK.minMsPerTurn` (1 s) lets 10 turns pass in 10 seconds. Start, wait 11 s, finish with
`soloLog(10, "boss")`: `{ counted: true, token: "grex" }` (probe R4). The window's cap (3 a day) still bounds how many, so this is speed,
not amount: about 2 minutes for a day's tokens instead of about 45. Online's 10 moves are the room's own count; solo's are the device's.
Keep solo on the 5 minutes (`moves: 0`, as before) until the check can prove a game, or require both.

### S2. The check's limits let one request cost about 0.8 s of CPU

`settings.ts:5348` (`SOLO_CHECK`). The biggest record the limits allow (400 turns, 12 boards of 1,000 plies, 200 bases each) is 296 KB
and took **785 ms** to check (Node, chess.js; probe R5). A real 60-turn boss battle's record is 5 KB and takes about 30 ms. Every open
solo game buys one such check. Real maxima are about 60 turns (boss and 50 v 50), 6 boards (the Hidden Boss: child, adult and phase 2's
four) and about 130 plies a board. Set the limits near twice that (turns 150, boards 8, plies 300 a board, bases 150, plus about 1,000
plies over all boards): the worst case then costs about 70 ms.

### S3. The unsent-refund carve-out: who wins the race, and the spent coins

`purchases.ts:1277-1305`. The note's own reason is that Stripe refuses a refund on a disputed charge. That makes this order work for a
player: dispute at the bank, then tap Refund before our webhook has the dispute. The refund fails because of the dispute, the row stays
pending, and the dispute then lands as "unsent": no count, no hold, nothing taken. Probe R6: 520 coins bought, 300 spent on an item, the
refund pressed after the dispute, then the dispute: `{ taken: 0 }`, 0 chargebacks, the item kept and the full $4.99 back from the bank.
- For PR 8: pass the dispute's `created` time, and treat a refund as unsent only when its row was made before it.
- The terms promise "it doesn't count against you". They don't promise the spent coins stay: the bank repaid the whole price, so take
  the coins the purchase still holds (as a chargeback does) and skip only the count, the hold, the message and the closing. Today the
  spent part is a free gift on top of the refund that failed.
- A refund still pending after 23 hours has no alert, and the player was told it's refunded (its coins are gone). That's PR 8's
  follow-up; it must land before PR 12.

### S4. The honest-player test doesn't test the turns, or any win

`solo-check.test.ts:117` and `:133`. The kit's battles send each crowd turn as `[fen, null]`, so no real pick is ever checked against its
FEN. They are capped at 20 moves (`kitBattles(def, 20)`) and claim `won: false`, so a win at the cap is never checked. Several-boss
floors and the Hidden Boss's phase 2 boards aren't in the list. I read the runner and found no case that fails (the crowd's picks are a
subset of `legalMoves(board.fen)`, and the cap is 60 everywhere but test links), but the test should prove it: record the crowd's real
picks, and add one battle per boss at `DEFAULT_SETTINGS.bossMaxMoves` that claims the win at the cap. An honest game refused pays
nothing at all, so this is the side where a miss costs players.

### S5. The pages still promise a key that can't be bought

`content.ts:418`: "A crate key costs 50 coins, about $0.50." and `Legal.tsx:488`: "Everything else costs coins." The number is now the
shop card's, but no route sells a key (keys, crates and the bundle answer "Buying opens soon"), and `SHOP_FREE` makes the coin shop free.
The PR lists the terms' line as a follow-up. The Handbook's line is the same problem. Until the coin sink ships, say keys and crates go on
sale for coins soon.

## Nits

1. Two comments say the opposite of `salesOpen`: `settings.ts:4387` ("A test server (TEST_SWITCHES: local, the e2e, staging) sells
   through its stand-in checkout whatever this says") and core `payments.ts:194` ("or a test server's stand-in sales where TEST_SWITCHES
   is on"). Only `SALES_TEST` opens sales, and staging stays closed.
2. `Legal.tsx:16`: `UPDATED` still says December 2, though the terms and the privacy policy changed on Dec 3 (main's Weekly Cup lines
   too, after the merge).
3. `eraseOldSales` erases refunds and log rows 7 years after their own day, not the sale's, while the privacy page says "from each sale"
   (a refund comes at most weeks later, so it's days). It runs every 15 minutes (`index.ts:161`) though nothing can be due for 7 years:
   once a day, with the ledger check, is enough.
4. `countRows` (`purchases.ts:245`) also keeps a hold that has already ended (`hold_until IS NOT NULL`). The privacy page says "where
   buying is paused". Harmless, but `hold_until > now` matches the page.
5. `retryRefunds` takes rows of any age, so a refund made a second before the cron is sent twice at once. Stripe's key keeps it to one
   refund, but the second request gets a 409. A floor of a few minutes avoids it.
6. `TEST_SWITCHES` alone still forces Transcendent and Shiny rolls and seeded claw wins (the audit's issue 2 named them too). Out of this
   PR's scope; worth the same split as `SALES_TEST`, or a production guard.
7. A chargeback after Delete account never reaches `payment_counts`: the kept purchase has no identity. "Buy, spend, delete, charge back"
   never counts. The items go with the account, so there's little to gain; say so on the area page.
8. `account.ts:1047` and `:1231` post the result with `keepalive: true`, and browsers refuse a keepalive body over 64 KiB (summed over
   keepalive requests in flight). A real record is about 5 KB, so it's fine today. A test that pins the biggest real record's size would
   catch a power that writes many bases.

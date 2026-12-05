# Independent review: PR #1276, tower shop step 1 (Tickets), head 35a47576

**Verdict: MERGE AFTER FIXES** (no blocker; one major, a small server change; then one still re-taken). Everything else can follow in step 2.

Read-only review, Opus at xhigh, about 45 minutes. I read the whole server and core diff (tower-shop.ts both sides, ledger.ts, tower.ts, lobby-do.ts,
api.ts, accounts.ts, account-data.ts), the app's card, stack and result hook, the tests and the stills. I ran the PR's core and server
shop tests (20 of 20 pass) and three scratch tests of my own, not committed (results below). CI on the head: `check` and `unit` green; the
e2e shards were still running when I finished.

## Blocker

None.

## Major

**M1. A solo floor's tickets can be lost for good when their pay fails and the next floor's result lands first.**
`packages/server/src/tower.ts:609` (the pay after the result is taken) and `:660` (`resultAgain` finds only the row's `last`).
- *How it fails:* the solo finish takes the result in one statement and pays the tickets in a second batch. If that batch fails (a D1
  error, or the Worker dropped mid-request), the floor has moved on but nothing is paid. The repair is `resultAgain`, which only matches
  the row's **last** result. Once any later result is taken (the next floor played on a second device, or a party floor's write, both of
  which overwrite `last`), the missed pay can never be made: the re-send gets a 409.
- *Shown:* a scratch test made floor 1's ticket batch fail, then started and won floor 2 and re-sent floor 1's win. The answer was 409
  and the wallet held 3 tickets, not 6. The PR's own test ("a pay missed ... is paid by the result sent again") only covers a re-send
  that arrives before anything else.
- *Why it matters:* the brief's first ask is "a floor pays exactly once". At most once holds everywhere (the op key), but at least once
  doesn't for solo. The party path is sound because it pays before it writes.
- *Fix (small):* before any write that overwrites `last` (finishTowerFloor's UPDATE and partyFloorWrite's), pay the row's current
  `last` if it is a won result without `party`. `payTickets` is idempotent by the floor's id, so this costs nothing when the pay already
  happened. A cleaner option is to make the pay part of the result's own batch, with the op's `when` reading the row (`json_extract(last,
  '$.id') = fight AND json_extract(last, '$.outcome') = 'won'`), so the result and its tickets go in together. Add the scratch case above
  as a test.

## Minor

**m1. The result-screen still at 360 × 640 shows a test game, the shortest result there is.**
`notes/assets/tower-shop-1/result-ticket-stack-key-sizes.png`. In it, "Back to the Battle Tower" already sits flush on the bottom edge
("No XP: test game.", "No coins: test game.", no quests). A real signed-in win adds XP parts and the coin strip's line, so the 52 px
stack may push the button below the fold, which the PR itself says it avoided by keeping the stack short (PR body, "Calls made").
*Fix:* before merge, re-take the 360 × 640 cell (and 390 × 844) with a real win that shows XP and coins. If the button falls off, put the
count beside the "Next: floor 2 …" line or trim the row; Eric's every-key-size rule asks for the realistic screen.

**m2. The counter can be foreseen, by you and by anyone.** `packages/server/src/tower-shop.ts:124`, core `tower-shop.ts:49`; decision
note call 4 (`docs/decisions/2026-12-05-tower-tickets.md:40`).
The seed is the account id, and account ids are public (`/profile/<uid>`, `/api/profile/:id`), while `shopStock` and its hash are in
core (public repo, bundled with the app). Anyone can run `shopStock(id, roll + k)` and see every future counter. It can't be **steered** (the roll only moves with a
floor cleared, so the brief's item 3 holds), but "some visits have nothing good" turns into a plan, and the note's "nobody but you sees
your counter" is untrue.
*Fix:* seed with the account's ledger id (`ledgerAccount(...).account`: random, private and already stored; no migration), and correct the
note. Switching it re-deals every counter once, which is harmless before launch.

**m3. A refused buy in a race says "The shop has new items", which is wrong.** `packages/server/src/tower-shop.ts:185`.
In a scratch test with two tabs and four buys at once on 14 tickets, exactly one bought and the wallet never went below zero or past
carry 1 (good). The three refusals all said "The shop has new items. Take another look." even though the counter hadn't changed.
*Fix:* on a guard refusal, read the item's state in `after`. If it isn't `buy`, answer its `itemNote` ("You're carrying an item", "Not
enough tickets"). Answer `gone` only when the roll moved.

**m4. PAUSE_SHOP doesn't grey the card.** `packages/server/src/tower.ts:814` (GET) and `packages/app/src/town/TowerShop.tsx:64`.
Only the buy answers 503. Once step 2 switches an item on, a resting shop would show an enabled Buy that fails on tap, which breaks
"greyed until it applies, with why". *Fix (step 2's brief):* the GET carries `paused`, and every Buy greys with `pausedLine("shop")`.
Relatedly, a retried buy that already went through answers 503 while paused (`tower-shop.ts:153` runs before the `made` check at
`:159`). Move the pause check after it.

**m5. Tickets are minted from the device's word with no cap, which the decision note doesn't mention.**
`packages/core/src/settings.ts` SOLO_PAY's note (Eric, Dec 3) lists "a Battle Tower floor played alone" among the games whose pay rests on
one device's word, and caps their coins and tokens. A solo floor's tickets have no cap: a modified app can claim a win every
`soloWinMinSeconds` (10 s). I think uncapped is fine *because* tickets only buy tower help, and someone faking wins needs none, but that
is a call and should be written down. *Fix:* add a line to the decision note (and the area page) saying so, and that it must be revisited
if tickets ever buy anything outside the tower.

**m6. Helpers in a host's climb earn nothing; the director should confirm that.** Decision note call 6 (`:45`); `TowerResult.tsx:144`.
The brief says "A party member earns their own". The helper decided that someone playing in a host's solo climb earns none, matching
crates and bests. It's consistent and avoids farming other people's climbs, but it narrows the brief, so it should be the director's
call (or a line for Eric).

## Nits

- `TOWER_ITEM_IDS` is sorted by price (`core tower-shop.ts:21`) and is the order `shopStock` shuffles from, so tuning any price or adding
  an item re-deals everyone's counter at the deploy. Shuffle from a fixed order instead (ids sorted by id) and sort by price only for
  display.
- A guest's carried items are added to the account's on sign-in (`ledger.ts` mergeMoves), which can exceed carry 1. It can't happen where
  sign-in is set up, because guests can't open the tower there. Step 2's "use the carried item" should still read `n > 0`, not `n == 1`.
- The party result shows `+floorTickets(floor)` before the room has paid, and still shows it if the pay is later dropped after
  `strictMinutes` (logged). This is accepted as it is for crates; I mention it only so step 2 doesn't build on the shown number.

## Checked and holding

- **Paid once per floor and account:** op `tower-tickets:<fight>:<ledger id>`. Solo retries, two tabs, `resultAgain` and the party room's
  retry all replay to nothing (PR tests and my own). A loss, a draw, a leave and a win refused as too soon pay 0. A lost floor re-sent as
  "won" gets 409 and no pay, because `resultAgain` matches the outcome (scratch test). Fight ids are random server hex.
- **The re-roll:** the `tower_shop.roll` bump is in the op's `also`, guarded by `ours`, so a replay never re-rolls. Reloads read the
  same counter. The client's `roll` is only compared, never used to deal.
- **The buy path:** the guard (`tickets >= price`, `SUM(n) < carry`, the roll unchanged) is in the first leg's own statement. The second
  leg and the balance writes go under the attempt's nonce, so the tickets taken can't block the item's leg. Its `?` order matches
  `opStatements` (row, user, account, then `when`). `ready` and the unlock are checked on the server (`itemState` from the server's
  `best`; `towerBests` always returns both kinds, so `Math.max` can't be -Infinity). Guests where sign-in is set up are refused before the
  shop routes (`api.ts`, `limitedGuest`).
- **Storage:** `wallets.tickets` is added via COLUMNS (`NOT NULL DEFAULT 0`). The schema version is a fingerprint, so production picks it
  up. The migration test shows existing wallets gain `tickets: 0`. HOLDINGS covers `tickets` and `tower_item`, so the daily
  reconciliation, the merge's ledger legs and the erase's closing legs include them. `WALLET_COLS` sums tickets on merge.
  `tower_items` is in the static guard's BALANCE_TABLES. Download covers both the wallet's tickets and the tower store's `shop`. Erase
  happens through `eraseMoves` plus `towerShopDeletes`, and nothing deletes `tower_items` ahead of its closing legs.
- **Screens:** the card keeps three rows and a fixed foot from the first paint. The stack's box is decided by the match's own win (solo)
  or the room's (party), so nothing moves when the server answers. The light and dark text colors follow `data-theme`, and reduced
  motion draws the tickets already stacked. Card stills at every key size: the card is whole in each, and its greyed buttons say why.
- **Calls 1 to 9:** none breaks a rule in `docs/rules/eric.md` or the design. Calls 4 and 6 have notes above (m2, m6); call 7
  (PAUSE_REWARDS doesn't stop tickets) matches boss tokens, which ignore it too.

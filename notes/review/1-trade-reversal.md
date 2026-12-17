PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1448 (draft, not merged; full-e2e). Repo is public.
The decision note was shortened after this packet was written (head moved one commit, docs only); the full design calls are below.
Neon round 1 (Dec 17): head `27b546666`. Three design calls changed or were added, marked below; the answers are in `notes/review/neon-1448-answer.md`.

# Reverse a trade (admin)

Eric asked for an admin tool that keeps the promise in the Handbook and the terms: when someone got into an account and traded its items
away, "we can put the items back and ban the account that took them". This PR builds the putting back. An admin finds the victim's
account on the Payments tab, opens the trade, sees a preview of every copy and what will happen to it, types a reason and presses
Reverse. Every copy the other side still holds goes back to its giver in one ledger operation, so the daily ledger check stays clean, and
the action is logged with who did it and why. Banning stays the fair play page's existing button; the trade page links to it.

## Where

- Branch `claude/trade-reversal`, base `ae7df42e6` (origin/main), head `ce3a53b5a`.
- `packages/server/src/trade-reversal.ts` (new): the rule and preview (`reversalPlan`), the action (`reverseTrade`), the admin lines
  (`REVERSAL_LINES`), the op key (`reversalOpId`), the reason's cleaning (`reversalReason`).
- `packages/server/src/payments-admin.ts`: the account page's Trades table (`tradeRows`), the trade page (`tradePage`), and the two
  routes (GET and POST `/admin/payments/trade/<id>`).
- `packages/server/src/trades.ts`: the two statements that take a moved copy out of other open trades, moved out of `moveStatements` into
  an exported helper `takeOutOfOpenTrades` (same SQL, same parameters) so the reversal reuses them.
- `packages/server/test/trades.test.ts`: 5 new tests for the reversal's logic.
- `packages/server/test/payments-admin.test.ts`: 1 new test for the page and routes.
- `e2e/trades.spec.ts`: one step added to the first test (an admin reverses the trade through the page).
- `e2e/areas.json`: the new module added to the "trades" area so CI picks its specs.
- `docs/decisions/2026-12-17-trade-reversal.md`, `docs/areas/shop.md`, `docs/areas/payments.md`: the decision and the area pages.

## Design calls

All in `docs/decisions/2026-12-17-trade-reversal.md`.
- **Where:** the Payments tab (`/admin/payments`), because it already lists accounts, has Find by email, and holds account-level admin
  actions with a log. Fair play's case page exists only for cases and is about cheating, so it keeps the Ban button and the trade page
  links to it.
- **Copies that moved since: return what can come back, never refuse the whole reversal.** A copy goes back when the account that got it
  in this trade still holds it. Every other copy stays, with its reason shown: deleted since, already with its giver, with a third account
  now (the page links the later trade, to reverse first), or the giver's account deleted. A stolen account's owner should get back
  everything still held even if the thief deleted or passed on one item. A forged copy goes back with its etchings (etchings travel with
  a copy, as in a trade). There is no "sold": copies can't be sold for coins.
- **One op per press, keyed by the form's request id** (`trade-reversal:<trade id>:<request id>`), not by the trade alone. That lets an
  admin reverse the trade again after reversing a later trade that had moved a copy on. Safety against moving twice comes from the guard
  on each copy's current holder, not from the key.
- **No coins:** trades only ever move locker copies, so the preview and the op have none.
- **No status column; one nullable column for the reason (changed in Neon round 1, Dec 17).** The trade's row keeps `status = 'done'`;
  "reversed" is read from the log rows (`payments_log`, action `reverse trade`, detail starting `trade <id>:`). Adding a status would need
  a table rebuild (a CHECK constraint). The admin's reason has its own nullable column, `payments_log.reason`, added by the schema's column
  list (`PURCHASES_COLUMNS` in `packages/server/src/purchases.ts`: one `ALTER TABLE payments_log ADD COLUMN reason TEXT` on a database from
  before it).
- **Returned copies wait `TRADES.receivedDays` (7)** before trading again, because the move sets `items.got_at` like any trade.
  Intentional: a just-recovered account shouldn't send them straight on.
- **The reason is required (5 to 300 characters) and is the admins' alone (changed in Neon round 1, Dec 17).** It is stored in
  `payments_log.reason` on both accounts' rows and shown on the admin pages. It is never in `detail`, so neither account's "Download my
  data" has it: the file says what moved and when. The privacy policy already says the reasons behind moderators' decisions come from a
  person, by email. A deleted account's kept row loses it. The box's label says "(only admins see this)".
- **A one-sided reversal is allowed, counted and warned of (new in Neon round 1, Dec 17).** The rule is unchanged (return what can come
  back). The page and its confirm now give each side's count ("Ann gets back 0 of 1; 1 can't come back now. Bo gets back 1 of 1.") and a
  warning when one side can't get a copy back while the other still gets its own (`sideTallies`, `oneSided` in
  `packages/server/src/trade-reversal.ts`). Returning only one side's copies would be a new product rule: not built.

## Where to look hardest

- `packages/server/src/trade-reversal.ts:141`, the fate of each copy: `noGiver` if the giver's account is gone, `gone` if the copy no
  longer exists, `home` if the giver holds it, `back` if the receiver holds it, `moved` otherwise. Only `back` copies move. What must never
  happen: a copy moved from anyone but its receiver, or into anyone but its giver.
- `trade-reversal.ts:185-226`, `reverseTrade`. Must never happen: a copy moving twice, or a partial batch. How it's stopped:
  - Line 191: a replay of the same form (same op id) answers "already" before any read.
  - Line 216: the op's guard holds the trade still `done`. `ledger.ts:619` `moveCopiesStatements` adds the rest of the guard to the
    first leg: every copy still with its planned `from` (the receiver), and both ledger accounts still theirs. If any copy moved between the
    preview and the batch, the first leg isn't written and nothing else in the batch runs. So two tabs pressing at once move each copy
    once; the loser answers "Nothing moved…" (tested).
  - Line 217: everything else (out of open trades, both log rows) is conditioned on `ours`, the op's first leg being this attempt's.
- `trade-reversal.ts:199`: ledger accounts are made only for users in the moves, which are always live accounts. The shared
  "deleted" account is never given one: its sides are `gone`, so no copy moves to or from it.
- `trades.ts:512` `takeOutOfOpenTrades`: a pure extraction from `moveStatements` (now `trades.ts:500`). Please diff it against main's
  lines 498-518: the SQL and parameter order should be identical.
- `payments-admin.ts:665-670`: the POST route for a trade sits before the account POST route, behind the same admin-session check as
  every Payments route (`adminSession`, a sign-in from the last 12 hours). The Origin check for every non-GET `/admin/*` request happens
  earlier in `index.ts`.
- `payments-admin.ts:611` `tradePage`: every player-written string (names) and item label goes through `esc`. The request id in the form
  is `newId(12)`, made fresh on each page load.
- Privacy: the log row's detail holds the trade id, item names, what stayed and the admin's reason, with no account ids, names or time
  of day. When an account is deleted, `refundsErase` keeps its log rows as the shared deleted account's, day only. The trade id already
  sits in the kept `trades` record and in the trade's own ledger op ids, so this adds no new link from a kept row to the ledger.
- `trade-reversal.ts:159`: the "past reversals" read uses `LIKE 'trade <id>:%'` with the wildcards escaped (ids are hex anyway) and
  `DISTINCT`, since each reversal writes the same row on both accounts.

## Tests

- `packages/server/test/trades.test.ts`, "reversing a trade (Dec 17)":
  1. Both ways: 3 copies back in one op (6 legs, reason `trade-reversal`, source the trade), a worn copy taken off, `got_at` set,
     `ledgerMismatches` empty for both and `ledgerCheck` (the daily check) empty, the exact log row on both accounts, and the page's past
     list.
  2. Twice is once: the same request again answers "already" with no new legs. A new press finds the copy home and is refused. Two presses
     at once on another trade: exactly one applies and the copy has 2 legs in total.
  3. Partial: one copy deleted (stays), one traded on to a third account (stays, with the later trade's id), one back. Then reversing the
     later trade and pressing again brings the moved copy home. The ledger is clean for all three accounts.
  4. A forged copy goes back with its etching row. The receiver's open trade with someone else loses the copy, gets a new version and
     loses its Ready. A banned receiver doesn't block it.
  5. Refusals before anything moves: an open trade, a canceled one, no reason, a bad or missing request id, an unknown trade, and a giver
     who deleted their account (every copy `noGiver`, so Reverse refuses).
- `packages/server/test/payments-admin.test.ts`, "a trade's page (Dec 17)": not found for no session, a player, a player's POST and an
  unknown id; the preview's Fair play links, copy row, "Goes back to", and confirm text; no reason refused; Reverse from the page moves the
  hat; the same form again answers "already"; afterwards the button is greyed with why and the admin is listed; both account pages show the
  trade as reversed and the log row.
- `e2e/trades.spec.ts`, first test (phone): an admin opens the trade from the other account's Payments page, fills the reason, accepts the
  confirm, sees "Reversed the trade: 2 copies went back to their givers.", the button greys, and both lockers are back.
- Not tested: the computer layout of the new admin page (admin pages are plain server HTML in the shared `adminPage` shell, which every
  other admin page uses); an "expired" trade's refusal line (same code path as canceled, different word).

## Try it

Once deployed, on hunchess.com, signed in as an admin within the last 12 hours, with two admin accounts that are friends (trades are
admins-only while `TRADES.enabled` is off):
1. Trade a locker item from account A to account B through the trade screens (B's profile → Trade).
2. Open `https://hunchess.com/admin/payments`, Find account B by its email, and scroll to "Trades": the trade is listed. Tap Open.
3. The trade page shows each copy with "Goes back to A". Type a reason, press Reverse trade, accept the browser's confirm.
4. The note says how many went back; the button is now greyed with "Nothing can go back…"; "Reversals" lists you and the reason.
5. Check A's locker: the item is back. B's Payments page shows the trade as "done · reversed" and a "reverse trade" log row.
6. Optional partial case: trade two items, delete one from B's locker, then reverse. One goes back and the page says the other was deleted.

## Out of scope

- Banning (fair play's existing Ban; the trade page only links to it).
- Telling either player on screen; support emails the person who asked.
- Marking reversal in the players' own trade views (they show open trades only).
- Find by trade id (support starts from an account's email).
- Undoing a reversal (it's a trade in reverse; a second trade, or reversing by hand, would do it).

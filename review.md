# Second delta review: Crate keys for coins (#1218, `claude/keys-for-coins` at 1b25cd93, since 1dedf211)

Full lane (coins). Read-only on the PR's branch. Checked the D1/N1/N2 fix in `account.ts` and `Shop.tsx`, and main's merge 905e8dc6
(#1204, solo pays little) where it meets the keys.

**Verdict: SHIP.** D1 is fixed. I found no path to a second charge, and no way for one account's kept id to charge or credit another.
#1204's rules and the first daily key hold together, and the key can't be farmed. N1 and N2 are done. Three small nits follow; none
blocks.

Probes are in `probes/`. `zz-probe-key-close.spec.ts` is the first delta's probe, unchanged; it goes in `e2e/` and runs with
`zz-probe.config.ts` at the repo root (`E2E_PORT=<port> npx playwright test -c zz-probe.config.ts e2e/zz-probe-key-close.spec.ts
--project phone --retries 0`). `zz-probe-key-accounts.test.ts` goes in `packages/server/test/`.

## Must

None.

## Should

None.

## Nits

- **N4. Two tabs or a reload each start with no kept id.** `keyAsked` (`packages/app/src/account.ts:768`) belongs to one page. If a buy's
  answer is lost in one tab and the player then buys in a second tab that was already open (its count still old), that buy is a second
  key for another 100 coins. Nothing is charged wrongly: two keys arrive for 200 coins, and the first tab shows "We couldn't reach the
  server. Tap Buy to try again." A reload reads the true count from `/api/me` before the Shop shows. Moving the id to `localStorage`
  would close the two-tab gap, but I'd leave it as it is.
- **N5. A kept id answers one later, deliberate buy as the old one.** After a lost answer, if the player taps Cancel and the re-read
  shows the key arrived, `keyAsked` stays set. Their next buy, even much later, replays the first: "You bought a Crate Key. You have
  N crate keys." with N and the coins unchanged. The next tap then buys a new key. Nothing is charged wrongly and the numbers are true,
  but that one line says "bought" for a tap that bought nothing. If it matters, the server could answer a replay with `replay: true`,
  so the pop-up can say the earlier buy went through.
- **N6. A bare 503 that isn't ours shows "Something went wrong (503)."** `own = status === 0 || status === 503`
  (`account.ts:794`) keeps the error's own words for every 503, so an overloaded edge's bare page (no `message`) gets the bare line in
  place of `KEY_LOST_LINE`. The id is kept, so a retry is still safe. Narrowing `own` to a 503 that carries the server's message
  (`pausedLine`) would cover it. This is rare, and the result is only the line.

## What I checked and found sound

- **D1, the close-and-reopen path.** The first delta's probe against the real Worker at 1b25cd93: Buy, Escape while the answer is
  held, both answers lost, `/api/me` lost. The pop-up closes with the server at 1 key and 200 coins. Reopened, it asks "Buy a Crate
  Key for 100 coins?", and Buy sends the **same id** (3 sends, 1 distinct id). The account ends with **1 key and 200 coins**, and the
  pop-up says "You bought a Crate Key." At 1dedf211 the same probe ended at 2 keys and 100 coins.
- **Where the id lives.** `buyCrateKey` takes `keyAsked ??= newRequestId()` (`account.ts:780`). It clears the id on a 200 (`:783`)
  and on a 4xx (`:791`), and keeps it on no answer, the gate (0), a cut-off 200, a 5xx and the pause (503). KeyPop no longer holds an
  id (`Shop.tsx:352`). `sending` still blocks a second call while one is out, and module state is shared by every pop-up on the page,
  so two pop-ups can't race.
- **Another account on the same page.** The op is `keyFor(opKeys.request("key", request), me)` = `key:<ledger id>:<request>`
  (`accounts.ts:1727`, `ledger.ts:137`). `zz-probe-key-accounts.test.ts`: A buys under `tap-shared01` (the answer is lost), then B buys
  under the same id. B is charged once and gets its key; A is untouched (200 coins, 1 key). A's later buy under that id replays A's own
  buy, with nothing more charged. The ops are `key:<A's ledger id>:tap-shared01` and `key:<B's ledger id>:tap-shared01`. Signing out
  and back in to A keeps the id, which is the D1 behavior. A guest is refused with a 403, which clears the id.
- **A same-id race.** D1 runs one batch at a time, and `firstLeg` is checked before and after `applySpend`, so the later of two
  same-id attempts is a replay. `SPEND_RETRY` (400, which clears the id) comes only when the coins changed twice under the plan, and then
  nothing was recorded.
- **N1.** Every lost answer except the gate and the pause throws `KEY_LOST_LINE` (`account.ts:794-795`), with `lost` and the status
  kept. `key-buy.test.ts` covers a cut-off 200, a bare 502, the gate and the 503; it and `handbook.test.ts` pass (33 tests).
- **N2.** The comment at `account.ts:787-789` names the 503 and says to keep its id.
- **The main merge (905e8dc6) and #1204.** Typecheck passes across all packages. The server's `rewards`, `xp`, `shop-buy`,
  `guest-limits` and `kill-switches` tests and core's `xp` tests pass (118). Compared with main at 5595937a, the merge changes #1204's
  tests only by adding the key: `dailyKeys: XP.firstDailyKeys` on a first daily, and `keys` + `XP.firstDailyKeys` in holdings. The
  wait, the levels-per-game cap and the "no coins on one device's word" checks are unchanged, and so is "a script that only calls
  start, waits and posts a result earns nothing". A device game pays its daily crate under #1204, so it also pays the first key, which
  is consistent with the Handbook line ("earn XP and your daily crate, but no coins or boss tokens").
- **The first daily key can't be farmed.** `firstDailyKeyOp` (`rewards.ts:75`) is keyed `dailykey:<ledger id>` and guarded on this
  game's daily crate going in and being the account's only daily crate ever. A replay or a second game is a no-op, and the next day
  gets no key (tested). Guests earn no XP or daily where sign-in is set up (`gameXp`'s `guest`), so a guest-merge loop gets nothing.
  Delete-and-rejoin makes a new ledger id, so it gets one key again. But the deletion erases everything (`eraseMoves`), and nothing
  moves between signed-in accounts: no gifts or trades, and merges go only from a guest to an account. So the key stays on a fresh,
  empty account, worth one crate open.

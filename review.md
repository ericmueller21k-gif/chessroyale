# Delta review: Crate keys for coins (#1218, `claude/keys-for-coins` at 1dedf211, since 4cc11023)

Full lane (coins). Read-only on the PR's branch. Checked only the review fixes in 1dedf211; main's merge 201d26b8 was left alone.

**Verdict: FIX FIRST.** One Must. M1 is fixed inside one pop-up, but a close asked for while the buy is out (Escape or a tap outside)
still loses the id. The pop-up closes on the lost answer without its line, and the next pop-up has a new id, so Buy is a second buy. The
fix is about 6 lines in `account.ts`. S1, S2, S3 and N3 are done as described.

Probes are in `probes/` on this branch. `zz-probe-key-retry.test.ts` is the first review's probe; it goes in `packages/app/test/`.
`zz-probe-key-close.spec.ts` is new; it goes in `e2e/`, and `zz-probe.config.ts` goes at the repo root only when the local Playwright
wants another Chromium. Run it with `E2E_PORT=<port> npx playwright test -c zz-probe.config.ts e2e/zz-probe-key-close.spec.ts
--project phone --retries 0`.

## Must

### D1. A close asked for while the buy is out: the lost answer closes the pop-up, the next one has a new id, and Buy buys a second key

`packages/app/src/screens/Shop.tsx:352` (`request = useRef(newRequestId())`, made new on every mount) and `:371` (`finally`:
`if (closeAfter.current) onClose()`, also on a lost answer).

The id lives in KeyPop, so it ends when the pop-up closes. A buy's wait is long when the network is bad: two tries and an 800 ms pause
(`postOnce`). During that wait the doc comment invites a close ("a close asked for (Escape, a tap outside) waits for the answer"). Then:
1. Both answers are lost. `finally` calls `onClose()`, so the player never sees "We couldn't reach the server. Tap Buy to try again."
2. `refreshProfile()` is a single `/api/me` with no retry. In the same tunnel it fails too, and the coin count keeps the old number.
3. The player opens the key again. KeyPop mounts with a new id and asks "Buy a Crate Key for 100 coins?". Buy is a second buy.

Probe `probes/zz-probe-key-close.spec.ts` (phone, against the real Worker): coins 300; Buy; Escape while the first answer is held;
both answers aborted after the server handled them; `/api/me` aborted. The pop-up closes and the count still says 300 while the server
has 200 and 1 key. The reopened pop-up says "Buy a Crate Key for 100 coins?". Buy sends a second id (3 sends, 2 distinct ids) and the
account ends with **2 keys and 100 coins**. A plain Cancel after the line was shown does the same if the re-read failed; the line asks for
Buy, but nothing stops a reopen.

Fix (about 6 lines): keep the unanswered id in `account.ts` instead of the pop-up, so it survives a close, a reopen and leaving the Shop:

```ts
let keyAsked: string | undefined; // a key buy whose answer never came: the next buy asks about it again
export async function buyCrateKey(): Promise<void> {
  const request = (keyAsked ??= newRequestId());
  ... on 200 or a 4xx: keyAsked = undefined; on `lost`: keep it.
}
```

KeyPop then drops its `request` ref and the two `newRequestId()` lines. A buy tapped later under the kept id is answered as the first buy
("You bought a Crate Key", charged once), which is the truth. The op is `key:<ledger id>:<request>`, so a kept id can't touch another
account after a sign-out. Add one case to `key-buy.test.ts`: lost, then `buyCrateKey()` again with no id from the caller charges once.
Optional: with the id kept, a close on a lost answer is safe as it is.

## Should

None.

## Nits

- **N1.** Lost answers other than "no answer" show a line that doesn't say a retry is safe. Those are the server's 500 ("Something
  went wrong. Try again."), a cut-off 200 ("Something went wrong (an answer that couldn't be read).", `account.ts:229`) and a bare
  5xx ("Something went wrong (502)."). The cut-off 200 is the case most likely to have bought. `KEY_LOST_LINE` for every lost answer
  except the gate (status 0, its own line) and the pause (503, `pausedLine`) would say the same thing every time. It's
  `account.ts:782`: `status === undefined ? new Error(KEY_LOST_LINE) : e`.
- **N2.** The pause (503) counts as `lost` (`status >= 500`), so its id is kept. That's harmless: nothing is recorded under it, and the
  next tap buys once. The comment at `account.ts:778` ("Only a refusal from our server, a 4xx, says the key wasn't bought") could name
  the 503 so nobody "fixes" it into a new id.

## What I checked and found sound

- **M1 inside one pop-up.** `postOnce(path, body, request)` sends the caller's id on both tries (`account.ts:246`). `buyCrateKey`
  marks no status, status 0 (the gate) and 5xx as `lost`, re-reads the coins for those and for a 402, and puts `KEY_LOST_LINE` in place
  of the browser's words. KeyPop keeps the id after `lost` and makes a new one after a 200 or a 4xx (`Shop.tsx:362,367`). The first
  review's probe now fails at its first claim: it expected "Load failed" and got "We couldn't reach the server. Tap Buy to try again."
  `key-buy.test.ts` (3) passes: the retry under the same id charges nothing; a 402 isn't retried and re-reads; a 500 is `lost`. The
  shop.spec addition checks the same thing through the real Worker (3 sends, 1 id, 2 keys, 50 coins).
- **A retry when the coins are now short.** `buyKey` checks `firstLeg` before it plans (`accounts.ts:1730`). A same-id retry after the
  first buy took the last coins answers 200 with the first buy, never a 402. A 402 after a lost answer only happens when the first
  try was never recorded, so it's the truth, and the id is renewed.
- **Double taps while a buy is out.** `sending` blocks a second `buy()`, and Buy and Cancel are disabled while busy. After a 200 the
  buttons become Go to Crates / Done, so a late second tap can't buy.
- **The coins shown.** Lost and 402 re-read `/api/me`. Within the pop-up a failed re-read leaves an old count, but Buy is then the
  same buy (D1 covers the close path). A re-read that lands after a quick retry shows the same post-buy state, because the retry
  charges nothing.
- **S1.** The decision note is retitled and says bought coins pay once packs sell; "earned coins only" holds only while
  `PAYMENTS.live` is off.
- **S2.** Refunds: "Crate keys can't be returned." is its own sentence, pinned in `handbook.test.ts:204`.
- **S3.** `/api/shop/key` is in `guest-limits.test.ts`'s `locked` list (guest → 403 `GUEST_LINES.shop`) and in `kill-switches.test.ts:147`
  (`PAUSE_SHOP` → 503 `pausedLine("shop")`). Both suites and `handbook`/`key-buy` pass at 1dedf211 (31 + 30 tests).
- **N3.** `shop.md`'s "The day's coins" now lists crate keys.
- **Writing.** `KEY_LOST_LINE` is two whole, plain sentences. The new area-page lines are 2, and the note stays within its limit.

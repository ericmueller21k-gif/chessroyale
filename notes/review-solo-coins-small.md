# Review: #1255, solo games earn up to 30 coins a day (branch `claude/solo-coins-small`, head 9bbd3ee8)

Independent review, read-only, full lane (coins and wallets). Dec 5, 2026.

## Verdict: merge. No blocking or major findings.

The cap holds. I found nothing that pays more than before outside the new 30, and the strip and card do what Eric asked in all 8 key
sizes. Six minor items and nits are below. None changes money. N1 and N2 are worth fixing in this PR because they're quick; the rest can
go in a follow-up or be left as they are.

## What I ran (PR head, this container)

- `npm run typecheck`: passes.
- Unit tests: core `play-coins`, `xp`; server `play-coins`, `rewards`, `match-end-save`, `coin-boost`, `streak`. 135 passed. App
  `handbook.test.ts`: 30 passed.
- e2e on phone: `xp.spec.ts` and `xp-rewards.spec.ts`, 16 passed (7.9 min). This container's Playwright pin wants headless shell 1194, so
  I pointed `PLAYWRIGHT_BROWSERS_PATH` at the installed 1243 build. That's a local workaround only and doesn't affect CI.
- I looked through the stills (`notes/assets/solo-coins/`): A paid, B earned, C card, and the close-ups.

## The cap: checked, holds

- **The server guard** (`server/play-coins.ts` `coinOps`, the `p.soloPay` branch): `daySum('play-solo') + ? <= 30` sits in the same
  statement as the leg, with the parameter order right (account, day, end, amount, cap, then the time op when `p.solo`). D1 runs
  statements one at a time, so two games landing together can't both pass. The new server test (eight device games at once, `Promise.all`)
  pays exactly 30.
- **Retries** (`settleCoins`): a refused op is worked out again from the ledger as it stands, with `min(rule, 30 − solo)`, so a race costs
  at most the coins that were left. `loose` doesn't affect the solo op, which is correct: the cap stays strict on every try.
- **Replays**: the op id stays `coins:<game>:<ledger id>`, keyed, so it pays once. On a replay `paid.play` is read back, so the screen
  shows the same number. The rewards test "a game the server's replay takes" covers this (0 → 30).
- **Day rollover**: the device's `now` is the server's clock (`/api/results`), and a room's is its own save time. The `created_at` window
  is `[xpDayStart, +24h)`. The server test covers the next XP day paying again.
- **Kinds mixed**: `device`, `party`, `alone`, `room` and `tower` all write reason `play-solo`, so they share one sum. Covered (18 + 12 +
  0).
- **Fair-play hold**: `gameCoins` checks `g.held` before the solo branch, so a held game gets `none: "held"`. Covered in core.
- **Not signed in**: `gameXp`'s `guest` (with `signedInOnly`) sets `g.none`, so no coins. In production `signInRequired` is true, which
  means guests can't farm the 30.
- **The XP solo minutes cap** (120 a day) is wider than the coin cap (about 17 minutes of device play reaches 30), so on device games the
  coin cap is the one that bites. When the time op paid 0, `paidMinutes` is 0, so play is 0 and no op goes in.

## Nothing else pays more: checked

- **Coin boost**: `grantXp` skips `settleBoost` when `settled.soloPay`, so no extra coins and no boost minutes spent. A held game (its
  `none` set) is skipped too.
- **The day's 300 and the bonus**: separate reason, and `coinDayOf`'s `play` still sums only `play`. The solo branch returns before any
  bonus op. A room game after the solo 30 still pays its full 54 + 15 (test).
- **Levels and streak prizes**: `levelsWait` is still keyed on `game.soloPay`, not on whether coins were paid, so a solo game that pays
  coins still leaves its levels and streak prize waiting.
- **Boss tokens**: `boss-tokens.ts` keeps `SOLO_PAY.tokensPerDay satisfies 0`, and the room's `!soloPayRoom(rec)` guard is unchanged.
- **Crates, keys, quests**: no quest counts coins. The first daily key and the Welcome Crate are unchanged. The only other reader of coin
  reasons is the daily mint log (`ledger.ts coinsDay`), which groups by reason, so `play-solo` shows up there on its own line. That's
  good for watching a farm.

## Findings

### N1 (minor, words): an old result's (i) card contradicts its line

Where: `core/play-coins.ts` `coinStripView` (the `reason` branch adds `info` for a SoloPay kind) together with `soloCoinInfo`.

A result row saved between Dec 3 and Dec 5 has `none: "device"`, and so does any game while `coinsPerDay` is 0. Reopened with
`GET /api/xp?game=`, its strip says "Games on your device don't earn coins." But its (i) card is built from the live setting (30), so it
says "...so solo games pay just a few coins a day." The two contradict each other on the same screen.

Fix: when the view comes from a `none` reason, open the card in its "don't earn coins" form. For example, carry `info: { kind, pays:
false }`, or pass `{ coinsPerDay: 0 }` to `soloCoinInfo` for that case. Add one core test.

### N2 (minor, docs and comments): "no coins" left in the server's comments

Where: `server/xp.ts:29`, `server/api.ts:1168` and `:1210`, `server/lobby-do.ts:970` and `:1021`. Each still says SOLO_PAY games pay no
coins. Fix: one phrase each ("coins only from the day's SOLO_PAY.coinsPerDay").

### N3 (minor, docs): "a day at most" maxima leave out the new 30

Where: `docs/internal/handbook.md` (from `faq-content.ts:1351`: "at most … **600 coins a day** in all") and `docs/areas/accounts.md:156`
("600 a day at most"). The solo 30 is apart from both, so the true most is now 630, plus any boost.

Fix: "… in all from these games; games on one device's word add up to 30 more". `shop.md` already says this.

### N4 (nit, Eric's words): the game that uses up the 30 shows the "earn up to" line

Where: `coinStripView`, the `c.play > 0` branch. Take a second boss game that pays the last 8. Its strip says "+8 · Solo games earn up to
30 coins a day." Only the next game says "You've earned today's 30 coins from solo games." Eric's "after that, it can just say you've
reached your maximum" is met, one game late, so this is the director's call.

If changed: when `play > 0` and `today.solo >= coinsPerDay`, show the `full` line in the parts' place, with the same box and nothing
moving.

### N5 (nit, writing.md): "No coins this game." is a fragment, and its (i) blames the allowance

Where: `coinStripView`, the last solo branch. It's reached when a solo-pay game pays 0 while the day isn't full: under one counted minute,
or XP's solo minutes used up while daily XP still came in.

Rare, but the line breaks writing.md (it isn't a whole sentence), and its card's reason (the 30 a day) isn't the real one. Fix: a whole
sentence such as "This game was too short to earn coins.", or no (i) in this branch.

### N6 (nit, words): a room's "full" line says "from games like this"

Where: `SOLO_COIN_LINES` for `party`, `alone`, `room` and `tower`. If device games used up the 30, a party game's strip says "You've
earned today's 30 coins from games like this." That isn't accurate, although its card does explain the sharing. Optional: "…from solo
games and games like this."

## The strip and the card (stills and code)

- The words match the rules for every kind. Device: "Solo games earn up to 30 coins a day." / "You've earned today's 30 coins from solo
  games." The room kinds have their own lines. The card's sentence matches Eric's ask (real money, can't be checked, a few coins). "Solo"
  rather than "offline" is right and is recorded in the decision note.
- Greyed once used: `es-cs-off` (grayscale + 0.6). The (i) stays white inside the strip, and the card is portaled to `body`, so it isn't
  greyed or clipped.
- Every key size (A, B, C sheets): the strip keeps the XP box's width and height in all 8. The line wraps to two lines at the phone
  widths and fits. The card is the ordinary `fd-sheet su-card`, not the blue window, and is centered in every cell. The e2e test checks
  that the strip's bounding box is unchanged after the card opens and closes, which guards "nothing shifts".
- The tap area is the whole strip (the `::after` over it). A tap there opens the card and doesn't skip the end-screen run. That's
  decision 6, and fine, though it does mean a tap on the strip no longer skips the run.

## Handbook and area pages vs the code

- The player Handbook (`content.ts` XP section) matches: up to 30 a day, shared, no boss tokens, levels wait for "a game that earns full
  coins, like a 50 v 50 or a 1 v 1". The Crates line "Boss battles that earn full coins can also give you boss tokens" matches the token
  rule.
- The internal handbook's Coins section and `accounts.md`, `bosses.md`, `battle-tower.md`, `payments.md` and `shop.md` match the code:
  the reason, the op, the guard, no boost, separate from the 300. The exceptions are the maxima in N3.
- The changed checks are listed in the PR body (old → new). I agree that none of them guards an `eric.md` rule, and no check was removed.

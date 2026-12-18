# Review: PR #1500, the Claus Crate (full lane, Dec 18)

Head reviewed: `c5f9c2c3` (branch `claude/claus-crate`, up to date with `origin/main`). Fresh, read-only reviewer.

**Verdict: no blocking findings.** The once-per-account grant, the odds, the keyless open and the trade lock are all correct. There are
three should-fix findings (one of them is the director's "Not tradeable" question) and six nits. One merge note: this PR conflicts with
#1495 (Spring Crate), and the two PRs add two different `only` fields.

## What I ran

- `npm run typecheck`: exit 0.
- Unit tests, from the root config, in three runs: 14 files and 339 tests (server `trades` ran twice), all passing:
  - core: `crates`, `trades`, `bonus-crate`
  - server: `claus-crate`, `welcome`, `ledger`, `mythic-crate`, `rewards`, `bonus-crate`, `trades`
  - app: `internal-handbook`, `hunchess-rides`, `ride-sound`, `town-rides`
- `npm run handbook:internal`: it rewrote `docs/internal/handbook.md` with no change (I restored the file), so the generated handbook is
  current. It just has no Claus Crate in it (N3).
- CI on the head: `unit`, `chess` and the e2e `plan` were still queued. I ran no e2e here.

## What I checked and found right

**1. Once per account, ever** (`locker.ts:328`, `ledger.ts:150`)

- The grant is one ledger op keyed `claus-crate:<ledger id>`. Its only leg is the `series_crates` +1, which is guarded by the op's nonce,
  all in one batch. So the crate row and the ledger row land together or not at all. A retry, a second win or a call with another
  `matchId` hits `ON CONFLICT (op_id, leg) DO NOTHING`, and its balance write is skipped.
- No other op uses the `claus-crate:` prefix.
- Account merges: since Dec 14 nothing moves between accounts (`accounts.ts:1020`, `2026-12-14-guest-merge-deleted.md`). Linking Google
  or an email keeps the same user id, so it keeps the same ledger id.
- Deleting an account drops its ledger id together with its users row (`eraseMoves`). A later sign-up is a new account, which is by
  design.
- No refund or rollback path touches series crates. Coin take-backs touch only coins and purchases.
- An admin's "+5 crates" (`grantTestItems`, `boss-tokens.ts:388`) uses its own `grant:` key. It neither blocks nor counts as the prize
  (tested).

**2. Odds and pools**

- `fischerOdds(CLAUS_CRATE)` gives: tube 35, cane 35, Fire & Ice Crown 10, Candy Cane Sled 10, sleigh 10. That sums to 100 and matches
  Eric's 10/20/70.
- `rollCrate` gives the sled ordinary colors, because the Claus Crate has no `ride`.
- The sleigh (`ItemDef.only`) is kept out of every other pool:
  - `HUNCHESS_RIDES` and `cupChestRides` filter `only`.
  - `MYTHIC_CRATE.items` and `forgeCrateItems` draw only from `CRATES`, and `claus-1` isn't in `CRATES`.
  - So the bonus pool, the Shop cards, the bundle and `cardCrate` (which maps server-side settings) can't give it either.
- The keyless open can't open any other crate:
  - `crate.keyless` comes from `crateDef(id)`, and only `CLAUS_CRATE` sets it.
  - `take` is always that same crate's id (or its `bonus:` form, which can't exist for `claus-1`).
  - A forced bonus (test switches only) is checked against `bonusPool`.
  - Existing tests still show that Winter and Mythic crates are refused without a key (`rewards.test.ts:266`, `mythic-crate.test.ts:25`,
    `accounts.test.ts:691`).
- The bonus roll works as on any series crate: it's 25%, and a series bonus comes with its key.

**3. Never shown unowned, never sold**

- The crate appears only in `heldSeries`. It isn't in More crates, whether "Show unowned" is ticked or not.
- It's on no Shop card, in no bundle and never a `RewardBox` grant.
- A crate page is reached only through its row or the device's own unseen-opening resume. There's no URL into it.
- The guard test "Show unowned (Dec 2)" is unchanged.

**4. Trades**

- Every server trade path asks `copyTradeableAt`, and it returns null for `items.crate = 'claus-1'`:
  - `checkCopies` on every offer, change and accept (`trades.ts:385`)
  - `tradeHolds`
  - `tradeableOf`
- Trades are the only write that moves `items.user_id` (`ledger.ts:659`). Forging only sets `forged_at`, so `crate` never changes.

**5. Tests**

- The race test runs on node:sqlite, where each batch is one synchronous transaction. `Promise.all` interleaves the 12 calls at their
  awaits: the ledger id is created in a race, then the batches run one after another. That matches D1, where each batch is a transaction
  and writes are serialized. Ten of the twelve calls go down the "op already there" path, so the test proves what it claims.
- The test does not cover a batch that committed but whose response was lost (S3).

## Findings

### S1 (should-fix). "Not tradeable" appears nowhere for the Claus Crate or its items

This answers the director's question.

**Where it shows today:**
- The Welcome Crate: its row, its page and its reveal (`Crates.tsx:476`, `:1035`, `:1703` through `hc`).
- The Forge Crate's copy: its reveal only (`Crates.tsx:1703` through `forge`).

**Where it's missing:** the Claus Crate's row (`SeriesCrateRow`, `Crates.tsx:373`), its page (`CratePage`, around `:887`) and its
reveal. `CrateOpening` passes no flag to `RevealDetails` and `Reveal` (`:1522`, `:1537`), so `(hc || forge)` is false.

**Failure scenario:** a player opens Santa's Sleigh, and nothing on the row, page or reveal says it never trades. Later the trade window
greys it out with "This item can't be traded."

**Fix:** add a core helper, `neverTrades(crate) = NEVER_CRATES.includes(crate) || TRADES.lockedCrates.includes(crate)`. Use it in
`SeriesCrateRow` and `CratePage`, and pass it to the reveal as `forge` is passed today. Then any later entry in `lockedCrates` gets the
words with no new code.

The locker cell shows the words only on HunChess rides (`:1877`), and Forge copies don't get them there either. So the locker is
consistent as it is.

### S2 (should-fix). Eric's rules file doesn't record the widened "Show unowned" exception

**The situation:** "Nothing hidden" says a crate shows greyed until it applies. Its named exception (`docs/rules/eric.md:21`) lets More
crates hide unowned crates while the box is unticked. The Claus Crate is hidden even with the box ticked. Eric asked for that on Dec 17
("it won't show up in like your unowned crates"), so it's allowed. But CLAUDE.md says each of Eric's standing rules is in `eric.md` with
the test that guards it, and the PR doesn't touch `eric.md`.

**Failure scenario:** a later "nothing hidden" pass reads `eric.md`, finds no exception, and lists the Claus Crate under "Show unowned".

**Fix:** add one line under that exception: Eric, Dec 17, the Claus Crate is never listed unless it's held. Its guard is
`e2e/shop.spec.ts` "the Claus Crate (Dec 17)".

### S3 (should-fix, low; it's the contract the wiring PR will use). `{ granted }` can't tell a lost response from an earlier win

**The code:** `locker.ts:337` answers `granted: done === "applied"`.

**Failure scenario:** D1 commits the grant's batch, but the call throws: a network error after the commit, or the Worker is evicted
before it answers. The dungeon retries the same win. The retry gets `"replay"`, so `{ granted: false }`. The player who just beat Santa
is shown "already won" or no prize, although this win is the one that granted the crate.

Nothing is duplicated, and the crate is in the inventory, so only the message is wrong.

**Fix:** on `"replay"`, read the op's first leg and answer `granted: true` when its `source_id` is this `matchId`. Or answer
`{ granted, from: source_id }`. Add a test that calls the same `matchId` twice and expects the same answer both times.

### N1 (nit). "Open another" stays greyed for the Claus Crate with no keys

`Crates.tsx:1344`: `more = held > 0 && (isBossCrate(crate) || keys > 0)` ignores `keyless`. Only an admin with "+5 crates" can hold two,
and a player holds at most one, so only admin testing meets it. Add `|| !!crate.keyless`.

### N2 (nit). The Claus Crate's row doesn't say it needs no key

The row reads "You have 1 · 5 items" next to a "Keys 0" stat. The Forge Crate's row says "You have 1 · No key needed"
(`Crates.tsx:1097`). Saying "No key needed" for a `keyless` crate would match it. The page's "▶ Open" (no "· 1 key") is right.

### N3 (nit, docs). The internal handbook has no Claus Crate

CLAUDE.md says `docs/internal/handbook.md` carries every rule and every number from the settings, which would include
`CLAUS_CRATE_ODDS`, the keyless open and the once-per-account grant. The generator (`packages/app/internal/faq-content.ts`, which
already has the Mythic and Forge Crates' paragraphs) needs a Claus paragraph. The players' Handbook leaving it out is right: it's a
secret.

### N4 (nit, for the wiring PR). Guests

A guest row is an account, so a guest who beats Santa gets the crate. Since Dec 14, a guest's new email or Google id makes a new account,
so that crate stays behind on the guest. The new account can then win another one. The items never trade, so nothing gets pooled. The
Holiday Dungeon PR should still decide whether a guest's win grants the crate, for example by asking the player to sign in first, and
say so in its decision note.

### N5 (nit). The bonus crate does trade

The decision note says "a farm of accounts can't pool them". That holds for the Claus Crate's own items. The opening's 25% bonus (a
series crate with its key, or a boss crate) gives tradeable items, as every opening's bonus does. That matches the call "it still rolls
the bonus crate", and a farm earns daily crates anyway. One sentence in the note would make it exact.

### N6 (nit, merge note). It conflicts with #1495 (Spring Crate), which adds a second `only`

- `git merge-tree` reports conflicts in `core/crates.ts`, `app/screens/Crates.tsx` and `app/components/RewardBox.tsx`. Both PRs add a
  `CrateLook` and the art maps keyed by it.
- #1495 adds `CrateDef.only?: true`, meaning "this crate's items stay out of the Mythic Crate". This PR adds `ItemDef.only?: string`,
  meaning "this item comes from one crate". Different interfaces, so the typecheck stays green, but `c.only` and `d.only` would mean
  different things.
- Whichever PR merges second should rename one of them (for example `ItemDef.onlyFrom` or `CrateDef.exclusive`), keep every
  `Record<CrateLook, …>` complete, and re-run core `crates.test.ts`. Its "every item in exactly one crate" line and its `CRATES` id list
  are edited by both PRs.

## Not findings (checked)

- `TRADES.lockedCrates` is a setting, so it can be changed. Core's test pins `claus-1` in it, which is enough.
- `opensWithKey("claus-1")` is false, but no pool contains `claus-1`, so a bonus never carries it.
- The admin grant select lists the Claus Crate. Crates opened from that grant are ordinary stored copies, and they're locked anyway.

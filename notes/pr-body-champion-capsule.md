# Welcome Champion Capsule: one free random champion per account

Eric, Dec 21: a free random champion, never tradeable, beside the first Welcome Crate. Includes `claude/champion-shop`, `claude/champion-tab` and
`claude/champion-reveal`, so it lands after them. Its switch is `WELCOME_GIFT.championCapsule`. **Nobody gets or sees one yet:** `SHOP.champions.roll` is
empty until the director names the champions.

**Server**
- New table `champion_capsules`: one row per account, given on `/api/me` (accounts from before too). Guests, bots and residents never get one.
- `POST /api/shop/capsule` opens it once, from level 5, with the shop's own roll and odds, in one ledger op. Two tabs or a retry get the same
  champion. He's `no_trade`, and no champion trades for now (core `championTradeable`; a test holds it). It rests while the shop does, and opens in Belgium.
- `POST /api/shop/capsule/shown`: the opening was watched to its end. The table is in the account's download and its deletion.

**Player-visible changes** (once champions are on sale)
- A card at the top of the Champions tab: greyed with your level below level 5, then "Open". Its window says the champion can never be traded.
- The champion's reveal, with "Not tradeable" under the chance. Left early, the card stays and replays the same champion. After Done it goes.
- The first Welcome Crate's notice names both gifts. The Handbook names the capsule and that its champion never trades.

**Calls:** two taps to open, so the never-trade line is read first; guests see no card. The walkthrough's last slide is unchanged.

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `server/test/ledger.test.ts`: `champion_capsules` joins the balance tables; `champion-capsule.ts` may write `shown_at` alone. An
  exception now names its column (`welcome.ts`, `scoresheets.ts`: `seen_at`).
- `server/test/account-data.test.ts`: the pinned columns gain `champion_capsules`. `app/test/handbook.test.ts`: gains the capsule's line.
- New: `server/test/champion-capsule.test.ts` (14) and `e2e/champion-capsule.spec.ts` (2, phone and desktop).

**Run locally:** typecheck, build, the unit tests above, the trades, welcome and round-trip tests, and the capsule, opening, Champions tab and Welcome
Crate specs. Every key size, light and dark: `stills/champion-capsule`.

Full lane: `full-e2e`, an independent review and a delta review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrpXu9XCDQUn3tNfoD

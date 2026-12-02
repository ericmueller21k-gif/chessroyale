# Payments PR 7: the coin screen, packs, the heads-up, the profile line, the Purchases page (Opus, high; targeted lane, money UI)

The design: `docs/decisions/2026-11-17-payments-design.md` (table 13, PR 7: "The coin screen, packs, first-purchase pop-up, profile line,
Purchases page (against a fake Stripe)"), `docs/areas/payments.md` (PRs 5 and 6 built: storage, who may buy, `GET /api/buy`,
`POST /api/buy/band`), `notes/briefs/payments-answers.md` (Eric's answers; branch `claude/director-notes`), `docs/drafts/payments/`.
Read `CLAUDE.md`, `docs/rules/writing.md`, `.claude/LESSONS.md`, `docs/areas/shop.md`. Branch `claude/payments-pr7` from origin/main.
Stripe isn't wired (PR 8, needs test keys): the Buy goes to a fake checkout behind one function PR 8 replaces.

**Build what table 13 lists, plus Eric's additions of Dec 2:**
- **A one-time heads-up** when a player first opens Buy coins, with a "Don't show this again" box (stored on the account; the box ticked
  means never again): "Heads up: everything in HunChess can be earned by playing. Buying coins only gets you there faster, and it helps
  pay for running the game." Buttons: Continue, Not now.
- **The coin screen's notes** (plain, `docs/rules/writing.md`; the director's draft, keep it this short): "Everything in HunChess can be
  earned by playing. Coins and items are cosmetic and have no cash value. Please don't spend money you can't afford to lose. Every
  purchase helps pay for running HunChess, and we appreciate it." Then **Refunds:** "Coins you haven't spent can be refunded within 14
  days from your profile, no questions asked. You can also return up to 2 items you bought with coins for your coins back." And
  **Something wrong with a payment?** "Email support@hunchess.com with your order number and we'll make it right. Please ask us before
  filing a chargeback with your bank: each one costs us a fee, and we'll refund you faster anyway." (PR 9 builds the refunds and the
  returns; here the words and where they sit; the order number is the purchase's ledger reference shown on the Purchases page.)
- The rest as designed: packs with each pack's greyed line from `GET /api/buy`, "or about N games of play" under each, "Play to earn"
  first, the age question when `askBand`, the first-purchase pop-up (refundable coins live on your profile), the profile's
  "Total coins N · Refundable N", the Purchases page (each purchase with its order number, date, price, coins, status).
- Light and dark, phone and computer, nothing hidden or shifting (greyed, never removed).
Prove it: unit tests for the screen's logic, one e2e spec section (heads-up once, never again when ticked, packs greyed per line, the fake
checkout, the profile line), typecheck. Stills for Eric (phone and computer: the heads-up, the coin screen, the Purchases page) on an
orphan branch `stills/payments-pr7`. Decision note (< 200 words). Push; PR body to `notes/pr-body.md`. Don't open PRs or wait on CI.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.

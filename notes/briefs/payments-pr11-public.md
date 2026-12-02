# Payments PR 11: the public pages (terms, refunds, prices, contact) in the Handbook. Opus, high (docs that must match the code exactly;
# legal text; light-to-targeted lane). About 1.5 h

Branch `claude/payments-pr11` from main. Read CLAUDE.md, `docs/areas/payments.md`, `docs/decisions/2026-11-17-payments-design.md` (sections on
refunds, chargebacks, holds, closing, who may buy, prices, section 12), `docs/decisions/2026-11-30-legal-calls.md` (the legal calls are ours:
decide, write down the reasoning, never "a lawyer's call"), `docs/decisions/2026-12-01-handbook.md` (the legal pages now live in the HunChess
Handbook: `packages/app/src/screens/Legal.tsx`, `src/handbook/content.ts`; /privacy and /terms open the Handbook at them), and the drafts
in `docs/drafts/payments/` (written Nov 26, before PRs 5-10 changed things: check every line against the code and settings now on main).
Build:
- **The terms** gain the purchases part (coins are a license, no cash value, who may buy: bands, the $50 month, one session; the hold
  after the 3rd refund or chargeback, "Purchasing isn't available on this account", no reason given; chargebacks never countered, the 1st
  a warning, the 2nd closes the account; closed = sign-in refused, data kept 90 days for a Reopen, then erased; Quebec and other places'
  consumer law where the design flags it: make the call and write why).
- **A refund policy** section (14 days, unspent bought coins back, opened items stay "as a thanks", the comment box, the hold) and
  **prices** (read from `PAYMENTS`/`SHOP` in settings.ts, never typed) and **contact** (SUPPORT_EMAIL; what to include). Routes
  `/refunds`, `/prices`, `/contact` open the Handbook at them, as /privacy and /terms do. The privacy section gains purchase data
  (what's kept, how long, the kept anonymous sales rows, download and delete) if not already there: match the code exactly.
- Every number from settings.ts. While `PAYMENTS.live` is off, the sections can still show (they describe the rules); say "when
  purchases open" where it matters. Nothing hidden (Eric's rule): no greyed-out legal text, just plain sections.
- Eric's-only blanks (PO box, phone) stay as the existing `<Blank>`; never put his home address or cell anywhere (public repo).
- Delete `docs/drafts/payments/` once its content lives in the Handbook (note in the decision file).
- Tests: the Handbook's unit test covers the new sections and that each number matches settings; one e2e check in the Handbook's
  existing spec that /refunds, /prices and /contact open at their sections. Update `docs/areas/payments.md` (PR 11 done) and the
  internal handbook if it repeats these (`npm run handbook:internal`). Decision note `docs/decisions/2026-12-02-payments-public-pages.md`
  (each legal call, five lines each).
- One still per platform (phone, computer) of the refund policy section, on `stills/payments-pr11` (never docs/).
Push at each real step; `notes/pr-body.md` (what changed, player-visible, checks changed old → new, lane: targeted), four-line report.
Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.

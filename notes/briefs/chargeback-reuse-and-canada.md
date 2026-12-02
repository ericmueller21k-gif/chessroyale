# Two small Eric calls (Dec 2 morning): a closed account's email can't buy again; no Canada/Quebec extras. Opus, high. About 1 h

Branch `claude/eric-dec2-calls` from main. Read CLAUDE.md, `docs/areas/payments.md`, `docs/decisions/2026-12-02-closed-accounts*.md`,
`docs/decisions/2026-12-02-payments-public-pages.md`, `packages/app/src/screens/Legal.tsx`.
1. **An account closed for two chargebacks can't buy again under the same email** (Eric: "that sounds like a real issue ... just make it a
   simple solution"). Simplest that works: when a closed account is erased (the 90-day erase and an admin's Erase), keep a salted hash of
   its verified email (and Google id if any) in one small table or the existing kept-identities mechanism (`fairplay_identities`'s pattern;
   reuse it if it fits), and `buyStatus` treats a new account with a matching hash as closed for buying ("Purchasing isn't available on this
   account.", no reason, as the hold). Nothing else changes for that account (it can play). Privacy page: one line (kept only to stop
   chargeback abuse; a hash, not the email). Tests: erased closed account's email signs up again → can't buy; another email → can.
   Full lane bits: a new table or columns: pin the columns, schema test.
2. **No Canada/Quebec extras** (Eric: no postal address or phone on Contact, no Quebec French requirement before launch; "they can send a
   request after the game's live"). Remove the Contact section's postal-address and phone blanks (email only), drop "Quebec: coin packs
   aren't sold there until ..." and "the postal address and phone in Contact" from the before-purchases lists (Legal.tsx's admin note,
   payments.md open items, the PR 11 decision note: add a dated line, don't rewrite history), and keep the terms' "United States or Canada".
   Decision note `docs/decisions/2026-12-02-canada-later.md` (Eric's words, three lines). Leave the DMCA agent's PO box as it is.
Typecheck + the touched tests (payments, purchases, account-data, closed-accounts, handbook). Push at each real step; `notes/pr-body.md`
(lane: full, for the stored hash; checks changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with
`Claude-Session: <your session URL>`. American English.

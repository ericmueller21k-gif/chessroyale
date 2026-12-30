# What Eric has done and set up (read at every session start)

One list of the accounts, sign-ups, filings and settings Eric has done, so a restart or a summary never asks him for
something he already did (Dec 4: the director asked him to get an EIN he got on Dec 1; it was said in chat and never
written here). **Rule: when Eric says he did, got, bought, filed or set something, update this file in the same turn,
before replying.** No secret values, account numbers, his home or parents' address or his cell phone here (the repo is public).

## Done
- **HunChess LLC**: approved Nov 30, 2026 (Illinois SOS, file 19064328). Address on file is his parents' house (not here).
- **EIN**: Eric has it (Dec 1, 2026). The number isn't kept here. Dec 4 ~17:05: Eric thinks he lost the number. He never sent the digits in chat (Dec 1 log: "got my EIN number" only).
  Recovery given: the CP 575 PDF from the online application (Downloads), the mailed CP 575 if he picked mail, or the IRS Business &
  Specialty Tax Line (800-829-4933) for the number and a 147C letter. Never store the number here.
- **DMCA designated agent**: filed Dec 1, DMCA-1087979, with his personal address and cell for now.
- **Domain**: hunchess.com on Cloudflare; the game sits behind Cloudflare Access (Zero Trust), Eric only.
- **Email**: hunchess.com mail runs on Microsoft 365 (Exchange Online; MX outlook.com); Resend's records kept for sending codes.
- **Stripe**: account made; TEST key `STRIPE_SECRET_KEY` (sk_test_) saved as a Worker secret Nov 25. Not activated.
- **Discord alerts**: `ALERT_WEBHOOK` set Nov 30 (health view: "posting to Discord").
- **Uptime check** (Dec 4): repo Actions secrets `UPTIME_WEBHOOK`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`
  (claude-token-2's secret rotated Dec 4; this environment's `CF_ACCESS_CLIENT_SECRET2` updated by Eric).
- **Private repo `hunchessclaudetext`** (Dec 4): the director's word-for-word conversation log (see RULES.md).
- **GitHub Pro**: since Nov 9, with $0 "usage blocked" budgets on every product.
- **Cloudflare token**: claude_cf_token has Containers Edit (Nov 25).

## Still his (as of Dec 4)
- PO box and a Google Voice number, then amend the DMCA agent ($6) and give them to us for the Contact page.
- Business bank account (needs the EIN: he has it). Dec 2 he asked about opening it at Chase with the EIN. Dec 13: Eric says he never finished opening it. Needed only for live payouts (Stripe activation), not for test payments.
- Stripe for the LLC: business details (LLC, HunChess LLC, EIN, street address), payout bank, descriptor HUNCHESS.COM,
  the in-game-currency answer (Stripe Tax stays OFF: decided Dec 25, docs/decisions/2026-12-25-sales-tax.md). Then a live $1.99 buy and refund on his phone before `PAYMENTS.live`.
- Cloudflare Access Bypass app for /terms, /privacy, /refunds, /prices, /contact, /api/stripe/webhook (all still behind
  the login on Dec 4).
- support@hunchess.com as an alias or shared mailbox in Microsoft 365 (unconfirmed).
- Cloudflare Notifications: the usage-based billing alert.

- Dec 13: Eric added the Stripe test-mode webhook (event destination, 7 events, snapshot payloads) to https://hunchess.com/api/stripe/webhook, saved STRIPE_WEBHOOK_SECRET as a Worker secret, and made the Access app "Stripe webhook" (Bypass, Everyone) for that path. Checked: an unsigned POST gets our 400 "Bad signature"; the rest of the site still asks for login.
- Dec 13: in the Stripe sandbox Google Pay was off by default; Eric turned it on (Link to be turned off). Go-live list: set the live account's payment methods the same (Google Pay and Apple Pay on, Link off, the rest off).
- Dec 25: his remaining steps are on the doc "Opening HunChess: your steps" (id in STATUS). Checked live: Discord alerts on, webhook answers "Bad signature" to an unsigned POST, legal pages still behind Access. Test payments Dec 13 UTC (one refunded by itself, one credited).
- Dec 25: the letter to Illinois's Department of Revenue (is sales tax due on coins?) is drafted for him to fill in and send (doc id in STATUS). Not sent yet.
- Dec 25: the LLC isn't in Chicago's city limits (Eric), so its amusement tax needs nothing at the opening.
- Dec 25 (18:07Z): Eric says he did his setup page's first two steps the night before, top to bottom: `PASSWORD_KEY` ("I think") and Turnstile
  (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`). Checked on the live site 18:14Z: `PASSWORD_KEY` works
  (passwords on). **Turnstile is NOT on**: the site turns it on only with both keys, so at least one is missing, misnamed or not deployed.
  Next is his third, the spending alerts: not done, nor anything below it.

## Left for later on purpose (Eric, Dec 25: "I just don't want to worry about inserting this here")
The pages must show no blank for these. Don't ask him about them again until the "when" comes.
- **HunChess LLC's postal address (a P.O. box).** Goes in two places in `packages/app/src/screens/Legal.tsx`: the privacy policy's "Who we
  are", after "an Illinois limited liability company", and the terms' "Copyright", after "Attn: Copyright Agent". When: before the first
  news or offers email (US and Canadian law ask for an address in those), and with the copyright agent's details below.
- **The copyright agent's P.O. box and phone**, on the site and in the US Copyright Office's directory (an amendment, $6). When: before
  leaning on the DMCA's protection against claims over what players draw, best once strangers are playing.
- **Contact's postal address and phone** (some Canadian provinces' online sale rules): dropped before launch, Dec 2.
- Dec 25 (19:16Z): **Turnstile is ON** on the live site. Eric had first pasted the names as the values (our page never said Cloudflare makes the two codes;
  it does now). Both are saved as Secrets, which works. Ticked. Still to prove: one real sign-up or emailed code getting through.
- Dec 27, 05:30Z: his setup page has these ticked by him: spending alerts, support@ test email, business bank account, Stripe activated, the public pages' Bypass, the live webhook, the last test payment. NOT ticked: Stripe's live-mode settings, the live keys.
  Checked from here: the test payment is in the records (Dec 25 06:30Z, test mode, paid, 6,550 coins). The public pages are NOT open: /terms, /privacy, /refunds, /prices and /contact still send a visitor to the Access sign-in (302), so the Bypass app isn't working. The webhook path is open. The rest can't be seen from here.
  Before the live keys go in: clear the test sales first (he tells me).

- **Dec 29:** Eric said yes to pictures 1 to 4 (lettering, held items on rides, town map names, ban screen code): ticked. Picture 5 (wide columns): not now. The five public pages still ask for a sign-in (checked Dec 29).
- **Dec 29 (~16:00Z), CORRECTION from Eric:** the business bank account is NOT open, and nothing is done on Stripe's live side ("All I've done is the Stripe payments on the dev"):
  no activation, no live webhook, no live keys. The Dec 27 ticks for those were wrong. The setup page (rev 43) lists them as to do. He wants to be walked
  through **one small step at a time** (he gets overwhelmed): give one step, wait for his answer, then the next. Order: (1) Cloudflare Bypass for the five
  public pages, (2) Stripe activation, payouts set to manual so money waits in the Stripe balance (US limit in Stripe's docs: 2 years, written for
  platforms), (3) live payment methods and receipts, (4) live webhook, (5) bank account when ready, then opening day's own steps. UptimeRobot only works once
  the site is open. Stripe's help pages: an LLC's bank account in the company's name; one page also allows the representative's name for a single-member LLC.
- **Dec 29, tested on a build:** the five public pages need `assets/*` public too (with only the five paths, each shows "Couldn't load the game."), and `fonts/*` for
  the right letters. They turn into /handbook#hb-… and show the game's menu; everything under /api stays behind the login. Cloudflare's way since Dec 9, 2026: on the
  site's own Access app, Destinations → Manage public paths (no second Bypass app). Asked him for a screenshot of the Applications list (step 1).
- **Dec 29, step 2 DONE and checked:** /terms /privacy /refunds /prices /contact answer 200 with no sign-in and show in a plain browser; /assets/* and /fonts/* open; /, /api/*
  and /admin/* still ask for the sign-in (public path overrides on the "hunchess.com" Access app, no Bypass app). **Step 3 asked:** open Stripe's activation and send a
  screenshot of the first page (remind him: no screenshot showing the EIN, SSN or an account number).
- **Dec 29 ~16:21Z: Stripe is ACTIVATED ("Activate Payments" done, live balance page seen).** He entered HunChess LLC and https://hunchess.com (front page is behind the
  sign-in; Stripe wants a page without a password) → next: change the website to https://hunchess.com/prices, and check the public details carry no home address or
  cell phone. Not known yet: whether the form asked for a bank account. Never open "/" to the public early: the sign-in on it is how he and the testers get in.
  After that: payouts to manual, payment methods, receipts, Stripe Tax off, live webhook; live key only on opening day. He needs QUICK answers here: prepare the next step ahead.
- **Dec 29 ~16:23Z, step 5 asked:** Stripe → Settings → Business → Business details: Public details had his home address and cell phone as the customers' support details → clear both,
  support@hunchess.com; descriptor "HUNCHESS LLC" → HUNCHESS.COM; website → https://hunchess.com/prices (the address in the top box stays: Stripe needs the real one).
- **Dec 30 ~15:06Z:** he's doing Stripe's step 5 now. The support-details form won't go without a phone number, and says card statements always show it (receipts only with its switch on: off). Told him: support, privacy and terms addresses = hunchess.com/contact, /privacy, /terms; try leaving the street address blank. **OPENING LIST, new: before the first real sale, swap the support phone for a free Google Voice number.**
- **Dec 30 ~15:09Z, DONE:** support details saved with no street address. Asked whether the descriptor (HUNCHESS.COM) and the website (hunchess.com/prices) are set too; payouts to manual is next.
- **Dec 30 ~15:14Z, DONE (he said):** payouts set to manual; asked in the same message for the descriptor and website, covered by the same "Done". Step 3 asked: live payment methods (cards, Apple Pay, Google Pay on; Link, Klarna, bank payments off). Then receipts, Tax off + description, live webhook.
- He wants the payment in a window over the game (Stripe's embedded Checkout): session_01JuCWRvHWhU1uU15oq5nseZ, `claude/stripe-new-tab`. It will need his publishable key as `STRIPE_PUBLISHABLE_KEY` in Cloudflare (public, not a secret) and maybe the domain registered for Apple Pay.
- **Dec 30 ~15:17Z, DONE:** live payment methods: only Cards, Apple Pay and Google Pay on (he said so). Step 4 asked: email receipts (successful payments, refunds).
- **Dec 30 ~15:25Z, DONE:** step 4, email receipts for successful payments and refunds (he said so). Step 5 asked: product description, Stripe Tax off.
- **Dec 30 ~15:28Z, DONE:** step 5, product description saved with the random cosmetic crates in it; Stripe Tax stays off. Step 6 asked: the live webhook (its signing secret stays in Stripe until opening day).

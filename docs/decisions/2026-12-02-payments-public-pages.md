# Payments PR 11: the public pages (Dec 2, 2026)

The brief (`notes/briefs/payments-pr11-public.md`, branch `claude/director-notes`): the terms gain buying coins; a refund policy, prices
and Contact; /refunds, /prices and /contact open the Handbook at them; the privacy policy gains purchase data; every number from
settings.ts; the legal calls are ours (2026-11-30-legal-calls.md). The Nov 26 drafts in `docs/drafts/payments/` were checked line by line
against main (PRs 5 to 9, and PR 10 where it decides a fact) and are deleted: what they said now lives in the Handbook.

**Where it lives.** Coins and prices and Refunds are Handbook sections (`handbook/content.ts`, read from `PAYMENTS` and `SHOP`, so a
test can pass changed settings); the terms' Buying coins, the privacy policy's Purchases and Contact are in `screens/Legal.tsx` (Contact
is a third legal section, after the terms). The refund policy is part of the terms and says so. Each point is said once and linked from
the other place: who may buy and chargebacks in the terms, the pause in the refund policy.

**What changed from the drafts.** Item returns (2 for the account's life: PR 9); Refund greyed while held, with support still refunding by
email (PR 9); "or about N games of play" (PR 7) for the drafts' hours; the order number as what to send support; no TODOs left.
`PAYMENTS.live` (false) is added: only the Handbook reads it today ("Coin packs aren't on sale yet"), and PR 12 makes it the switch that
opens buying. `PAYMENTS.closed.keepDays` (90) is added word for word as PR 10 adds it, so the two PRs meet in one obvious conflict.

## The legal calls

1. **Chargebacks may close an account, with a carve-out.** The 2nd closes it (Eric: "as long as we're legally allowed"). Quebec's Consumer
   Protection Act (ss. 54.13-54.14) and similar rules let a buyer charge back when the seller doesn't deliver or doesn't refund what it
   owes, and closing an account for using that right would defeat it. So the terms say such a chargeback doesn't count against you, and support
   reopens the account or lifts the pause (PR 10's Reopen and Lift hold). Coins are credited at once and refunds are a tap, so this is rare.
2. **The pause is stated in public, and the screen gives no reason.** The refund policy says a 3rd refund or chargeback pauses buying and
   refunds for 90 days (Eric: refunds "stated clearly"), and that the game then says only "Purchasing isn't available on this account."
   Telling the rule in advance is the fair way to keep a no-reason screen; no law we sell under requires a reason to decline a sale, and
   no refund right is lost because support still refunds by email.
3. **Quebec's French-language rule: coin packs aren't sold there until these pages and the coin screen are in French.** The Charter of
   the French Language (s. 55, since June 2023) requires a contract of adhesion to be given in French first. This narrows Eric's "US +
   Canada", so it needs his OK; until then the terms say what the code does (the US or Canada). If he agrees, PR 12 adds the region
   (`request.cf.regionCode` "QC") to the country line and the terms say "outside Quebec for now". (The free game's terms in French are the
   same question at launch, as the EU and UK call of Nov 30.)
4. **Sales records are kept 7 years after the account is deleted.** Tax law asks for them (the IRS up to 7 years, Canada 6 after the tax
   year); "for good" isn't a period the privacy policy can state. Today the rows stay for good, so the erase must be built before the
   first one turns 7 (2034 at the earliest). The kept row still holds Stripe's payment reference, and the policy says so.
5. **Contact gives a postal address and a phone, still Eric's blanks.** Ontario's and the other provinces' rules for selling online ask
   a seller to give its address and phone before the sale, and Quebec's too. Never Eric's home address or cell (the repo is public).
6. **A copy of the contract.** The provinces also ask for a copy of the sale (within 30 days in Ontario, 15 in Quebec): Stripe's email receipt (turned on in Eric's
   Stripe setup) with the link to the terms does it. On PR 8's list.
7. **What isn't promised.** No reply time but the privacy policy's 30 days; nothing about future price changes; the beta discount isn't in
   Prices (the shop shows it). Prices are before tax and in US dollars everywhere, with the bank's conversion fee mentioned for Canada:
   Canada's drip-pricing rule leaves government taxes out, and the currency must be stated.

Before purchases open (on payments.md's list): the closed account's erase after 90 days (PR 10 leaves it open), Stripe's receipts,
Eric's answer on Quebec, the address and phone, and Cloudflare Access bypasses for /refunds, /prices and /contact (the design's 12.3).

**Dec 2, later (Eric):** calls 3 and 5 are dropped before launch. No Quebec French requirement and no postal address or phone in Contact
(Contact is email only); "they can send a request after the game's live". The terms keep "the United States or Canada".
[2026-12-02-canada-later.md](2026-12-02-canada-later.md).

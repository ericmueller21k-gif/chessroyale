# Item market (and maybe trades): design first, then build behind a switch (Opus xhigh; full lane when built)

## Eric's words (Dec 14, condensed; his whole message is in the director's chat)
"I want to add the most simplified version of item trading, at least have it ready to be switched on." No duplication, no lost
items, "the usual checks". First idea: a friend's name → trade → both accept as is, no last-second swaps. Then: "the best way,
instead of being able to trade between players, might just be... a market, and it could even be another building we add... also a
tab for it on the left for desktop... put your items up with your asking price." "Maybe a one-time email verification when you
want to put your items up... in case somebody does get into your account." Hacked accounts: worst case we re-add items, ban and
delete the other account by hand; "we don't even have a player base yet". "Before release we need some form. Otherwise it doesn't
incentivize people to purchase items." "Look at CSGO... they make a lot of money because they have that marketplace." He hasn't
decided the UI: "I need a lot of help with that, because we want to make sure it's a healthy thing."

## The job: a design for Eric, no code yet
Write docs/decisions/<date>-item-market-design.md (plain, short sections) and one mockup per platform (phone, computer), then report.
Cover, with a recommendation each:
1. Market vs direct trades vs both (recommend one for launch; the other later or never), and where it lives (a town building, the
   side menu on a computer, the phone's way in).
2. Money and law (a legal call is ours: docs/decisions/2026-11-30-legal-calls.md, with the reasoning written down). **Eric, Dec 14,
   after the director first said coins only: "we realistically do need a way for players to cash out big ticket items like other
   games already do, if possible... it's only a problem if we make it one and it can always be reverted."** So design a cash-out,
   as a second phase after the coins market, and find the way it can be done, with the risks stated plainly:
   - The line regulators drew: paid + chance + a prize worth real money = gambling (Valve: Washington State Gambling Commission
     2016 and the skin-gambling suits, though Valve itself never paid cash; the Netherlands' 2018 ruling on transferable items,
     partly overturned for FIFA in 2022; Belgium bans paid loot boxes outright). Our paid crates are the chance part.
   - Ways to cash out without that combination, each with its cost: (a) items from paid crates can be sold for coins but never
     cashed out, only items bought outright or won by skill (Weekly Cup) can; (b) crates earned only, never bought, so nothing
     random is paid for; (c) others you find. Recommend one.
   - Moving money: payouts through Stripe Connect (Stripe does the identity checks, holds and tax forms, so we aren't a money
     transmitter); Stripe's rules on gambling-like businesses (a closed Stripe account stops every purchase); age (18+ to cash
     out); countries where crates or cash-out must be switched off (Belgium at least).
   - "It can always be reverted": what a switch-off does and doesn't undo (money already paid out, the time it was on).
   - **Eric, Dec 14, refining it: "What's a way we can do this that is to support the players, not a cash out per se but they can
     sell to others for a real value."** So the second phase is a player-to-player market priced in real money: the buyer pays by
     card, the seller is paid (Stripe Connect: Express accounts, Stripe's identity checks and tax forms, payout after a hold that
     outlasts the chargeback window), we take a fee. Design that as the main option. It doesn't change the crate question: what
     matters to regulators is the item's market value, not who pays it, so cover (a) crate items sold for coins only, (b) crates
     earned only, and any better way, and recommend one.
   - Check Stripe's current restricted-business list word for word (virtual items or currency that can be resold for real money or
     "exit the virtual world" may be restricted): if so, the design says what written approval Eric would need to ask Stripe for,
     or which other payout provider allows it.
   - Coins stay never-withdrawable either way (Steam's wallet model); cash-out is per sale, for the listed items only.
3. How bought vs earned coins work through a sale (docs/areas/payments.md: coinSplit, purchases' `remaining`, takeBackLegs on a
   refund or chargeback) and the chargeback-laundering risk (stolen card → coins → market → a second account). Holds: a new
   purchase's coins or items can't be listed or spent on the market for N days (Steam's trade hold idea); a one-time email check
   before listing; a hold after a new sign-in or email change.
4. The server: the item and its coins move only through the one ledger (docs/areas/accounts.md "The ledger", ledger.ts). Listing
   moves the copy into escrow; a sale is one D1 batch, guarded on the listing's state and the buyer's balance, with an op id so a
   retry or two taps can't run it twice; cancel moves it back; the daily balance check covers escrow. Which items can be listed
   (never admin copies, starters, gifts? the returns window?). Look at how open-source game servers and Steam's docs describe
   escrow and trade holds (cite what you read; no code copied).
5. Price rules and the house's cut (a fee on each sale as a coin sink; min and max prices; price history shown), and what stops
   wash trading or price manipulation (fairplay's area).
   **Eric, Dec 14: "I don't want a small cut, and that should be our selling point."** So no house cut on sales: it's the
   market's headline. Design around it: who pays the card and payout processor's own fees (at cost, shown plainly, or the house
   absorbs them: price both at a few sample prices), what replaces the fee as the coin market's coin sink (or why none is
   needed), who carries chargeback and fraud losses, and where the money comes from instead (demand for keys and items that
   hold resale value). The wording for players ("0% fee") must stay true: say exactly what a seller receives.
6. Hacked accounts: the manual path Eric described (support, review, re-add, ban), and what the ledger lets an admin undo.
7. The switch: `MARKET.enabled` false in settings.ts until Eric turns it on; admins can try it first.
8. A build plan in PR-sized steps with their lanes (stored data, money and wallets = full lane), and what needs Eric (only his
   choices: the UI from the mockups, the fee, the hold length).
Effort xhigh. Read CLAUDE.md, docs/areas/{shop,payments,accounts,fairplay}.md first. Report with send_message; don't open a PR.

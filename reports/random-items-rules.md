# Random items bought with coins: the rules and where we stand (December 23, 2026)

The call is in [the decision note](../docs/decisions/2026-12-23-random-items-rules.md). This report has the sources behind it. It was written
by a helper, not a lawyer, from the texts linked below. "Read" means the text itself was read. Anything known only from a summary says so.

## The answer

- **Selling random cosmetic items for coins to people 16 and older in the US and Canada looks allowed.** We found no US state or Canadian law
  made for loot boxes. The general laws on gambling, honest selling and minors still apply.
- **The four changes we asked for before payments are in the game** (December 24; gaps 1 to 4 below). Three small checks are left before sales open.
- **Opening trades changes the picture.** Eric decided on December 25 that the terms ban selling items for money (the trades section below).
- Two open court cases, New York's against Valve and British Columbia's against Electronic Arts, could change this answer.

## What the game does today

Read in the code on main on December 24, after the fixes. The numbers come from running core's own functions on the current settings.

| What | Today |
|---|---|
| Selling coins | Off (`PAYMENTS.live` false). Packs run from 200 coins for $1.99 to 6,550 for $49.99 |
| Opening a Winter, Beta or Spring Crate | 75 for the crate and 100 for its key: 175 coins, or $1.34 to $1.74 depending on the pack |
| Boss Crate, champion, bundle | 200, 250 (500 until December 30) and 400 coins |
| Series crate odds | Common 40%, Uncommon 26%, Rare 18%, Epic 14%, Transcendent 2%. The rarest items are 0.13% to 0.4% each |
| Bonus crate | 25% of openings give a bonus item. The bonus crate opens itself, and the player never holds a new crate or key. It never gives another bonus |
| Buy pop-ups | The chance of each rarity, the rarest item's chance, "Bonus item 25%", and the crate with its key in coins. A champion's shows its color odds and the rarest pair |
| Dollars | Each pop-up shows what the cheapest pack or packs that cover the price cost ($1.99 for a crate and its key). This shows only once coins are on sale |
| Coin packs | Each says how many crates it opens with keys: 1, 2, 6, 13 and 37 |
| Beside Pay | "You get a license to use what you buy in the game," with a link to the terms |
| Returns | The Handbook and Purchases say crates, crate keys and random champions can't be returned |
| Who can buy coins | Signed in, 16 or older by their own answer, in the US or Canada. Ages 16 and 17 can spend $50 a month |
| Who can open crates | Every account (13 and older), with coins earned by playing |
| Cashing out | None. Items can't be turned back into coins, and trades are off |

The payments audit of December 23 (PR #1728) rolled most of these tables 400,000 times each and reports that they match the published odds.
It did not roll a boss crate's own contents, the Mythic Crate or the claw machine.

## United States

### Law

| Source | What it says | What it means here |
|---|---|---|
| Washington, [RCW 9.46.0237](https://app.leg.wa.gov/rcw/default.aspx?cite=9.46.0237) (2005) and [9.46.0285](https://app.leg.wa.gov/rcw/default.aspx?cite=9.46.0285) (1987). Read | Gambling is risking something of value on chance to receive something of value. A "thing of value" includes "a privilege of playing at a game or scheme without charge" | A cosmetic item isn't that. A free extra crate and key might be (gap 1) |
| [*Kater v. Churchill Downs*](https://cdn.ca9.uscourts.gov/datastore/opinions/2018/03/28/16-35010.pdf), Ninth Circuit, March 28, 2018. Read | Casino chips that couldn't be cashed out were still things of value in Washington, because they let people keep playing. Footnote 2: a cash sale that the terms prohibit doesn't make them one | Supports gap 1, and the reason to keep the ban on selling items |
| New York, [Penal Law 225.00](https://www.nysenate.gov/legislation/laws/PEN/225.00). Read by a sub-agent | Uses the same idea: something of value includes playing without charge | The same question as Washington |
| [*Coffee v. Google*](https://www.govinfo.gov/content/pkg/USCOURTS-cand-5_20-cv-03901/pdf/USCOURTS-cand-5_20-cv-03901-1.pdf), N.D. Cal., January 10, 2022. Read in part | Loot box items weren't things of value under California's slot machine laws. The court relied on terms that banned selling them, and cited other courts that agreed | The strongest support for our call. It is one trial court on California law |
| [*Mai v. Supercell*](https://cdn.ca9.uscourts.gov/datastore/memoranda/2024/05/09/23-15144.pdf), Ninth Circuit, May 9, 2024, unpublished. Read | Dismissed because the players had no injury that let them sue. The court did not decide whether loot boxes are gambling | Little help either way |
| California Family Code 6710, quoted in [*J.R. v. Electronic Arts*](https://courts.ca.gov/opinions/archive/E080414.PDF), 2024. Read in part | A minor can undo a contract before turning 18 or within a reasonable time after | A 16-year-old's purchase can be undone. Our refund by email covers it |
| California [AB 2426](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB2426), in effect January 1, 2025 by law firms' summaries. The final text was blocked; a [June 2024 committee analysis](https://sjud.senate.ca.gov/system/files/2024-06/ab-2426-irwin-sjud-analysis.pdf) was read | "Buy" on a digital good needs a clear statement beside it that it's a license. Game add-ons are included | Our terms and the pay screen both say it (gap 5). Whether coins count is unconfirmed |

### Settlement that binds one company

**[FTC and HoYoverse (Genshin Impact)](https://www.ftc.gov/system/files/ftc_gov/pdf/cognosphere_stiporder.pdf)**, filed January 17, 2025, for $20
million. The proposed order was read. We could not confirm the date a judge signed it. It binds that company, not us. It requires:

1. A parent's consent before anyone under 16 spends real money.
2. A way to buy a random item directly in dollars.
3. True statements about contents, odds and cost.
4. In the game, the odds of featured items and the range of total cost in dollars, next to the item, without a tap.
5. On each currency pack, how many random items it buys and the dollar cost of one.

The vote matters too. [Andrew Ferguson's statement](https://www.ftc.gov/system/files/ftc_gov/pdf/ferguson-cognosphere-concurrence.pdf) (same day,
read) agreed that hiding or confusing the odds is deception. It rejected the claims that virtual currency hides the price and that selling
loot boxes to teens is unfair in itself, while leaving room for the second with better evidence. He later became chairman. So clear, true odds
are the part both sides of the FTC agreed on. We found no later FTC loot box case in our search.

### Open case

**[New York v. Valve](https://ag.ny.gov/press-release/2026/attorney-general-james-sues-game-developer-promoting-illegal-gambling-through)**, filed
February 25, 2026. The [complaint](https://ag.ny.gov/sites/default/files/court-filings/new-york-v-valve-corporation-complaint-2026.pdf) was read in
part. These are claims, and we found no ruling. New York says paid keys for random cosmetic items are gambling, mainly because players sell the
items for money on Valve's market and other sites. It also attacks the spinning wheel that stops just past a rare item (paragraphs 11, 64 and
65). HunChess has no market, but it has that near miss.

### Proposals

- New York [A9044-B](https://www.nysenate.gov/legislation/bills/2025/A9044/amendment/b) (September 11, 2026, in committee) would ban loot boxes
  whose contents the seller buys back. We buy nothing back.
- New York S10091 (April 28, 2026) is about minors. Known from search only.
- Colorado [HB26-1148](https://leg.colorado.gov/bills/hb26-1148) and [HB26-1418](https://leg.colorado.gov/bills/hb26-1418) both failed in 2026.

## Canada

### Law

| Source | What it says | What it means here |
|---|---|---|
| Criminal Code [s. 206](https://laws-lois.justice.gc.ca/eng/acts/C-46/section-206.html). The current page was blocked, and only parts of a 2019 version were seen | Bans certain games of chance for money or goods | We can't say from the text whether cosmetic items count. The cases below are the best guide |
| BC [Business Practices and Consumer Protection Act](https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/04002_02), ss. 4, 5, 8 and 9. Read in part | Bans deceptive and unconscionable sales. The seller must prove a sale wasn't deceptive | Show the odds and the full cost at the sale (gap 2) |
| BC [Infants Act](https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/96223_01), s. 19. Read | A contract generally can't be enforced against someone who was under 19, with exceptions | An 18-year-old in BC may undo a purchase too. The refund by email covers it |
| Quebec's Civil Code and Consumer Protection Act. Official pages were blocked | Not read, so no rule is stated here | The least certain province |

### Open cases

- ***Sutherland v. Electronic Arts*** (British Columbia). A judge [certified the class action](https://slatervecchio.com/wp-content/uploads/2024/12/justice-fleming-re-sutherland-v.-electronic-arts-inc.-12-05.pdf)
  on December 5, 2024 on deceptive and unconscionable sales. Read in part. That ruling says the 2023 decision had found the unlawful gaming
  claim bound to fail. The appeal court kept the case alive (2026 BCCA 245), known from a
  [June 10, 2026 summary](https://litigate.com/new-level-unlocked-loot-box-class-action-survives-appeal). By that summary, the design and the
  disclosures are judged together. Certification lets the case go on. Nobody has won it.
- ***Bourgeois c. Electronic Arts*** (Quebec). The [application of May 1, 2026](https://slatervecchio.com/wp-content/uploads/2026/05/2026-05-01-third-amended-application-for-authorization_redacted.pdf)
  claims illegal gambling, hidden odds and sales to minors. Read in part. It was still waiting for permission to go ahead when last reported.

### Settlement and proposal

- Epic Games paid CAD 2.75 million in a [Canadian loot box settlement](https://epiclootboxsettlement.ca/) without admitting fault. Known from
  search only. It binds Epic.
- Quebec's [Bill 796](https://www.assnat.qc.ca/Media/Process.aspx?MediaId=ANQ.Vigie.Bll.DocumentGenerique_221617&process=Default&token=ZyMoxNwUn8ikQ+TRKYwPCjWrKwg+vIv9rjij7p3xLGTZDmLVSmJLoqe%2FvG7%2FYWzz)
  (June 2026, one member's bill) would ban paid random items in games aimed at people under 18. We found no progress since.

## The payment company

Stripe's [restricted businesses list](https://stripe.com/legal/restricted-businesses), last updated September 22, 2026, was read.

- **Prohibited:** games of chance, including sweepstakes and contests, "with a monetary or material prize."
- **Needs extra review:** selling in-game currency or items, "unless the business is the operator of the virtual world." We are the operator.
- It doesn't mention loot boxes. Our reading is that cosmetic items with no cash value fit. Stripe decides that for itself, so the account's
  business description should say plainly that coins can buy random cosmetic items.

## The gaps, and what was done

These were recommendations, not findings that the game broke a law. The fixes were read in the code, and their tests ran in their own PRs.

| # | Gap found on December 23 | What was done | Now |
|---|---|---|---|
| 1 | **The bonus crate.** A paid opening could give a free crate and key, close to "playing without charge" in Washington and New York law | It opens itself and gives an item, with no crate or key to keep (Eric's design, PR #1743) | Closed, medium-high |
| 2 | **Odds and full cost at the sale.** The pop-ups showed no item odds, no total with the key and no dollars | Every random buy shows all three before you pay, with dollars once coins are on sale (PR #1752) | Closed |
| 3 | **Coin packs didn't say what they open** | Each pack says how many crates it opens with keys (PR #1752) | Closed |
| 4 | **The Handbook didn't say crates can't be returned** | The Handbook and Purchases say it (PR #1746) | Closed |
| 5 | **"Buy" without the word license** on the pay screen (California) | A license line and a link to the terms beside Pay (PR #1752) | Closed |
| 6 | **"SPECIAL OFFER" never ends** on the bundle. The FTC's [former price guide](https://www.law.cornell.edu/cfr/text/16/233.1) is about struck prices, which we don't have, so this is a small one | Eric approved the words, so they stay ([the note](../docs/decisions/2026-12-23-buy-odds.md)) | Decided |
| 7 | **Terms for trades** drop the ban on selling items for money, as Eric asked on December 14 | The ban stays: selling items for real money isn't allowed ([the note](../docs/decisions/2026-12-25-no-selling-items.md)) | Decided December 25 |

### Still open before sales

1. **(Session)** Right before `PAYMENTS.live`, check that openings still give no crate or key. Players keep the bonus crates they already hold. No coin has
   ever been sold, so all of those were earned by playing, and that is true only until the first sale.
2. **(Eric)** Say plainly in the Stripe account's business description that coins can buy random cosmetic items.
3. **(Session)** Look for a ruling in New York v. Valve and in *Sutherland* the same day.

The rest of the list for opening sales is on [the payments page](../docs/areas/payments.md), "Before purchases open".

**The opening strip, decided:** it shows Transcendent and Rider tiles at three times their weight, and 10% of boss crate openings tease a Rider. This
is Eric's own design ([December 5](../docs/decisions/2026-12-05-boss-crate-riders.md)), and he decided on December 23 to keep it. The real odds are
shown on the crate's page and in its buy pop-up.

**Already right:** published odds, a purchase age of 16, the $50 monthly cap, no timers, no limited items, no struck prices, the gambling
warning on the crate pages, full refunds by email for a child's purchase, no cash value and no buying back.

**Left alone:** selling a crate directly for dollars is required only of HoYoverse. Players aged 13 to 15 can open crates with earned coins, and
the order we read is about spending real money.

## Would opening trades change anything?

Yes. An item that players can move is an item they can sell outside the game, and that is the center of New York's case. *Kater* and *Coffee*
both leaned on terms that ban selling. Today's terms have that ban. The version written for trades on December 16 replaced it with "Anything you agree to
outside HunChess for a trade, such as money, is between you and the other player."

That wording followed what Eric asked for on December 14: a way for players to trade for money off our site, with us not involved or profiting. **It is
his call, and he made it on December 25: keep the ban** ([the note](../docs/decisions/2026-12-25-no-selling-items.md)).

| Choice | What it gives | Risk |
|---|---|---|
| **Keep the ban** on selling for money | The support that *Kater* and *Coffee* relied on | Lowest of the first three. It goes against what Eric asked for, it needs acting on, and it isn't a full answer: New York is suing Valve although Valve's terms ban outside sales |
| **Stay silent** | No promise either way | Higher. We lose the ban's support, and players aren't told that we can't help with an outside deal |
| **"Between you and the other player"** (written on December 16, replaced on December 25) | What Eric asked for, and it is honest with players | Highest. Our own terms would say that items can be sold for money, which is the fact New York builds on |
| **Trade only items from earned crates**, with any wording above | Nothing from a paid opening can be resold | Lower than the same wording without it. It needs new code, because an opening doesn't record whether its crate or key was bought |

This ranking is our judgment. No court we read has ruled on terms that allow outside sales.

Friends only, no coins in trades, and the 30-day and 7-day holds all help with any choice. A market, a price or a way to turn items into coins would
raise the risk with every one of them. Check for a ruling in New York v. Valve before trades open.

## How sure we are

| Part | Sure |
|---|---|
| Hiding or misstating odds is the clearest legal risk in both countries | High |
| No US state law made for loot boxes exists today | Medium. Official pages for the bills we found, and only secondary sources for "none" |
| Cosmetic items that can't be sold aren't gambling prizes: California | Medium to high |
| The same: Washington and New York | Medium |
| The old bonus crate was a real risk in Washington | Medium. We found no case about a free loot box |
| A bonus that opens itself closes that gap | Medium-high. We found no case about one |
| Canada outside Quebec | Medium |
| Quebec | Low |
| Opening trades with the wording written for them raises the risk | High |

**A question for a lawyer:** none now. The one we had was whether a paid crate that can award another crate and key is gambling in Washington. The
bonus that opens itself removes it.

## What we couldn't read

The current Criminal Code page, Quebec's codes, the final text of AB 2426, the 2026 BC appeal judgment, the HoYoverse court docket, and the full
2023 BC decision. Look at this again when New York v. Valve or *Sutherland* is decided, before trades open, and before selling in a new country.

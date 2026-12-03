# The economy, with fresh eyes

Read at `main` 0a3ca68d (Dec 3) with the solo-pay design. Numbers come from `settings.ts` through `economy.mts`; the full tables
and the assumptions behind them are in `tables.md`. "Regular" is one hour a day, 4 games, half won, both dailies done.

**The verdict.** Nothing is pay-to-win: every reward is cosmetic. Coins are generous (a regular earns 166 a day, $1.66 at pack
prices; the cap is $6 a day). The economy fails somewhere else: it has many faucets and almost nothing worth wanting at the end of
them. A player earns five things (coins, keys, crates, tokens, levels) that all lead to one 14-item crate.

| A regular | A day | A week | A month |
|---|---|---|---|
| Free, today: openings / crates padlocked / coins with no use | 2.3 / 1.7 / 166 | 16 / 12 / 1,161 | 70 / 51 / 4,978 |
| Free, once keys sell at 100 coins: openings / padlocked | 4.4 / 0 | 31 / 0 | 132 / 1 |
| Paying $9.99 a month on top | | | +8 to +14 openings (6 to 10%) |

## 1. What a player feels, worst first

1. **Coins buy nothing.** The Shop tab is a picture: every price answers "Buying opens soon." (`Shop.tsx:217`), the God King
   effects and chat packs are off (`GOD_KING_SHOP`, `CHAT_PACKS_SHOP`), and `SHOP_FREE` is on. The coin strip has counted
   "PLAY TODAY 186/300" after every game since Nov 25. A regular holds about 5,000 coins after a month and a heavy player 12,700.
2. **Padlocks pile up.** Crates arrive faster than keys for everyone: the daily reward, quests and the Crate Bonus give crates
   alone (`XP.dailyCrates`, `QUESTS`, `LEVEL_CRATE_BONUS`), and only levels and the weekly give keys. The gap is 1.3 to 1.7 crates
   a day: 40 locked crates a month for a casual player, 51 for a regular. A new account's first two rewards are both locked: the
   Welcome Crate until level 5 and the daily crate until level 2.
3. **One crate, and it runs dry in three weeks.** Every earned crate is `winter-1` (`XP.rewardCrate`): 14 items. After 70
   openings a regular owns about 9 of each Common and nearly every Epic. Copies can only be deleted. Color and purity (Pearl
   0.5%, shiny 0.4%) have no use without trading or a trade-up.
4. **Paying is pointless.** The only thing money leads to is more openings of that crate. $9.99 is 11 keys, and a payer has no
   spare crates by then, so it is really 6 crate-and-key pairs: 6 to 10% more than free play. $49.99 buys a third of a
   regular's free month. The Handbook's own table says $1.99 is "about 6 games of play" (`content.ts:457`). No named item can
   be bought at any price, so the game's only product is a loot box, the kind regulators watch most.
5. **A boss's ride is out of reach.** Its crate gives the ride 2% of the time with no ceiling; the other 98% is a Beta Crate
   item. Tokens are for a random one of about 11 bosses (`boss-tokens.ts:26`), so beating Babur pays "You got an Alfil token!".
   The shop's first price (3 tokens of one boss, `BOSS_CRATE_PRICE`) takes about 33 days. A regular after one boss's ride waits
   about 6 months on average, and 50 crates still miss 36% of the time. After the solo-pay change, the boss you challenge in
   his home pays no token while his shopkeeper next to him asks for one.
6. **Levels mean nothing.** A regular gains 103 levels a month and every second one pays the same crate and key (`XP`,
   `settings.ts:5416`). Level 60 feels like level 6.
7. **The Weekly Cup drowns the rest.** 1st pays 24,000 coins (`settings.ts:7436`): 145 days of a regular's coins, or 240 keys
   for a crate the winner finished weeks ago. It is the largest faucet, it goes to the strongest players and it pays the best
   cheater most.
8. **The Shop page promises what it won't keep.** "50% OFF" ribbons and "Limited" clocks sit on cards nobody can buy
   (`SHOP.discount`, `SHOP.limited`), and the settings say the discount ends the day money turns on. Players will watch prices
   double at the moment they can pay. With real money, a struck-through price that was never charged is also a deceptive
   pricing risk (FTC, 16 CFR 233).

**On the solo-pay design:** right call. Two notes. "Its crate and key come with your next online game" is one more locked
reward, so it makes problem 2 matter more. The ladder's first prize on floor 5 is an hour in; put one on floor 3 (the design's
own open call 4). The ladder's size is fine because each prize pays once.

## 2. Ideas worth doing

- **Sell keys for earned coins now (small).** `buyItem` and `applySpend` exist and need no Stripe. It ends problems 1 and 2.
- **Trade-up: 5 copies of a tier become 1 item of the next (medium).** Copies get a use and purity gets a meaning. CS2's
  trade-up contract (10 for 1) and Rocket League's trade-ins (5 for 1) do this.
- **A direct shelf: 4 to 6 named items a week at fixed coin prices (medium).** An Epic 600, a Legendary 2,000, a ride 4,000.
  Free players get a goal three weeks away and payers get a reason. Fortnite sells this way; Rocket League (2019) and Brawl
  Stars (2022) dropped paid boxes for it. The page's cards and the "Limited" clock are already built.
- **A ride ceiling shown on the boss crate's page (small).** "Ride within 30 crates: 12/30". Genshin and League both cap bad
  luck. It fits "nothing hidden".
- **The token is the boss you fought (small; Eric's rule of Nov 2, so his call).** Then 3 tokens is a real price.
- **Named prizes at levels 10, 25, 50 and 100 (small).** Reuse the HunChess colorway filter on an item per milestone.
- **Weekly Cup: about a tenth of the coins, and keep the chest (small).** The ride and the name on Past winners are the prize.
- **A key with a new account's first daily crate (small).** The first reward should open.
- **Remove the ribbons, or keep the discount through the first month of sales (small).**

## 3. Built, and players won't miss it

- **The Crate Bonus:** a 4% drop whose prize is 5 more crates for the locked pile.
- **The Coin Boost Crate:** a regular sees one every 12 days, worth about 4 keys, with its own crate, timer, badge and ledger kinds.
- **The claw machine's odds:** 4 tokens a crate against 1 token and a key. It is a gamble whose prize is a gamble.
- **Eleven kinds of token** while the drop is random: one "boss token" would read the same.
- **Item returns, 2 for life,** for a shop that sells no items.
- **Purity's 8 bands,** until copies can be traded up or shown.
- **The Mythic Crate's 5% in a bundle** that isn't for sale, and the "Limited" clocks.

## 4. The one change I'd make first

Put one working card in the Shop: **Crate Key, 100 coins, earned coins only, no ribbon.** It uses code that exists, costs no
Stripe work, and turns a regular's month from 70 openings, 51 padlocks and 5,000 dead coins into 132 openings. It also tests
the price before anyone pays money. Its side effect is the reason to do the trade-up second: at 4.4 openings a day the
14-item crate is finished in about two weeks, and then the game needs something to want.

# Friend trades (Dec 16, 2026)

Eric, Dec 14 and 16.

**As built.** Only locker copies move, between friends: up to 6 a side, or a gift (one side empty; the other still accepts). Any change
clears both Ready; both Ready, each confirms that version, and one D1 batch moves every copy, guarded on each still its giver's and the
version, keyed `trade:<id>:<version>`.

**Holds** (`TRADES`): an email; a session signed in 72 hours; 7 days after an email or Google is added; a copy got after a coin purchase
waits 30 days from it; a traded copy waits 7 days to move on (a stolen account's items stay findable). A pooled or in-review account
trades like anyone until a ban: a quiet pool can't have a gate only it meets.

**Never tradeable:** admin copies, what core `tradeable` refuses (Welcome and HunChess rides, the Weekly Cup chest's item), residents'
items, coin-shop items (returnable for life), coins, crates, keys, tokens. `TRADES.lockedCrates` stops any crate's items.

**Legal (ours).** Allowed: we sell no items, take no fee, pay nothing out. Belgium: coins don't buy crates or keys
(`TRADES.noCrateBuying`). The Netherlands stays open: its Council of State (Mar 9, 2022) held FIFA's tradeable packs no separate
game of chance inside a skill game. Stripe bars cash-prize games of chance; we pay none.

**Switch:** `TRADES.enabled` false: only admins trade, both sides, skipping the device and way-in waits. Once on, admins trade only with
admins. Before an account leaves ADMIN_EMAILS, delete it or clear its locker, or its admin-made copies become tradeable.

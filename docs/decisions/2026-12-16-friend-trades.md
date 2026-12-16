# Friend trades (Dec 16, 2026)

Eric, Dec 14 and 16 (any money is between the players); the agreed shape: notes/briefs/friend-trades.md.

**As built.** Only locker copies move. A trade between two friends is kept on the server (online or not): up to 6 copies a side, or a
gift (one side empty; the other still accepts). Any change clears both Ready; both Ready, each confirms the same version, and one D1 batch
moves every copy, guarded on each copy still its giver's and on that version, keyed `trade:<id>:<version>`.

**Holds** (`TRADES`): an email on the account; a session signed in 72 hours; 7 days after an email or Google is added; a copy got after
a coin purchase waits 30 days from it (disputes come mostly in the first month); a traded copy waits 7 days before moving on, so a stolen
account's items stay findable.

**Never tradeable:** admin copies, the Welcome Crate's ride (everyone's starter), a resident's items, coin-shop items (returnable for life;
a copy's 30 days outlast the 14-day refund window), and coins, crates, keys and tokens. `TRADES.lockedCrates` stops any crate's items trading.

**Legal (ours).** Allowed: we sell no items, take no fee and pay nothing out. Belgium: buying crates and keys with coins is off
(`TRADES.noCrateBuying`). The Netherlands stays open: the Council of State (Mar 9, 2022, final) held FIFA's tradeable packs no separate game
of chance inside a skill game; one setting turns it off. Stripe's list bars games of chance with cash prizes; we pay none.

**Switch:** `TRADES.enabled` false; admins trade meanwhile.

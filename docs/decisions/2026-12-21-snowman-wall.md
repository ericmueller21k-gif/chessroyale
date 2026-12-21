# The Abominable Snowman's wall: what "one of each boss token" means (Dec 21, 2026)

Eric, Dec 19: "Breaking the wall takes one of each boss token ... So it'll actually cost you something to have to unlock him, but
it'll be worth it if you beat him." Once broken, it stays broken.

**"Each" is every live boss (my call).** That is one token from each boss whose token a player can earn (`isPlayable`, the inventory's
own list): 14 today. "Every kind you've ever earned" would charge a veteran more than a newcomer, and "every kind you hold" could be cut to
one token by spending the rest first. One list for everyone is fair and easy to say: "Breaking this wall takes one token from each of the
14 bosses." The card names up to three missing bosses, or says how many.

**It's expensive on purpose.** Collecting all 14 takes about 45 drops, about two weeks of raids at 3 drops a day. The reward is sized to
match; a cheaper count is one function (`wallBosses`).

**On the server:** one ledger op, keyed by the account alone, spends one token of each in one guarded transaction. It's spent once and
never short, and the op is the wall's state. A guest is refused.

**In the maze:** the wall stands off the way to Santa. Next to it he goes wild, and a card offers "Break the wall" (greyed until you
can) and "Not now", since the spend can't be undone.

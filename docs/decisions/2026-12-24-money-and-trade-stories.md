# Money and trades as random stories (Dec 24)

The tight weekend's `money` job (Eric: "trying to make the game just as tight as possible"). Buying coins and trades (neither open to players yet) are
now played as random stories beside a small model, one step at a time and with requests at once and failing calls. What it found, all fixed:

- A refund or dispute that reached us before the payment itself was dropped, and the coins came later anyway.
- A payment never credited, then disputed, took coins the buyer never got and counted as a chargeback.
- With the whole payment returned by hand, our own waiting refund alerted support for good. It's void now, as after a dispute.
- An account deleted as its dispute or refund was written left its id on the record we keep.
- A trade could open with an account just deleted, or a friend who had just unfriended you.

CI plays a few dozen stories a run; `STORY_SEEDS` plays more.

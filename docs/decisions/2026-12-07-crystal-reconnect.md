# A party's refused Crystal Ball gets an answer (Dec 7, 2026)

The nit in the delta review of the tower shop's phase C: after a reconnect in the same turn, a party member's menu shows the Crystal Ball
live (`myPick` is reset), but the room has their pick and refused the ball silently, so a tap did nothing. Now every refusal of a party
member's Crystal Ball answers them alone `{ t: "crystal", key, used: false }` (an optional field on an existing message), and net.ts has the
God King say "The Crystal Ball can't be used now." (`ballNo`), as solo does. Call made: one answer per refused tap (a client that taps 20
times hears 20, each spoken once by its own key); nothing is spent or shown.

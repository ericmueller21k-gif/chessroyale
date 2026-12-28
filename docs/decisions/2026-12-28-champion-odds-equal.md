# Every champion equally likely, and the opening shows the odds window's own chance

Eric, Dec 28: "let's just make it for now equal for all of them", and "make sure when it says like which one you actually got, that
it's the actual like real odds of it".

- **What he saw:** with 14 colors collected, the odds window ran from 8% (Baboon) to 19.5% (Turtle), and Inferno opened as "1% chance"
  while the window said 1.37%. The roll was right: it drew evenly over every champion and color left, so a champion you own in many colors
  came less often. The opening showed a color's chance for a new account.
- **The roll:** a champion evenly from those with a color left, then one of his colors you don't have, by the colors' weights. A
  champion you own in every color drops out, and the rest stay equal.
- **The opening shows your color's chance from just before the buy** (core `chanceOfColor`), for every
  opening: the buy, the capsule and the Welcome Chest. A capsule left before its end and
  opened again later still shows the odds it was rolled at.
- **All three places round alike** (`chance`, buy-odds.ts).
- **The line under the odds** says "You never get the same champion and color twice, so the odds change as you collect."
- **A page left open over the update** shows the old odds until it loads again. Only Eric and his testers can buy today.

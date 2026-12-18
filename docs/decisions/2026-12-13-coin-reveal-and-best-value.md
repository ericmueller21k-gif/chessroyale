# The coin reveal and a 30% best-value pack (Dec 13, 2026)

Eric, Dec 13, after his first test buy showed only "6,000 coins added.": "we need to have an animation, just like we have one when
you get tickets ... a pop-up ... it should show your normal pile, and then it adds next to it your little bit of bonus", and of the
$49.99 pack, "I think it should be honestly like 30% extra."
- Back from Stripe, a pop-up in the end screen's blue window drops coins onto the pack's pile, then a bonus pile beside it, counting up.
  The split uses the cards' own math: the base is the price at the 200 pack's rate, so the bonus matches the "+N%" chip. It plays once
  per checkout on a device. The test servers' stand-in checkout keeps its plain line.
- The $49.99 pack gives 6,550 coins (+30% on its chip; 6,500 would read +29%). Its id stays `coins-6000`, since purchases store their pack's id.

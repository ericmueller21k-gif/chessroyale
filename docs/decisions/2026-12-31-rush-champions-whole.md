# Rush: every champion is whole on the board

Dec 31, 2026. The bug hunter's list, fixed as the director asked, and my calls on it.

- Each champion keeps as far in from the board's sides as his own drawing needs (`drawn` in his data, 0.9 to 1.8 squares), landing and walking. His room in a fight (`wide`) is as it was.
- The outer files stay guarded (the director). As far to a side as he gets, a champion's width in a fight stretches to the board's edge on that side only, so a piece there stops at him. Anywhere else his width is as it was. He counts as there once the widest piece on the outer file would touch him: a piece he meets can stop him that far short, and others walked past.
- A stopped piece lies under those that walk, except beside a champion: there whoever fights him stays in front of him.
- After a champion is played, his place takes no tap and no key until 0.6 seconds after the next card came. It counts the battle's steps, so taps and keys share one rule and a pause stops the clock.
- A second tap in that time is not answered at all: a "no" would look like something went wrong.
- Birdie's Train does 360 damage, more than a rook's whole life. He wins 50% of 1,000 battles.

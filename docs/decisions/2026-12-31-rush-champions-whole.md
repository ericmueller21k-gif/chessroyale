# Rush: every champion is whole on the board

Dec 31, 2026. The bug hunter's list, fixed as the director asked, and my calls on it.

- Each champion keeps as far in from the board's sides as his own drawing needs (`drawn` in his data, 0.9 to 1.8 squares), landing and walking. His room in a fight (`wide`) is as it was.
- That costs something: only Dash, Bramble and Moo & Moon still reach a piece on the outermost files. The others no longer go after one they can't touch.
- After a champion is played, his place takes no tap and no key until 0.6 seconds after the next card came. It counts the battle's steps, so taps and keys share one rule and a pause stops the clock.
- A second tap in that time is not answered at all: a "no" would look like something went wrong.
- Birdie's Train does 360 damage, more than a rook's whole life. He wins 51% of 1,000 battles.

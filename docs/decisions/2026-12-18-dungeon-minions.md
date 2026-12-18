# The dungeon's minions are roster bosses with no powers (Dec 18, 2026)

Eric's brief (Dec 17) asks for minions with no powers; the approved plan put them on the boss roster behind a flag. Built that way:
`minion: true`, `powers: null`, and `chooseBoss` gives one only when its id is asked for. Everything that lists bosses already needs
powers, so only the dice faces needed a line.

Where this differs from the plan:

- **No match starter of mine.** Eric, Dec 18: the dungeon's movement is the token maze. The maze starts a minion's fight as a solo
  boss battle and takes the result back, so a minion needs only its roster id there.
- **No rounds table here.** The maze's map carries each minion's rating.
- **No attack of its own on a king.** The God King's save plays the default slashes in a minion's match. Two tests that require a
  boss's own attack leave minions out (`boss-character`, `king-attack`); the select's tile test does too, as a minion has no tile.
  Eric's Nov 28 rule was about the bosses he meets on the menu; whether a minion needs its own attack is his call.
- **The little reindeer's nose is dark**, where the still's was red, and his lines are his own, so he is no one else's reindeer.
- **The abominable snowman** (Eric, Dec 18) has a roster entry as a minion; his figure is PR #1504's.

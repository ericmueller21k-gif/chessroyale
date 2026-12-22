# The bosses know which champion they're hitting (Dec 22, 2026)

Eric, Dec 21, on the champions: each has "his own animations, sounds and effects". The bosses still called every one of them "King".

- **Only the God King is called king.** The God Queen may be called majesty; nobody else is either.
- **Only the Last Stand's line changes:** it's said to the champion. At a mate the same lines are said to the king piece, so they stay.
- **How:** a boss's `kingAttack` lines without those words. Where that leaves one (Grex, Hollow, Chub & Chirp, Wrangler), his three `championAttack` lines join it.
- **The Hidden Boss** names the champion where his lines meant the God King. Two are shorter then ("Engines, a Ninja. None of it is chess!", "Call your Ninja. Oh, that's right."), so the longest name fits his bar at 360 px. His quotes never change.
- **With the God King on, nothing changes.** Test: `champion-boss-words.test.ts`, every boss and every champion.

**The Champions tab's preview** plays each champion's own effects for Strike and Play a move: the battle's drawings, on one square of a board that shows up beside him. Nothing on the window moves or changes size. His sounds already played.

**A champion's words are placed by all his head reaches,** as a silly one's were: the Ninja's hopped 40 px as he spun. The God King's are placed as before.

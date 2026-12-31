# A tap on one of two items as the card forms still counts as seen (Dec 30, 2026)

With a bonus crate, the end card has both items, each a tap away. A tap in the third of a second while that card formed took the
opening's stage away, and with it the timer that marks the opening as seen. Leaving without Done then showed the same opening again.
Nothing was lost or given twice.

The tap itself now marks the card as shown (`onPick` in `CrateOpening`). It came up as a test's second try on a slow machine (#1956's run);
the test now taps on the card's first frame every time, so it no longer depends on the machine's speed.

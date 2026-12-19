# Two flaky e2e checks fixed at their cause (Dec 19, 2026)

The director's brief (flakes-dec19c), under "Fix the cause, not add a checker". No timeouts lengthened, no retries or skips; only how the tests wait changed.

- **`e2e/profile.spec.ts` "buying coins through Stripe"** (PR #1534's run, phone): the redirect line read 0.41 px above Pay's foot, where at rest it sits 6 px under it. The checkout card slides in (`fd-sheet-in`, 24 px over 220 ms) and the test read the two boxes in two calls, so the card moved between them. It now waits for the card's slide-in to end before measuring, as the refund test in the same file does.
- **`e2e/town-street.spec.ts:122`, the walk to Ginger Igloo's door** (PRs #1536 and #1546, phone): `tapInTown` checked for the card 3 s after the tap. After a glide, the camera follows your walk and the card is hidden while its home is off the screen (about 3.5 s here, longer on CI). Since this walk was slowed to 450 ms a step (the morning's sweep), a check that began after the card hid timed out. The next try then took the card, back on the screen, for another card and closed it. `tapInTown` now looks for the card only once you've stopped walking.

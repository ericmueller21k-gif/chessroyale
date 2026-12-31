# Rush: the way in, the packs and the deck (Dec 31, 2026)

Eric asked for a new mode's prototype to play soon (pieces sent across a board in real time, with cards from the bosses' powers). This
is its door and its cards' screens; [the page](../areas/rush.md) says how they work.

- **Admins only, in Auto chess's place on home** (Eric: "we'll just shut off the auto chess button and just replace it with this button for
  testing"). Home shows Rush's card only on a device that has opened `/rush`, so tests that open Auto chess from home need nothing ([why](2026-12-31-rush-screen-loading-and-tricks.md)).
- **Ten taps, not fifty.** One tap turns a whole pack.
- **New packs replace the old cards.** Added up, a few openings would own every card and the deck would stop being a choice.
- **A deck is built for you as the packs open,** so PLAY always has one. A deck you leave short is filled from your own cards.
- **English only** for now: `rush/` is an exception in `no-english.test.ts`.

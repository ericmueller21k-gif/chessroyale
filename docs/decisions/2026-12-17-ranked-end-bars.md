# The end page's bars agree with the rank at every frame (Dec 17, 2026)

The Dec 17 ranked playtest (F02, F03, F07, F13, F17) found "Gold III, 0 / 80" for a moment after a division lost, no points into or out of Transcendent, "Placement 0/5" after an unranked game, and the old rank in a computer's strips.

- **Cause:** the fill changed the row's name and its bar at different moments, and counted nothing that touched a top tier.
- **Fix:** one pure plan of every count (`end-bars.ts`), tested at each edge. A crossing changes the name, emblem, number and bar together.
- **Calls:** a top tier shows its RP with a full bar, as home's row does. An unranked game's line ends the spot so it stays. The opponent's strip reads their profile once.

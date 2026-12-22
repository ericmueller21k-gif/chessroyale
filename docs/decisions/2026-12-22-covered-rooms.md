# A covered room and a covered maze stop drawing (Dec 22, 2026)

The improvement hunt (items 4 and 5) found a shop's room still drawing under an open page, and the maze under its big map. Nobody sees
those frames, and they cost heat and smooth scrolling.

- **The room:** a page over the town holds the crate opening's cover (`crate-open/cover.ts`), which the room already stops for.
- **The maze:** its drawing is skipped while the big map is open. Its rules and timers run as before.

Calls made:

- **Each finishes what's under way first.** A page can open during a boss's intro or a walk. Stopped halfway, the battle would wait
  for the page to close, or you'd jump to where you were going. At rest, a crate opening still stops the room at once.
- **Daily Quests and Play with friends don't stop the room:** they are cards, and the room shows round them.
- **The room's own small sounds stop with it,** as the town's already did under a page. Its music plays on.

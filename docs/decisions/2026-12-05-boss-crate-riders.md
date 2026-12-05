# Boss crates' random riders (Dec 5, 2026)

Eric, Dec 5: the five non-boss rides come only from boss crates, shown in the reel as shaded silhouettes of the ride; a rider tile at
**2%** of boss-crate opens ("I'd rather it be 2%"); **10%** of all boss-crate opens tease (the reel teeters on a rider, then shoots past,
bounces back or stops short); the boss's own ride, won from its own crate (odds unchanged), always comes in one of the exclusive colors
(Pearl, Rainbow, a third), which nothing else can roll. "Relax": a small change.

Built: settings `BOSS_CRATE_RIDERS` (tile 2, tease 0.1, the three teases evenly, colors Pearl/Rainbow/Galaxy); every boss crate's strip
38/26/18/14/2 and Rider 2; the five rides out of the Beta Crate (Tommy Gun and Parrot back to 0.2% each). Calls made:
- **The third color is Galaxy** (Eric confirmed, Dec 5; the mockup's Gold Leaf and Aurora are out of the code). **The tile** is the
  ride alone, shaded (the mockup's row A), the default until Eric says otherwise.
- **10% of all opens:** a tease needs a box landing (never Transcendent or the rider), so its chance given a box is 0.1 / 0.96.
- **No new stored field or protocol field:** how an open landed is read back from the crate and the item (`landedOn`): a crate rider not
  won through Fischer Random came from the rider tile (it's in no other crate). A retried open answers the same.
- **Hollow's Smog** keeps rolling its glow (its second color) from the ordinary colors; only the ride's color is exclusive.
- **The exclusive colors** (Pearl, Rainbow, Gold Leaf, Aurora, Galaxy: Eric, Dec 5, "Why stop at 3?") sort after every ordinary color in the locker (the rarest).
- **The Weekly Cup's ride prize** (Eric's "all riders") still lists every ride, the crate riders too, in ordinary colors. Flagged for the
  director: "only from boss crates" may mean they should leave it.
- **The landing's light** (the mockup's risk 3): the pool rises after the shadow fills in, and the fill's flash is clipped to its tile.
  **The tease's clicks** (risk 2): one click per tile edge, however the strip rocks over it.

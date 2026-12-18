# Boss crates' random riders (Dec 5, 2026)

Eric, Dec 5: the five non-boss rides come only from boss crates, shown in the reel as shaded silhouettes of the ride; a rider tile at
**2%** of boss-crate opens ("I'd rather it be 2%"); **10%** of all boss-crate opens tease (the reel teeters on a rider, then shoots past,
bounces back or stops short); the boss's own ride, won from its own crate (odds unchanged), always comes in one of the exclusive colors
(Pearl, Rainbow, then all five), which nothing else can roll. "Relax": a small change.

Built: settings `BOSS_CRATE_RIDERS` (tile 2, tease 0.1, the three teases evenly, colors Pearl, Rainbow, Gold Leaf, Aurora and Galaxy);
every boss crate's strip 38/26/18/14/2 and Rider 2. The five rides were never in a crate on `main` (the Nov 27 build in the Beta Crate,
#997, closed unmerged), so the Beta Crate doesn't change. Calls made:
- **The tile** shows the ride in shadow with the pawn on it (the mockup's row B; the director, on the review's m5, Eric can override):
  alone (row A), Magic Carpet, Skateboard and Robo Vac read as dark bars.
- **10% of all opens:** a tease needs a box landing (never Transcendent or the rider), so its chance given a box is 0.1 / 0.96.
- **No new stored field or protocol field:** how an open landed is read back from the crate and the item (`landedOn`): a crate rider not
  won through Fischer Random came from the rider tile (it's in no other crate). A retried open answers the same.
- **Hollow's Smog** keeps rolling its glow (its second color) from the ordinary colors; only the ride's color is exclusive.
- **The exclusive colors** (Pearl, Rainbow, Gold Leaf, Aurora, Galaxy: Eric, Dec 5, "Why stop at 3?") sort after every ordinary color in the locker (the rarest).
  The boss's ride shows only in them on the Transcendent strip's decoys and in What's inside (Rainbow). `cleanLook` keeps one only as a
  boss ride's first color (a look sent by a modified client can't put Rainbow on a hat).
- **The Weekly Cup's ride prize** no longer gives the five crate riders (the director, on Eric's "only from a boss crate"): `cupChestRides`
  leaves out `CRATE_RIDES`; every other ride is still in it, in ordinary colors.
- **A rider landing plays like a tease until the last moment** (Eric, Dec 5: "it should actually have most of the same animation as the
  2 misses, and then it instead at the last second hits it"): every rider landing (but under reduced motion) rolls one of the three
  teases by the same weights and runs its path (`teasePath(..., lands)`): the same slow-down onto the rider and the same teeter on its
  edge, then it stays on the rider. After a `shoot` teeter it slides back into the rider, after a `back` teeter it lurches on into it,
  and after a `miss` creep it tips over the edge into it. The box the tease would have gone to is beside it. The fill and the beam follow
  as before.
- **The `miss` tease stops short on the winner** (the director, on the review's M1: Eric's "stops short" means short of the rider): it
  creeps from 0.3 of a tile before the rider's edge to 0.12 before it, the whole line and its arrows on the winner's tile; a `miss`
  rider landing tips over from there. `crate-open.test.ts` checks every tease and landing ends with the line on its tile.
- **The landing's light** (the mockup's risk 3): the pool rises after the shadow fills in, and the fill's flash is clipped to its tile.
  **The tease's clicks** (risk 2): one click per tile edge, however the strip rocks over it.

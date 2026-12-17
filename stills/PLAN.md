# Three boss rooms: Moo & Moon, Sawyer, Chub & Chirp (mockups, Dec 17)

Eric, Dec 17: "they all need to have actual buildings you can go into". The audit (`claude/boss-audit-stills`, stills 03/04) found these
three homes have no inside: tapping the home shows "Shop · Coming soon" (`Town.tsx:1524`, no `SHOPS` entry), and challenging the boss
leaves the town with no intro (`Town.tsx:1472`, no `BOSS_INTROS` entry).

**How these stills were made.** They are real game renders, not drawings. A throwaway local build (never pushed) wired each room in
with the same three entries a real room uses: a `SHOPS` entry, an `ART` entry in `ShopRoom.tsx` and a default `BOSS_INTROS` entry. Each
room's art was the base room's own layout and pieces, recolored and with a few pieces swapped. The boss's props were cut from his own
town home (`houses/<id>.ts` parts). Playwright then walked in (Go in) and challenged the boss (its line beat), on the phone project
(iPhone 13, light) and the desktop project (1280 × 800, dark). Your pawn, the boss and the keeper are all at their real sizes. Rooms
have one look; only the app around them follows light and dark.

**The cheapest way (simple beats flashy).** Each new room's art file imports its base room's layout and pieces and recolors them with
a palette override, swaps a handful of pieces and adds only the boss's own props. That's what the mockup did, in about 60 lines per
room. Pros: little code and no redraw of walls, floors, lights or counters. The catch: a later change to the base room's art shows up in
its copy too. If Eric wants them apart, the helper copies the base pieces it needs instead (more lines, same look).

## The stills (`stills/`)

| File | What it shows |
|---|---|
| `1-moo-sheet.png` | Moo & Moon: phone walk-in, phone line beat, computer walk-in, computer line beat |
| `1-moo-walk-in-phone.png`, `1-moo-challenge-phone.png`, `1-moo-walk-in-desktop.png`, `1-moo-challenge-desktop.png` | the same, full size |
| `2-sawyer-sheet.png` (+ the four full-size) | Sawyer's woodshed |
| `3-chub-chirp-sheet.png` (+ the four full-size) | Chub & Chirp's burrow |
| `mock-rooms.patch` | the throwaway code behind these stills (on main at cc6fb32e): `shops/mock-rooms.ts` (the recolor, `cut()` from a home, the layouts), the three entries, and the Playwright spec that took them. A starting point, not the build |

## 1. Moo & Moon: the Moon Barn

- **Reuses:** Wrangler's barn (`pig-art.ts`): its walls, floor, straw, hay stacks and bales, barrels, troughs, lanterns (lit at every
  placement), counter, entrance, the battle spot's straw bed and marks, and roof `"barn"`. It's recolored to a moonlit night: blue-gray
  boards, his home's blue trim, a night sky in the windows and the door. The pens, saddles, buckets, the board stand and the rope-coil
  walls are left out. The two moon posts at the battle spot are cut from `houses/moo.ts` (post, arm, crescent moon, star, lantern), plus
  his hay bales and daisies. Twinkle keeps the shop, standing on the counter (`lift: 27`, as Wrangler's rooster). Night chat tone.
- **New art:** the moon post redrawn at room scale, with its lantern as a light. The battle spot's rug: a moon-and-stars quilt in place
  of Wrangler's lasso ring and star mats. Moo's and your marks. A moon over the door in place of the horseshoe. The back wall's star
  stays.
- **Challenge intro (data, `intros/moo.ts`):** Moo and you on your marks; a beat. Moo says his line with `mooHappy`. A pause. The barn's
  lanterns dim, and his moon lifts off his shoulder and floats up to the rafters (one prop: the moon, two frames, a `lift` act, cue
  `mooShimmer`). Its beam lands where the table goes and the table pops in under it (`pop`). The table holds a beat. Then the wipe: a
  white moonbeam sweep, sound `mooBeam`. The lights dim with the table's beat, as Birdie's gates use the room's `plays`.
- **Build size:** M (about half a day plus Eric's art look). Code: `moo-art.ts` (about 120 lines plus its new pieces), one entry each
  in `SHOPS`, `ART` and `BOSS_INTROS`, `intros/moo.ts` (about 35 lines), and `moo-intro-art.ts` (the moon prop).

## 2. Sawyer: the Woodshed workshop

- **Reuses:** Timber's lodge (`timber-art.ts`): its log walls and posts, plank floor, the end-grain octagon battle spot (a sawn log
  fits him too), the stove, plank stacks, sawhorse, chopping block, toolbox, counter, entrance, lights and roof `"lodge"`. It's
  recolored to a weathered gray-brown shed with his red and hard-hat yellow, and the bright windows are boarded up so it no longer reads
  as Timber's showroom. Timber's chess carvings, sale signs, display table and giant king are left out. His big circular blades, his
  stump with the axe in it and his log stack are cut from `houses/sawyer.ts`. Chip keeps the shop, standing on the counter
  (`lift: 27`). Day chat tone.
- **New art:** the blades, stump and log stack redrawn at room scale (the mockup doubled the house's pixels, which the room's
  figures-sharp rule won't allow). The octagon's emblem: his blade in place of Timber's hammer and saw. A few tin patches on the walls.
- **Challenge intro (`intros/sawyer.ts`):** on your marks; a beat. He pulls his tape measure out across the floor from his mark to
  yours (one prop: the tape, a line on the floor, cue `sawyerTape`) and says "Measure twice, cut once." The tape snaps back (`sawyerTape`). He
  revs (his `rev` animation, `sawyerRev`), and the table pops in where the tape lay (`pop`). The table holds a beat. Wipe: a spinning blade
  sweeps across the screen, sound `sawyerBigSaw`. It deliberately isn't a log cut into a table, which is Timber's intro.
- **Build size:** S–M (a few hours plus an art look). `sawyer-art.ts` (about 100 lines plus its props), three entries,
  `intros/sawyer.ts`, `sawyer-intro-art.ts` (the tape).

## 3. Chub & Chirp: the Burrow

- **Reuses:** Hollow's cave (`hollow-art.ts`): its floor shape, rock walls, the passage and the bend to the counter in its own hollow,
  the lanterns, the fire pit, the armchair (recolored to Chub's scarf green), the counter and the see-through near rock. It's recolored
  from frosted charcoal to packed earth with grass roots and moss, and the frozen pond becomes a clover lawn (the battle spot).
  Hollow's tree of presents, sled, stocking and pile are left out. Their knoll, with its burrow arch running on deeper, their carrots,
  shamrocks, stones and flowers are cut from `houses/hopper.ts`. Bun & Bug keep the shop, in Hollow's dog's spot. Night chat tone; the
  ground outside the mouth is grass (`outside`).
- **New art:** a `"burrow"` roof: earth and hanging roots in place of the cave's stalactites (a few lines beside the cave roof in the
  roof painter). The knoll and a carrot crate drawn at room scale (the mockup tripled the house's carrot). The lawn without the ice's
  crack lines. Grass tufts in place of the snow drifts at the mouth. Hollow's string of bulbs, telescope and advent calendar stay or go
  (Eric's call).
- **Challenge intro (`intros/hopper.ts`):** on your marks; a beat. Chub says the line, and Chirp chirps (`hopperChirp`). A pause. Chirp
  kicks a carrot from the pile (one prop: the carrot, a hop arc, cue `hopperToss`); it lands on the table's spot (`hopperThunk`), and the table
  pops up out of the clover (`pop`). The table holds a beat. Wipe: a wave of shamrocks and grass rising over the screen, sound `hopperHop`.
- **Build size:** M–L (about a day with the roof and the art look). `hopper-art.ts` (about 140 lines plus new pieces), the roof
  painter's `"burrow"`, three entries, `intros/hopper.ts`, `hopper-intro-art.ts` (the carrot).

## For all three

- **No crate yet.** None of them has a Boss Crate (that's item-builder's job). Each keeper's Talk says a line (`crate: null, says`),
  as Chandy's and Don Dough's do, until one exists.
- **Tests and docs, per room:** `e2e/<boss>-home.spec.ts`: in by Go in, the room's name banner, and the challenge played to its wipe
  under `introPreview`, as `e2e/birdie-home.spec.ts` does. One unit check that the keeper's squares and place match the art, as
  `test/shop-birdie.test.ts` does. A bullet on the town-square page (5 lines at most), a decision note (120 words at most) and the
  key-sizes sheet (`--scene` isn't needed: the room spec's stills). Lane: targeted (room plus intro as data), plus one quick fresh review
  of the intro.

## How three build helpers split it without touching the same lines

1. **Prep commit, first (director or the first helper, XS, light lane).** These are the only lines all three would otherwise share:
   `ShopDef.kid`'s union (`"moo" | "sawyer" | "chubchirp"`), `ShopDef.roof`'s union (`"burrow"`), and `e2e/areas.json`. It maps each
   new art, intro and spec path to its spec. Merged before the helpers start.
2. **Each helper owns only its own files:** `shops/<boss>-art.ts`, `shops/intros/<boss>.ts`, `shops/<boss>-intro-art.ts`,
   `e2e/<boss>-home.spec.ts`, its unit test and its decision note. Chub & Chirp's helper also owns the roof painter's `"burrow"` branch.
3. **Shared files, each at a different anchor,** so git merges them cleanly. In `SHOPS` (`shops.ts`), `ART` (`ShopRoom.tsx`) and
   `BOSS_INTROS` (`challenge.ts`), each adds one block right after its base room's entry: Moo after `pig`, Sawyer after `timber`,
   Chub & Chirp after `hollow` (all three have entries in each). In
   `docs/areas/town-square.md`, each adds its bullet after its base room's bullet.
4. **Order (two Opus helpers at once, `high`):** Moo and Sawyer together, then Chub & Chirp (the biggest, with the roof). Each
   room's art is shown to Eric (its walk-in still) before its intro is built.

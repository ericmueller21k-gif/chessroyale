# Inside a shop the walking keys stay 27 px for now (Dec 4)

**What broke:** #1234 made the town's walking keys, zoom pair and focus button 44 px on touch screens (Eric's call for the street).
The same controls show inside every shop, whose rooms were laid out around 27 px keys. On a phone, the Battle Tower clerk's card
(493 px tall) no longer fits above them and covers them by 45 px, and a guard in Rolling Dough sits under the bigger keys, so a tap on
him walked you instead. Main's full run went red on `battle-tower.spec.ts:113` and `zebra-home.spec.ts:102` (phone, both tries).
**The call (director):** inside a shop (`.town-inside`) the controls keep their old 27 px; the street keeps Eric's 44 px. This puts
every room back exactly as it was and played. 44 px inside the rooms comes back as its own job, with each room's cards and taps laid
out for it and stills for Eric first.
**The cause, fixed:** #1234's PR never ran the rooms' specs. `town.css` and `Town.tsx` now map to them in `e2e/areas.json`.

# Bramble the honey bear: his art, before his rules (Dec 27, 2026)

Art only: he is in no list, so no player can meet him yet. His code: `characters/bramble*.ts`, `effects/bramble-trap.ts`.

- **Nothing of his covers words:** his wand turns in beside his name, and a bubble should fly down under the name first.
- **Draw ahead when he's wired:** a first drawing costs up to 85 ms on a slowed phone (him), 71 (the wild bear), 58 (the net), then about 1 ms.
- **The wild bear on a phone:** move him onto the board during `WILD_LEAP`.
- **The honeycomb:** its 18 squares each play their own frames; play its `spread` and `dry` sounds once for the whole comb.
- **Reduced motion:** use `stillChange`, `stillBite` and the comb's `hold`.
- **The ride is a mockup, two ways** (`rides/honey-wand.tsx`: A on the handle, B in the ring), in no list. Eric picks one; it then needs its item, sound and measured cells.

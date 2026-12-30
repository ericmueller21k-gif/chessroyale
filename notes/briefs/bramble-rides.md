# Bramble's rides: the Honey Wand's own sound, and a unicycle

Read `rules-common.md`, CLAUDE.md, `.claude/agents/item-builder.md`, `docs/areas/shop.md` (boss crates and their rides). Branch `claude/bramble-rides`, from main.
Eric (Dec 30): "Need a rider for the bear as well … and a sound fx for it", then, told he has the Honey Wand: "I guess let's give him 2, an even rarer unicycle".

**Step 1: mock-ups. Then stop and message me; Eric says yes before any of it goes in.**
1. **The Honey Wand's sound.** Today `public/sounds/rides/honey-wand.wav` is a copy of the Magic Carpet's. Make its own: sticky, gooey honey, a soft wet stretch and a small bubble pop now and then, pleasant on a loop for minutes. Three takes. Synths live in
   `scripts/ride-synths.ts` (`npx tsx scripts/ride-sounds.ts`); his own `goo` and `strand` in `characters/bramble-sounds.ts` can be borrowed. Same length, loudness (about -20 dB RMS) and format as the others, no click where the loop joins.
2. **The unicycle.** The circus unicycle he rides himself (`characters/bramble-circus.ts`: berry-red rim, fork and saddle), as a ride for a pawn, drawn as the other rides are (`components/rides/`): the pawn sits on the saddle, the wheel and pedals turn as it
   rolls, it wobbles a little to keep its balance when still, a small trail that fits the circus. It must look worth more than the Honey Wand. In the item colors, sides, front and back. It has its own sound: a rolling wheel with a light squeak and a clown-bike jingle, two takes.
3. **Its chance.** One ride per boss crate today, about 0.4% for the Honey Wand (Transcendent 2%, then Mythic 20%): work out the exact numbers from `crates.ts`. Propose a split of the Mythic share, the Honey Wand 4 to the unicycle's 1, and write out both exact
   chances before and after, and what the crate's odds panel would say. Every other chance in the crate and in every other crate stays the same.

Stills on `stills/bramble-rides`: the unicycle large and at game size on light and dark, a white and a black pawn, five colors, side, front and back, beside the Honey Wand, and a GIF of it idle and moving; the sounds as .wav and .mp3 (three seconds or more of the loop played through). Check
them yourself first: nothing cut off, the pawn truly sits on it.

**Step 2, after my yes:** item, drawing, cells, feel, sound, the crate with two rides (a list, not a special case), the odds panel and the Handbook's odds, the Boss Crate shop's prizes, tests with fixed counts (`e2e/profile.spec.ts`), translations, CREDITS if needed.
Full lane (odds): a fresh reviewer after you. PR body `notes/pr-body-bramble-rides.md`.

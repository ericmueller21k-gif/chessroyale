# Ride sounds

Each ride's moving loop (Nov 14; `ride-sound.ts`, `RIDE_SOUND` in settings.ts). Made in code, no samples, by
`scripts/reel/music/rides.py --game <folder>` on branch `claude/trailer-v2` (files from `stills/trailer-v2`, commit 563afd02).
Mono WAV, 24 kHz, 16 bit, 1.2 s: one loop of exactly 1 s with 0.1 s of itself either side (loop 0.1 to 1.1 s), already low-passed.

| File | Ride | What it is |
|---|---|---|
| sawyer-dozer.wav | Sawyer's Dozer | a diesel's chug: twelve firings a second, its exhaust, the tracks ticking |
| boingo-pogo.wav | Boingo's Pogo | not a loop since Nov 15: its loop's 4 boings (low, mid, low, high) as one-shots back to back, 0.245 s each (cut from 2 ms before each boing's start, a 6 ms fade at its end), 0.98 s; one plays on each square you step (`RIDE_SOUND`'s `boings`) |
| puddles-mower.wav | Puddles' Mower | a small engine's putter (Eric picked the second of two sketches, Nov 15); commit 4390fa84 |
| ginger-sled.wav | Candy Cane Sled | jingle bells, shaken: three shakes a second, each a knock on three bells and the pellets rattling on (Eric, Nov 15: "Bells are good to go yes"); 48 kHz and not low-passed, as four fifths of a jingle bell is above 8 kHz, so it plays round the game sounds' 6 kHz softening (`bright`); commit 1bf323b6 |
| santas-sleigh.wav | Santa's Sleigh | a byte-for-byte copy of ginger-sled.wav (Dec 17: the sleigh is the sled's rig, and its sound is the sled's jingle bells) |

Dec 2, 2026 (Eric: sounds for every ride that had none): made in code, no samples, by `scripts/ride-sounds.ts --game` from
`scripts/ride-synths.ts` (each ride's recipe and Eric's notes there); samples and the redos on `stills/ride-sounds`. Mono WAV, 24 kHz,
16 bit, low-passed at 4.8 kHz (4 poles), leveled at or under the Dozer. A loop is the shape above (1.2 s, loop 0.1 to 1.1 s); a steps
file is its one-shots back to back (`RIDE_SOUND`'s `boings` and `lengthS`).

| File | Ride | What it is |
|---|---|---|
| moon-ride.wav | Moon's Ride | six soft twinkles a second on a pentatonic run, its star's fizz; no hum (Eric: "Just the sparkly is enough") |
| hollow-bulb.wav | Hollow's Smog | a round, low rumble (under 350 Hz) that swells once a second like a slow breath, a gust through it, three faint glints; no hiss |
| jefferson-giraffe.wav | Giraffe Gallop | a gallop: two strides a second, three hooves each |
| rodeo-bull.wav | Rodeo Bull | bucking: a heavy stomp of both front hooves, then a lighter one |
| log-roller.wav | The Log Roller | a hollow log rolling, its branch stub knocking round twice a second, quick feet keeping it moving |
| smudgy-brush.wav | Brush Ride | steps: two brush strokes (up, then back), 0.09 s each, one a square from the step's start |
| cheetah-shoes.wav | Cheetah Shoes | steps: four soft sneaker taps (left and right), 0.09 s each, one a square as the shoe lands (45 ms a square) |
| pen-pony.wav | Pen Pony | steps: four hollow wooden knocks (clip, clop), 0.14 s each, like coconut shells on wood, one a square as it lands |
| riding-chirp.wav | Riding Chirp | steps: four soft hops, 0.16 s each, a grasshopper's chirp on every other one, one a square as it lands (Eric, Dec 6) |
| alfil-howdah.wav | Alfil's Howdah | a baby mammoth plodding, two soft heavy steps a second, the throne's wood creaking and a small bell (Eric, Dec 6) |
| balloon-pup.wav | Balloon Pup | rubber balloon squeaks as it bends and its round paws' soft bonks (Eric, Dec 6) |
| bigboy-buggy.wav | Big Boy's Buggy | a baby buggy: wheels over cobbles, one squeaky wheel and a rattle toy (Eric, Dec 6) |
| folio-crane.wav | Paper Crane | paper wings flapping three times a second: a soft whoosh, the fold's snap and a crinkle (Eric, Dec 6) |
| shopping-cart.wav | Shopping Cart | wheels bumping over floor tiles four times a second, the wire basket rattling and the wobbly wheel's flutter (Eric, Dec 17) |
| robot-vacuum.wav | Robo Vac | an airy, whiny vacuum: the suction's rush and a little hiss from its vent, the motor's whine (1.1 kHz) easing up and down once a second, a faint hum and its side brush twice a second, 4 dB under the usual level (Eric, Dec 17: "quiet, how an actual vacuum sounds"; take B) |
| magic-carpet.wav | Magic Carpet | twelve twinkles a second on high bells (A major pentatonic, A6 to A7) at scattered times, glitter dusting through them, over a soft airy pad (Eric, Dec 17: "more like a sparkly thing") |
| skateboard.wav | Skateboard | the bearings up front, like one spun in the hand: a bright metal whir of tiny rings (2.6 to 4 kHz) swelling 12 times a second over a light roll, and a very faint sidewalk seam once a second (Eric, Dec 17: "almost like ball bearings, more like a wheel spinning"; take B) |
| rocket.wav | Rocket | a retro spaceship's engine: a buzzy 55 Hz drone through a resonant filter opening and closing twice a second ("wow, wow"), a slow beat in its hum and a thin warble over it (Eric, Dec 17: "an outer space kind of repetitive thing") |
| honey-wand.wav | Honey Wand | its own since Dec 30 (the Magic Carpet's until then): a low, soft hum (G and D) over a faint wet film, with one slow glub and one small drop a second, 2 dB under the usual level |
| unicycle.wav | Circus Unicycle | only its wheel: the tire's soft, low hum and a spoke's very light tick four times a second, 4 dB under the usual level (Eric, Dec 30: "make it something subtle like a wheel moving") |

The last four were remade on Dec 17 after Eric heard the first takes. Each has two takes, made by
`scripts/ride-sounds.ts <dir> --variants` (as `variants/<id>-A.wav` and `-B.wav`; also on branch `claude/ride-sounds-variants`).
Eric's picks, Dec 17: "vacuum and skateboard B, rocket A, Magic Carpet A."

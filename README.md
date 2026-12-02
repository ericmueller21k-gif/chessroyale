# Ride sounds: samples for the 13 rides that had none (Dec 2)

Eric asked for sounds for every ride that didn't have one yet. All 13 are made in code, with no samples and no licenses
(`packages/app/src/ride-synths.ts` on `claude/ride-sounds-all`; rendered with `npx tsx scripts/ride-sounds.ts <dir>`).
They're mono, 24 kHz, low-passed so nothing harsh sits above about 6 kHz, and leveled at or under Sawyer's Dozer.

**Listen first:** `all-rides.wav` plays every ride for 3 s with 0.5 s of silence between, in the order below (start times on the left).
Each `<ride>.wav` is a few seconds of riding. A loop ride plays 3 s of its loop. A step ride is walked 6 squares, rests, walks 6 more,
rests, then walks 10, at the town's walking speed of one square every 90 ms. `source/` holds the files the game would load.

| Starts at | File | Ride | Kind | What it is |
|---|---|---|---|---|
| 0.0 s | riding-chirp.wav | Riding Chirp | step | A soft hop on every square and a grasshopper's chirp on every other one. |
| 3.5 s | moon-ride.wav | Moon's Ride | loop | A sleepy, warm hum that breathes once a second, with three faint twinkles for its fizz. |
| 7.0 s | hollow-smog.wav | Hollow's Smog | loop | A soft, gloomy whoosh of smoke that swells and settles once a second over a low rumble, a quicker curl of smoke through it, and three faint glints. Redone Dec 2: the bulb is now the Cloud (PR #1055). Its game file keeps the ride's id, `source/hollow-bulb.wav`. |
| 10.5 s | smudgy-brush.wav | Brush Ride | loop | Brush strokes in the air: a long stroke, one back, then a flick, with a little bristle scratch. |
| 14.0 s | alfil-howdah.wav | Alfil's Howdah | loop | A baby mammoth plodding, two soft heavy steps a second, with the throne's wood creaking and a small bell. |
| 17.5 s | balloon-pup.wav | Balloon Pup | loop | Rubber balloon squeaks as it bends and its round paws' soft bonks. |
| 21.0 s | bigboy-buggy.wav | Big Boy's Buggy | loop | A baby buggy: wheels rumbling over cobbles, one squeaky wheel and a rattle toy. |
| 24.5 s | folio-crane.wav | Paper Crane | loop | Paper wings flapping three times a second: a soft whoosh, the fold's snap and the paper's crinkle. |
| 28.0 s | jefferson-giraffe.wav | Giraffe Gallop | loop | A gallop of long legs (two strides a second, three hooves each) over its lit mane's low, crackling flame. |
| 31.5 s | rodeo-bull.wav | Rodeo Bull | loop | Bucking: a heavy stomp, a lighter one and a snort, with a cowbell on his strap. |
| 35.0 s | cheetah-shoes.wav | Cheetah Shoes | step | A quick, soft sneaker patter: one tap a square, left and right. |
| 38.5 s | log-roller.wav | The Log Roller | loop | A hollow log rolling, its branch stub knocking round twice a second, and quick feet keeping it moving. |
| 42.0 s | pen-pony.wav | Pen Pony | step | A wooden knight's hollow clip-clop on every square, as it skips along. |

**Calls made from the drawings.** Three differ from the brief's guesses. The Paper Crane is Folio's folded paper bird, so it flaps
paper instead of whirring like a machine. Big Boy's Buggy is a baby buggy ("naptime on wheels"), so it has wheels and a rattle
instead of an engine. The Pen Pony is a wooden chess knight from Wrangler's animal pens, so it clip-clops like wood instead of
scratching like a pen. Moon's Ride is drawn as a puffy star now, so its twinkles are the star's fizz.

**Step or loop.** The town walks a square every 90 ms, about 11 a second. A step sound only works when it's short and light at that
rate, so the hop, the patter and the clip-clop are steps (each one-shot 0.16, 0.09 and 0.14 s, four of them cycling, as the pogo's
boings do). Plodding, galloping, bucking and rolling have their own rhythm, so those are 1 s loops, like the Dozer.

**Levels** (measured on the loop's 1 s, or on a 12-square walk; the Dozer for comparison):

| | RMS | Loudest 30 ms | Peak | Over 300 Hz (a phone's speaker) |
|---|---|---|---|---|
| Sawyer's Dozer | -20.1 | -15.3 | -3.8 | -23.1 |
| The 13 new rides | -21.5 or under | -16 or under | under -6 (bent under it) | -24.5 or under |

Nothing above 6 kHz (0.07% at most, in the brush and the crane), and every loop's end runs into its start exactly.

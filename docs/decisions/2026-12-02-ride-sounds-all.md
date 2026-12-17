# Ride sounds for the rides that had none (Dec 2, 2026)

**Eric:** "get sound bites for all the [riders] that don't have any yet." After the samples (`stills/ride-sounds`) and one round of
redos he OK'd eight: "the other sounds that you fixed also sound much better now."

**What changed.** Moon's Ride (its sparkle only), Hollow's Smog (the ride's id is still `hollow-bulb`), Giraffe Gallop, Rodeo Bull and
the Log Roller loop as the Dozer does. Brush Ride, Cheetah Shoes and Pen Pony play one short sound a square, as the pogo does. Each is a
file in `/sounds/rides/` (`RIDE_SOUND` in settings.ts). Riding Chirp, Alfil's Howdah, Balloon Pup, Big Boy's Buggy and the Paper Crane
stay silent until Eric listens again. Their recipes are in `scripts/ride-synths.ts`, and `ride-sound.test.ts` lists them as waiting.

**Calls made**
- **Files made in code, not made at runtime.** `scripts/ride-sounds.ts --game` renders each OK'd ride from `scripts/ride-synths.ts` into
  its file, as the Dozer's came from a script. The existing loop and steps code plays them with nothing new to run on a phone, and the
  recipes stay out of the app's bundle.
- **A steps sound can start on the step itself** (`on: "start"`). The brush's stroke fills the whole step, so it starts with it; the
  drawing's lift comes 63% of the way through.
- **Cheetah Shoes walk at 45 ms a square** (`RIDES.speed` 2), twice the pace of the sample Eric heard. They keep the same taps, leveled on
  a walk at their own pace, so 22 taps a second are no louder than the Dozer.
- **The level cap** in the test is the loudest Eric has already OK'd (the Dozer's RMS and peak, the pogo's loudest 30 ms), with nothing
  over 6 kHz but the sled's bells.

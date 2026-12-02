Eric, Dec 2: "get sound bites for all the [riders] that don't have any yet." After the samples and one round of redos he OK'd eight:
"the other sounds that you fixed also sound much better now."

**What changed for players**
- Eight more rides make a sound as your pawn moves on them, in the town and in a shop's room.
  - **Loops** (as the Dozer): Moon's Ride (its sparkle only), Hollow's Smog (a round, low rumble with faint glints), Giraffe Gallop (the
    gallop), Rodeo Bull (the stomps) and the Log Roller.
  - **One sound a square** (as the pogo): Brush Ride (two strokes, up and back), Cheetah Shoes (a soft tap as each shoe lands) and Pen
    Pony (a wooden clip-clop).
- Riding Chirp, Alfil's Howdah, Balloon Pup, Big Boy's Buggy and the Paper Crane stay silent until Eric listens again. Their sounds are
  made, but they're kept out of `RIDE_SOUND`.

**How**
- Each sound is a file in `/sounds/rides/<id>.wav`, made in code by `scripts/ride-sounds.ts --game` from `scripts/ride-synths.ts`
  (one recipe per ride, the five waiting ones included). The script isn't part of the app. The existing loop and steps code plays the
  files, so a phone has nothing new to run.
- `RIDE_SOUND` gets the eight entries. A steps ride can now play from its step's start (`on: "start"`, for the brush, whose stroke fills
  the step). That's one line in `ride-sound.ts`.
- Cheetah Shoes walk at 45 ms a square, twice the sample's pace. They keep the same taps, leveled on a walk at their own speed.
- Samples, the redos and the README: branch `stills/ride-sounds`.

**Changed checks, old → new**
- `e2e/town.spec.ts`, "rides (Oct 31; …)": "Cheetah Shoes walk silently" (no ride lines) → "Cheetah Shoes tap as they walk" (at least
  one `ride:boing:cheetah-shoes:N` line and no loop). Cheetah Shoes were the silent ride there; they have a sound now.
- New in `packages/app/test/ride-sound.test.ts`, "every ride has a sound (Dec 2)":
  - every ride in crates.ts has a `RIDE_SOUND` entry or is on the waiting list, and a waiting ride has no entry;
  - every ride's file is 16-bit mono in the game's shape, no louder than the loudest Eric has OK'd (the Dozer's RMS and peak, the
    pogo's loudest 30 ms), with under 1% over 6 kHz (the sled's bells excepted);
  - the brush plays from its step's start and alternates its two strokes.
- No `docs/rules/eric.md` guard changed.

**Tests:** typecheck passes. `ride-sound.test.ts` passes (28), as do the hunchess-rides, town-rides and internal-handbook tests (81) and
core (483). The changed town e2e test ("rides (Oct 31; …)", phone) passes locally in 1.1 minutes, on this container's newer headless Chromium.

**e2e on this PR:** town, sound, piece-sounds and shop (the ride-sound areas), plus the smoke set: 8 specs.

**Lane:** targeted. Decision: `docs/decisions/2026-12-02-ride-sounds-all.md`; area page: `docs/areas/town-square.md`.

# Ride sounds for every ride that has none. Opus, high (sound design in code, wiring). Samples first, then wire

Eric, Dec 2: "get sound bites for all the [riders] that don't have any yet." Not Fable (its usage is nearly out today): you.
Branch `claude/ride-sounds-all` from main. Read CLAUDE.md, `.claude/LESSONS.md`, `docs/decisions/2026-11-14-ride-sounds.md`,
`docs/decisions/2026-11-16-ride-sound-hard.md`, `packages/app/src/ride-sound.ts`, `RIDE_SOUND` in settings.ts, `packages/app/public/sounds/rides/`
(and CREDITS.md), `characters/birdie-sounds.ts` (a loop made in code), and each ride's item text in `packages/core/src/crates.ts`.
Rides with a sound now: sawyer-dozer, puddles-mower, ginger-sled, boingo-pogo, birdie-train. Without (check the list yourself; any added
since count): riding-chirp, moon-ride, hollow-bulb, smudgy-brush, alfil-howdah, balloon-pup, bigboy-buggy, folio-crane, jefferson-giraffe,
rodeo-bull, cheetah-shoes, log-roller, pen-pony.
1. **Design each one** from its look and text (Chirp's hop and chirp, the sleepy moon's soft hum, Hollow's flickering bulb, Smudgy's brush
   strokes, a howdah's swaying elephant steps, a balloon's creak, a buggy's engine, a crane's whirr, a giraffe's long steps, a bull's
   hooves, cheetah shoes' quick patter, a log rolling, a pen pony's scratchy trot...): `loop` (a continuous run) or `step` (one-shot per
   square), as the system already supports. **Made in code** (as Birdie's Train and the menu sounds are), or a CC0 sample only if code
   can't sound right (then credit it). Eric's rules for game sounds: never "obnoxious and sharp and loud": soft tops (nothing harsh above
   ~6 kHz), level at or under the existing rides' (measure against `sawyer-dozer.wav` and a move's knock), short steps.
2. **Samples first:** push WAVs to `stills/ride-sounds` (never docs/): one file per ride (a few seconds of riding: 6 steps or a 3 s loop),
   plus `all-rides.wav` (each ride 3 s, its name order in a README), and a README listing each with one line on what it is. Then STOP
   and report in 4 lines; the director sends them to Eric. Wire only after his OK (you'll get a message; he may ask for redos of some).
3. Wiring (after OK): `RIDE_SOUND.rides` entries, code synths in ride-sound.ts (or files), tests in the existing ride-sound tests (every ride
   in crates.ts with slot "ride" has a sound; levels under the cap), docs (the ride-sounds decision note, area page). Lane: targeted.
Commits end only with `Claude-Session: <your session URL>`. American English.

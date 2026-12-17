# Every ride has a sound, and a new one can't ship without it (Dec 17, 2026)

**Eric:** "we need to add sounds to every single vehicle in the game ... I'm in the grocery cart and there isn't one. So we just need to
make sure every riding thing has a sound associated with it."

**What changed.** The five crate riders (Shopping Cart, Robo Vac, Magic Carpet, Skateboard, Rocket) were the only silent rides. Each
now plays a loop while you move on it, made in code (`scripts/ride-synths.ts`), at or under the Dozer's level. The area pages describe
each sound.

**The cause, fixed.** `RIDE_SOUND.rides` must cover every `RideId` (`satisfies Record<RideId, …>`), so a ride without a sound fails the
typecheck. The test's `SOUND_TO_MAKE` escape list is gone. This replaces 2026-12-05-ride-sounds-reminder.md.

**Remade after Eric listened** (Dec 17: "The skateboard, rocket, carpet, and vacuum all sound like shit"; the cart passed). He asked
for a sparkly carpet, a repetitive outer-space rocket, a skateboard like ball bearings spinning, and a quiet vacuum that sounds real.
Each now has two takes. The game plays A, and `ride-sounds.ts --variants` renders both for him to pick (branch
`claude/ride-sounds-variants`). Picking B means pointing that ride's `make` at its B recipe and re-rendering.

**Calls made.** They're still made in code, which lets us tune each one to his words. Each loop is checked for a seamless wrap, its
level and its spectrum, since no one can listen here. The vacuum sits 4 dB under the others.

# Every ride has a sound, and a new one can't ship without it (Dec 17, 2026)

**Eric:** "we need to add sounds to every single vehicle in the game ... I'm in the grocery cart and there isn't one. So we just need to
make sure every riding thing has a sound associated with it."

**What changed.** The five crate riders (Shopping Cart, Robo Vac, Magic Carpet, Skateboard, Rocket) were the only silent rides. Each
now plays a loop while you move on it, made in code like the Dec 2 sounds (`scripts/ride-synths.ts`), at or under the Dozer's level.
The area pages describe each sound.

**The cause, fixed.** Every ride is now in `RIDE_ITEM_DEFS` (crates.ts), whose ids are the type `RideId`, and `RIDE_SOUND.rides` must
cover each one (`satisfies Record<RideId, …>`), so a ride without a sound fails the typecheck. The test's `SOUND_TO_MAKE` escape list
is gone. This replaces 2026-12-05-ride-sounds-reminder.md.

**Calls made.** All five are loops, since none of these rides hops. They ship without a listening round; any Eric wants changed is a
recipe tweak and a re-render.

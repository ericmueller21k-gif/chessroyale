# Every ride has a sound, and a new one can't ship without it (Dec 17, 2026)

**Eric:** "we need to add sounds to every single vehicle in the game ... I'm in the grocery cart and there isn't one. So we just need to
make sure every riding thing has a sound associated with it."

**What changed.** The five crate riders were the only silent rides. Each now plays a loop while you move on it, made in code like the
Dec 2 sounds (`scripts/ride-synths.ts`, rendered by `scripts/ride-sounds.ts --game`, at or under the Dozer's level):
- Shopping Cart: wheels bumping over floor tiles, the wire basket rattling, and the wobbly wheel's flutter.
- Robo Vac: a motor hum, the suction's rush, and a side brush sweeping.
- Magic Carpet: air swelling as it bobs, fluttering tassels, and a faint chime.
- Skateboard: wheels rolling on concrete and the sidewalk's cracks (front trucks, then back).
- Rocket: a deep, soft thrust roar, the exhaust's rush, and little crackles.

**The cause, fixed.** `RIDE_SOUND.rides` was a plain string map, and the test had a `SOUND_TO_MAKE` list that let a ride ship silent
(Dec 5). Every ride is now in `RIDE_ITEM_DEFS` (crates.ts), whose ids are the type `RideId`, and `RIDE_SOUND.rides` must cover each
one (`satisfies Record<RideId, …>`). If a ride has no sound, or a sound has no ride, the typecheck fails. If a ride is written in
`BASE_ITEM_DEFS` instead, the typecheck fails too. The `SOUND_TO_MAKE` list is gone. This replaces 2026-12-05-ride-sounds-reminder.md.

**Calls made.** All five are loops, since none of these rides hops. They ship without a separate listening round because Eric asked
for every ride to have a sound. Any he wants changed is a recipe tweak and a re-render.

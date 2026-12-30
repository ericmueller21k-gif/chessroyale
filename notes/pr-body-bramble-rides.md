# Bramble's second ride: the Circus Unicycle, and the Honey Wand's own sound

**What changes (admins only while Bramble is admins first)**
- **Bramble's Boss Crate holds a second ride, the Circus Unicycle.** The Transcendent spin stays at 2%: the Honey Wand 1.6% (was 2%), the unicycle 0.4%. Both always come in the five exclusive colors. His shop's card, the crate's row and its page list both, each with its own chance.
- **The unicycle's sound is only its wheel** (Eric: "something subtle like a wheel moving"). The Honey Wand has its own low, soft hum in place of the Magic Carpet's twinkle.
- **Only from Bramble's crate** (`only`): never in the Weekly Cup's prizes, the Welcome Crate, the Welcome Chest or the Forge Crate, and no HunChess colorway.
- A boss crate now has a list, `rides`, and a second ride's share is a setting (`BOSS_CRATE_RIDERS.rideShares`).
- The town's test crowd (`?crowdRides=`, anyone can ask for it) no longer picks the ride of a boss who is admins first.

**New text players see**
- Handbook, every boss crate: "and their Transcendent spin gives only their boss's own rides." (was "and their boss's ride is the only item in their Transcendent spin.") The line "When a boss has more than one ride, the crate's page shows the chance of each." shows only once players can meet such a boss; the internal handbook has it now.
- Every boss crate's page: "each color equally likely" (was "each equally likely"), and "Honey Wand and Circus Unicycle from this crate always come in …". All six languages; no native speaker has read them.

**Proof that no other chance moved:** main's core and this branch's, run side by side: 539 item chances in 21 crates, 2 differ (Honey Wand 0.02 → 0.016, unicycle 0 → 0.004). The Welcome Crate, Welcome Chest, Forge Crate, Weekly Cup rides and HunChess rides are identical. The new test in `crates.test.ts` compares every crate with and without the unicycle and pins the boss crates' old box chances.

**Checks changed (old → new)**
- `crates.test.ts`: a boss crate's items are the pool + `c.ride` → + `c.rides`; the ride is 2% → its boss's rides are 2% together; "no prize anywhere else" → but Bramble's; `only` items, no-crate rides and ride list → + unicycle; a boss's ride looked up by `c.ride` → `bossOfRide`. Added: old and new odds; 100,000 rolls; each boss has a ride with no share of its own.
- `boss-tokens.test.ts`: each crate holds `c.ride` → every one of `c.rides`. `town-rides.test.ts`: ride list + unicycle. `shop-words.test.ts`: added the colors line for one ride and for two. `handbook.test.ts`: added when the several-rides line shows.
- `e2e/profile.spec.ts`: 44 rides → 45. `e2e/shop.spec.ts`: Bramble's first prize is the Honey Wand → his prizes are exactly the Honey Wand and the Circus Unicycle (its title says so); Babur's colors line, the new words above. Neither is one of that file's checks named in `eric.md`.

**Lane:** full (odds). Please add `full-e2e`; a fresh reviewer is needed. Main at b1f76771 is merged in; `claude/fit-screens` also changes `Crates.tsx`, `Town.tsx` and `settings.ts`.

**Tests run here:** after the review and main, the typecheck and all of `packages/app/test` (5,316 passed, 4 skipped) and `packages/core/test` (724 passed). Before them, 9 e2e runs passed: Bramble's Honey Tree (phone, computer), the admin's ride list, boss tokens, the Mythic Crate, two other shops; they weren't run again. The whole e2e suite wasn't run. Looked at in all 8 key sizes and from all four sides in the town: stills on `stills/bramble-rides`, `stills/game/`. The sounds were measured (no click at the loop, under the loudest OK'd); only Eric can judge them by ear.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsMrJqzJTjYWeCS68x

# Chub & Chirp's burrow: their room and challenge intro

Eric, Dec 17: every boss needs "an actual building you can go into" and its own intro; for Chub & Chirp "honestly, you can just do whatever you want". Built from the mockup plan (`claude/boss-rooms-mockups`, PLAN.md §3).

## What players see
- **Go in** on Chub & Chirp's Grassland (was "Shop · Coming soon") opens their burrow: Hollow's cave recolored to packed earth with moss and hanging roots, a clover lawn for the battle spot (a carrot mark for them, a gold one for you), a roof of roots, and grass at the mouth. Hollow's tree, sled, heap, stocking, bulbs, telescope crack and advent calendar are gone. Their knoll and burrow arch, carrot crates, a carrot pile, shamrocks and flowers are in.
- **Bun & Bug** keep the shop in the dog's spot. There's no Boss Crate yet, so Talk closes the card and they say one of: "Mind the carrots. They're counted.", "Chirp sorted these. Don't tell Chub.", "Chub and Chirp are out hopping. They'll be back for supper."
- **Their challenge** (was straight to battle): a carrot lies at Chirp's feet. Chub says "Chub and Chirp, reporting for hops!" with Chirp's chirp. Chirp hops and kicks the carrot, which tumbles across (toss) and lands point first on the table's spot (thunk). The table pops up with its stools, and then Chub's carrot attack plays. Their wipe is a wave of shamrocks and grass rising up the screen, with a hop sound.
- **Fix that also reaches Chandy's Swamp:** Talk in a crate-less room whose scene doesn't say a line now has the Shopkeeper say one of `says` in a bubble. Before this, Chandy's frog said nothing.

## Code
`shops/hopper-art.ts` (Hollow's pieces recolored, his own things dropped, house parts cut, carrots drawn), `hopper-intro-art.ts` (the carrot, the shamrock wave), `intros/hopper.ts` (the intro as data), and one entry each in `SHOPS`, `ART` and `BOSS_INTROS`, placed right after Hollow's. The unions gain `"chubchirp"` and `"burrow"`. ShopRoom gets the `"burrow"` roof and the keeper's Talk bubble (`__shopKeeperSay()` hook).

## Changed checks (old → new)
- `boss-challenge.test.ts`, the homes with an intro: + `"hopper"`.
- `shop-room.test.ts`, the homes with an inside: + `"hopper"`.
- `intro-timeline.test.ts`, the intros as data: + `"hopper"`.
- `shop-talk-front.test.ts` ARTS: + `hopper`.
- None of these guards a rule in eric.md.

## Tests
- New: `e2e/chubchirp-home.spec.ts` (in by Go in, the banner, Talk's line on phone and computer; the challenge to the wipe, its beats, carrot and sounds) and `test/shop-hopper.test.ts` (the keeper's place and talk square, the room's pieces, the intro's beats and cues).
- Local runs pass: the typecheck, the touched unit tests, the boss kit, boss-smoke (hopper) and the new spec (3/3).
- Stills on `claude/room-chubchirp-stills` (`stills/`): the walk-in on phone and computer, beat sheets, the intro GIF, and the key-sizes sheets (walk-in light and dark, line beat dark).

Lane: targeted (room and intro as data, plus a small shared ShopRoom change). The `e2e/areas.json` area runs this spec and Chandy's.

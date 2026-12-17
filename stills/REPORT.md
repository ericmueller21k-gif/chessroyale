# Boss audit: buildings, challenge intros, hurt reactions, end-screen animations (Dec 17)

Read-only audit of `main` at 7053bfc9. Eric, Dec 17: every boss needs a building you can walk into, its own challenge intro there
(not the default walk-up), and its own celebration and defeat on the end screen; the Hidden Boss needs no intro and the Stranger no
building, but the Stranger needs his end-screen animations.

How it was checked: the kits were read in code (`npx tsx` over `BOSS_KITS`, resolving each moment the way `BossCharacter.tsx` and
`EndScreen.tsx` do); the town, the intros and the end screens were run on the dev server (stills in this folder); the character sheets
came from `npm run preview:characters`.

Key: **own** = its own drawing or intro; **shared** = it borrows another moment's animation or uses the default intro; **MISSING** =
nothing plays (it stands in its idle) or there's no building.

## The big one first: Battle Tower floors show 15 of 21 bosses standing still at the end

`components/EndScreen.tsx:94` (the tower floor's end screen, `Figure`) reads `kit.anims.defeat` / `kit.anims.victory` /
`kit.anims.smug` and, when the kit doesn't rename that moment, falls back to **idle**. Most kits don't rename it: the character's
animation is simply called `defeat` / `victory`. The normal end screen (`ResultDuo` → `BossCharacter.tsx:228 beatShot`, `kit.anims[x] ?? x`)
gets this right. So after any tower floor, won or lost, Boingo, Ginger, Grex, Hollow, Alfil, Chub & Chirp, Smudgy, Moo, Puddles, Babur,
Folio, Timber, Dash, Don Dough and Birdie just stand in their idle (still `02`; compare `01`, Ginger's defeat on the normal end screen).
Only Big Boy, Sawyer, Wrangler, Chandy, the Hidden Boss and the Stranger animate there. The tower's end screen also never plays a boss's
attack on your pawn after a loss (ResultDuo does).

## The table

| Boss | 1. Building you walk into | 2. Challenge intro in it | 3. While you beat it (hurt / rattled) | 4. Defeat on end screen (you win) | 5. Victory on end screen (it wins) | 6. Other gaps |
|---|---|---|---|---|---|---|
| Ginger | own: Ginger Igloo (`world.ts:302`) | own (icicle table, elves; `intro-fx/gingerbread.ts`, still `06`) | own / own | own (`01`) | own + attack | tower end idle |
| Boingo | own: Funhouse (`shops.ts`, clown) | **shared: default** (`challenge.ts:362-366` custom: false) | own / own | own | own + attack | tower end idle |
| Grex | own: Fireworks | own (`intro-fx/grex.ts`) | own / own | own | own + attack | tower end idle |
| Hollow | own: Hollow Peak | own (`intro-fx/hollow.ts`) | own / own | own | own + attack | tower end idle |
| Big Boy | own: Crib | own (`intros/bigboy.ts`) | own (`wail`) / own | own + own loop | **shared**: `giggle`, his check (`kits.ts:451`); no victory loop | — |
| Sawyer | **MISSING**: Woodshed in town, no inside ("Shop · Coming soon", `Town.tsx:1524`; no `SHOPS` entry) | **MISSING**: no room; challenge = "Leave the town square?" (`Town.tsx:1472`) | **MISSING** hurt (`idle`, `kits.ts:496`) / own | own + own loop | **shared**: `rev`, his entrance and check (`kits.ts:501`); no loop | thinnest sound pack (5 sounds); no Boss Crate |
| Wrangler | own: Stall | own (`intro-fx/pig.ts`) | **MISSING** hurt (`idle`, `kits.ts:538`) / own | own + own loop | **shared**: `taunt`, his entrance, smug and check (`kits.ts:543`); no loop | — |
| Alfil | own: Pyramid | own (`intros/alfil.ts`) | own / own | own | own + attack | tower end idle |
| Chub & Chirp | **MISSING**: Grassland in town, no inside | **MISSING**: no room, straight to battle | own / own | own | own + attack | tower end idle; no Boss Crate |
| Smudgy | own: Art Gallery | own (`intros/smudgy.ts`) | own / own | own | own + attack | tower end idle |
| Moo & Moon | **MISSING**: Meadow in town, no inside (still `03`) | **MISSING**: no room, straight to battle (still `04`) | own / own | own | own + attack | tower end idle; no Boss Crate |
| Puddles | own: Botanical Garden | **shared: default** (`challenge.ts:127-131`) | own / own | own | own + attack | tower end idle |
| Babur | own: Circus | **shared: default** (`challenge.ts:120-124`; still `05`: his line, then straight to loading) | own / own | own | own + attack | tower end idle |
| Folio | own: Folded House | own (`intro-fx/folio.ts`) | own (no hurt lines, `kits.ts:943`) / own | own | own + attack | tower end idle |
| Timber | own: Lumber Lodge (admin town) | own (`intros/timber.ts`) | own / own | own | own + attack | tower end idle |
| Dash | own: Kicks (admin town) | own (`intro-fx/dash.ts`) | own / own | own | own + attack | tower end idle |
| Don Dough | own: Rolling Dough (admin town) | own (`intros/zebra.ts`) | own / own | own | own + attack | tower end idle; no Boss Crate |
| Chandy | own: Swamp (admin town) | own (`intros/chandy.ts`) | own-ish (`stow`, rifle lowered) / own | own + own loop | **shared**: `fire`, his capture shot (`kits.ts:1274`); no loop | no Boss Crate |
| Birdie | own: Station (admin town) | own (`intros/birdie.ts`: hello, board pop, default wipe with his toot) | own / own | own (+ the Fall) | own + attack | tower end idle |
| Stranger | n/a (Eric: no building) | n/a | own (`hit`, `block`) / own | own + own loop | own + attack | none |
| Hidden Boss | own: The Walk-up | n/a (Eric: none; his room has its own summoning) | **MISSING** hurt (`idle`, `kits.ts:1203`) / own (`consult`) | own (`collapse` + mumbling) | own (`laugh`); **no attack on your pawn** (no `kingAttack`); no loop | — |
| God King | n/a: he's the crowd's champion, never fought | n/a | n/a | n/a (Eric, Nov 9: he's left off the end screens) | n/a | none |

"own + attack" = on a loss the normal end screen plays the boss's attack on your pawn (`ResultDuo.tsx`), then its victory.

**Eric thought one building was missing: three are.** Moo & Moon, Sawyer and Chub & Chirp have a home in the town but no inside.
Tapping the home shows "Shop · Coming soon", and challenging them leaves the town for a plain boss battle, with no walk-up at all.

## The fix plan (simple beats flashy: reuse first)

| # | Gap | What fills it | Size | Lane / helper |
|---|---|---|---|---|
| 1 | Tower end screen shows 15 bosses idle | `EndScreen.tsx:94`: use the same rule as the normal end screen (`overBeat` + `beatShot`, or `resultFigures`, from BossCharacter.tsx) so both screens read one rule instead of two hand-written ones. Optionally play the attack on a loss as ResultDuo does. One check in the end screen's spec: each boss's figure plays its defeat/victory. | XS (about 1 h) | god-king, Opus medium. **Do first**: it fixes 15 bosses at once. Light/targeted lane |
| 2 | Sawyer: hurt + victory | Draw `hurt` and `victory` (+ `loops.victory`) from his existing `pose()` (a recoil; a chainsaw rev held overhead), a victory sound | S–M (1–2 h) | characters, Opus high: `characters/sawyer.ts`, `sawyer-sounds.ts`, his block in `kits.ts` |
| 3 | Wrangler: hurt + victory | `hurt` (hat knocked askew) and `victory` (cap-gun twirl or a hat toss) from his `pose()`; `loops.victory` | S–M | characters, Opus high: `characters/pig.ts`, his `kits.ts` block |
| 4 | Big Boy and Chandy: their own victory | Big Boy: a short `victory` loop from his poses (a happy bounce, arms up; not his check giggle). Chandy: a `victory` (rifle raised, a fist pump) at each rifle stage via `_s<n>` twins as his other moments do | S each | characters, Opus high: `bigboy.ts`, `chandy.ts` (one helper for both is fine, or two) |
| 5 | Hidden Boss: hurt, end-screen attack, victory loop | Hurt: map `hurt` to `consult` (no new art); `kingAttack`: reuse his `slam`; `loops.victory: "laugh"` | XS–S | characters, Opus medium (he's admin-only: low priority) |
| 6 | Own intros for Babur, Puddles, Boingo | An intro as data each (`shops/intros/<boss>.ts` on `timeline.ts`, as Birdie's, the lightest: one signature beat with a prop, his line, his own wipe sound), flip `custom: true` in `BOSS_INTROS` | M each (2–3 h) | characters/god-king, Opus high, one helper per boss: `intros/<boss>.ts`, `<boss>-intro-art.ts`, its `BOSS_INTROS` entry |
| 7 | Buildings for Moo & Moon, Sawyer, Chub & Chirp, each with its own intro | A room each, as the newer homes were built: `<boss>-art.ts`, its `SHOPS` entry and shopkeeper, `e2e/areas.json`, its spec; then its intro as data (row 6's pattern). A mockup goes to Eric first. | L each (about a day, with art review) | characters + town, Opus high, one helper per building |

**Splitting the work.** Each helper owns one boss's files: `characters/<boss>.ts`, `intros/<boss>.ts`, `<boss>-art.ts`. The shared files
(`kits.ts`, `challenge.ts BOSS_INTROS`, `shops.ts SHOPS`) only get that boss's own block, so their changes merge cleanly. Within the cap of
two Opus helpers at a time, the order is: row 1, then rows 2+3, then 4+5, then row 6's three, then row 7's three (each after Eric's
mockup). Rows 2 to 5 are the boss lane (the boss kit plus one quick review). Rows 6 and 7 are targeted.

Not in scope, for the director: there's no Boss Crate for Moo, Sawyer, Chub & Chirp, Don Dough or Chandy (item-builder), and Folio
has no hurt lines.

## Stills (this folder)

- `01-boss-win-ginger-own-defeat.png`: the normal end screen, Ginger's own defeat.
- `02-tower-floor-boingo-idle.png`: a tower floor won. Boingo stands in his idle (the EndScreen.tsx:94 gap).
- `03-town-moo-home-no-go-in.png`: Moo & Moon Meadow's card: "Shop · Coming soon", no "Go in".
- `04-moo-challenge-leaves-town.png`: challenging Moo: "Leave the town square?", no intro.
- `05-babur-default-intro-5000.png`, `05-babur-default-intro-2500.png`: Babur's default walk-up, 5 s and 12.5 s after Fight (his line,
  then straight to loading).
- `06-ginger-own-intro-5000.png`, `06-ginger-own-intro-2500.png`: Ginger's own intro at the same moments (the icicle table, the elves
  bringing the board).
- `07-sawyer-sheet.png`: every Sawyer animation (no `hurt`, no `victory`).

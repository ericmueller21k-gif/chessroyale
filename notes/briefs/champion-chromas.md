# Brief: ten chromas for every champion (Dec 21)

Fresh helper. Opus, effort high. New branch from the Ninja's (it holds everything on main he needs; merge main in once #1601 merges):
`git fetch origin main claude/champion-ninja && git checkout -B claude/champion-chromas origin/claude/champion-ninja`.
Read `notes/briefs/rules-common.md`, docs/areas/god-king.md ("Champions"), the two champion decision notes, core `crates.ts`
(`ITEM_COLORS`), `.claude/LESSONS.md`. Before you start: `node scripts/impact.mjs <the files you plan to change>`.

Eric, Dec 21: "Now add 10 chromas to each champion, you get a random one when you buy the champion, same rarities as crate color scheme"

The director's calls (write them in one short decision note, docs/decisions/2026-12-21-champion-chromas.md):
- **The ten are the crates' nine colors with the crates' odds, plus one new.** Yellow, Sage, Opal, Cobalt, Midnight, Emerald, Oceanic,
  Pearl and Red keep `ITEM_COLORS`' names, hexes and weights, read from it, never copied. The tenth is **Inferno** (black cloth with
  molten ember edges), 0.5 like Pearl; Red and Yellow give up 0.25 each, so the ten total 100. Not Rainbow, Gold Leaf, Aurora or Galaxy:
  Eric promised those only from a boss's own crate (Dec 5). Not the HunChess gold and black: that's the Welcome Crate's.
- **The champion's own look stays** and is always yours with him; the chroma you get is a second look beside it.
- **The God King has none:** he's free, so he's never bought, and his pixels stay main's.
- This part draws them and lets testers see them. Buying, rolling and keeping one is the next brief (champion-shop.md): no server, no
  stored account data and no coins here.

Do:
1. **The data.** A `CHROMAS` list in core (id, name, hexes, weight; one place, beside `ITEM_COLORS`' reader) and, per champion, how each
   chroma recolors his palette: a palette change, never a redrawn sprite. His cloth takes the color, and his trim (the Ninja's sash and
   headband, the Wizard's silver and hat band) takes a partner color so the ten read apart and nothing disappears (a red Ninja's sash
   can't stay red). Opal, Oceanic and Pearl show both of their tones. Skin, eyes, beard, weapons' sparks and the board effects stay.
   Prefer one helper that shades a ramp from a color, with hand-picked exceptions where a color looks muddy.
2. **Both sides.** Every chroma has a black look too (Eric's rule: everything he shows comes in both colors), clearly darker than the
   white one and never mistaken for another chroma.
3. **Everywhere he's drawn**: the dock, the banner portrait, the board, the Last Stand, the result screen. The frame caches key by chroma.
   One client value beside `championId()` (`championChroma()`), which falls back to his own look for an unknown id.
4. **Testers:** a "Chroma" picker under "Champion" in Settings, Testing, and `?chroma=<id>`. Greyed with the God King on.
5. **The contract test** (`champions.test.ts`): every champion but the God King has all ten, each with a white and a black look; the
   weights total 100, the nine crate colors' names and hexes are `ITEM_COLORS`' own and so are the weights of all but Red and Yellow; every pair of his ten differs clearly
   in color (measure it in a perceptual space and choose a floor that the crate's own closest pair passes); the God King's pixels are main's.
   "Adding a champion" on the area page says he needs ten (the Baboon and the Goose come next, by their own helpers).
6. **Mockup first:** one sheet per champion (his own look and the ten, white and black, idle at 3x, each named with its chance), pushed to
   `stills/champion-chromas`; report it to the director at once and carry on without waiting. Then the key-sizes sheet for the battle scene
   with two very different chromas on, and Settings, Testing. Look at every cell.

Prove: typecheck, `champions.test.ts`, the boss-dock e2e champion test, `@perf` once with a chroma on, `node scripts/impact.mjs --diff`.
Lane: targeted. Push; PR body (at most 36 lines) to notes/pr-body-champion-chromas.md on claude/director-notes; report to the director
(session_01JuCWRvS8s1R844zXALBNfq) with send_message. About an hour.

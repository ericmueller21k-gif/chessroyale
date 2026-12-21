# Champions, part 3: ten chromas each

Branch `claude/champion-chromas`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-chromas.md`. The Storm Wizard and the Ninja each
have ten chromas beside their own look. Only testers can see them: Settings, Testing, "Chroma", or `?champion=ninja&chroma=opal`.

**The ten** (core `CHROMAS`): the crates' nine colors, with names, hexes and odds read from `ITEM_COLORS`, and Inferno at 0.5%. Red and
Yellow are 29.75% each to make room, so the ten total 100. Nothing rolls them yet: buying is the next job.

**How they're drawn** (`characters/champion-chromas.ts`): a palette change, never a redrawn sprite. The cloth takes the color and the trim
takes a partner: Red ivory, Yellow violet, Sage terracotta, Opal pink, Cobalt orange, Midnight pale blue, Emerald gold, Oceanic aqua, Pearl
lilac, Inferno molten orange. Black's look is the same colors, darker. The Ninja's few red drops have palette keys of their own now, so a
green sash never turns them green; his own look's colors are the same.

**Where they show:** the dock, the board, the banners, the Last Stand and the result screen. The cache of drawn frames goes by look. An id
the game doesn't know gives his own look. The God King has no chromas and his pixels still match main's.

**What a player sees change:** nothing. **New text, testers only:** "Chroma", "Your champion's colors, on this device. The God King has only
his own.", "His own" and the ten names. The picker is grayed with the God King on and keeps its size.

**Stills** (`stills/champion-chromas`, `stills/`): one sheet per champion; the battle at every key size with the Ninja in Inferno (White, dark)
and the Wizard in Pearl (Black, light); Settings, Testing at every key size; the Last Stand, banners and result with the Ninja in Emerald.

**For Eric to judge:** the Wizard's own look is already blue, so Cobalt is his closest chroma to it. Its orange trim is what tells them apart.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: also expects no chroma on the God King or the Wizard, and Pearl on
the Ninja. `champions.test.ts`: new checks for the odds, all ten in White and Black for each champion, every pair of looks at least 0.09
apart in OKLab (the crates' closest pair is 0.128), and Black's darker. Nothing removed.

**Run locally:** typecheck; `champions.test.ts`, `test-switches.test.ts`, `crates.test.ts`; the champion test in `boss-dock` on phone and
desktop (4 passed); `@perf` "a long boss battle" with the Ninja in Opal (passed). The impact map hints the full lane because `crates.ts`
changed: the change only adds a list there, and no roll reads it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv8AsecmnqCYs29j9y

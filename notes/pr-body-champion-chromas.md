# Champions, part 3: ten chromas each

Branch `claude/champion-chromas`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-chromas.md`. The Storm Wizard and the Ninja each
have ten chromas beside their own look. Only testers can see them: Settings, Testing, "Chroma", or
`?champion=ninja&chroma=opal&colors=secondary`.

**The ten** (core `CHROMAS`): the crates' nine colors, with names, hexes and odds read from `ITEM_COLORS`, and Inferno at 0.5%. Red and
Yellow are 29.75% each to make room, so the ten total 100. Nothing rolls them yet: buying is the next job.

**How they're drawn** (`characters/champion-chromas.ts`): a palette change, never a redrawn sprite. The cloth takes the color and the trim a
partner: Red ivory, Yellow violet, Sage terracotta, Opal pink, Cobalt orange, Midnight pale blue, Emerald gold, Oceanic aqua, Pearl lilac,
Inferno molten orange. The Ninja's few red drops have palette keys of their own, so a green sash never turns them green.

**Primary and secondary** (Eric, Dec 21): every look, a champion's own too, has two colorings. The player swaps them and the side they play
doesn't matter (`championLook()`). Before, the side picked a champion's own look. The God King's armor still follows the side.

**Where they show:** the dock, the board, the banners, the Last Stand and the result screen. The cache of drawn frames goes by look. The God
King has no chromas and his pixels still match main's.

**What a player sees change:** nothing. **New text, testers only:** "Chroma", "Your champion's colors, on this device. The God King has only
his own.", "His own", the ten names, and "Swap colors" with "Primary" or "Secondary" under it. All grayed with the God King on.

**Stills** (`stills/champion-chromas`, `stills/`): one sheet per champion; the battle at every key size with the Ninja in Inferno (primary,
playing Black) and the Wizard in Pearl (secondary, playing White); Settings, Testing at every key size; the Last Stand, banners and result.

**For Eric to judge:** the Wizard's own look is already blue, so Cobalt is his closest chroma to it. Its orange trim is what tells them apart.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: also expects the colors asked for. `champions.test.ts`: new checks for
the odds, all ten in both colorings with every pair at least 0.09 apart in OKLab (the crates' closest pair is 0.128), and the choice holding
on either side while the God King follows his. Nothing removed.

**Run locally:** typecheck; `champions`, `test-switches` and `crates` unit tests; the `boss-dock` champion test on phone and desktop. `@perf`
"a long boss battle" passed with a chroma on, before the swap was added. A look is worked out when first drawn, not at load (about 0.2 ms). `crates.ts` only gains a list that no roll reads.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv8AsecmnqCYs29j9y

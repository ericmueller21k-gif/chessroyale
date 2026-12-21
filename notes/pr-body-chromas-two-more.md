# Champions: two more chromas, Royal (2%) and Stained Glass (1%)

Branch `claude/chromas-two-more`, on top of `claude/champion-chromas` (#1604). Lane: targeted. Note:
`docs/decisions/2026-12-21-two-more-chromas.md`. Testers only for now: Settings, Testing, "Chroma", or `?champion=ninja&chroma=stained-glass`.

**Royal, 2%:** deep purple, gold trim, a crimson lining (the Ninja has no cloak, so his wraps are crimson). Secondary: near-black purple and old gold.

**Stained Glass, 1%:** the cloth is panes of emerald, amber, amethyst, ruby and sapphire, each with its own light and shadow, with thin gold
lines between and gold trim. Secondary: the same window at night, with silver lines.

**The odds:** Red and Yellow are 28.25% each (were 29.75%), and the other eight keep theirs. Twelve in all, exactly 100. Nothing rolls them in
this branch; the shop's branch (#1605) reads `CHROMAS`, so it picks both up.

**How Stained Glass is drawn** (`characters/stained-glass.ts`): one rule lays the panes on every champion's cloth, on each part before it's
turned, mirrored or rippled, so they move with him. Skin, hair, trim and weapon aren't touched, and a blow's flash covers the panes. It costs the
same per frame as any chroma (about 0.8 ms in Node), and each frame is drawn once and kept.

**For the champions being drawn:** nothing beyond `chromaLooks` with the cloth on keys of its own. A part painted again for each pose is named
`part:pose` (as `armL:…`), so its panes keep their colors.

**What a player sees change:** nothing yet. **New text, testers only:** "Royal", "Stained Glass".

**Changed checks (old → new), all in `champions.test.ts`:**
- The list: the crates' nine and Inferno → the nine and Inferno 0.5, Royal 2, Stained Glass 1. Red and Yellow: 0.25 less than the crates' → 28.25.
- "All ten, no two alike" → every one in `CHROMAS`, so all 24 looks are at least 0.09 apart. A look's keys may now also be a cloth key and its pane's number.
- New, for each champion: only his cloth is cut into panes, all five colors and the lines show, a part keeps its main pane's color through
  the idle, and a blow's flash covers the panes.
- `e2e/areas.json`: `stained-glass.ts` is under "the God King".

**Run locally:** typecheck; `champions`, `lazy-art-paint`, `test-switches` and `crates` unit tests. No e2e spec or `@perf` was run here.

**Stills** (`stills/chromas-two-more`, `stills/`): both chromas on both champions at 3x and at board size, a GIF of each in Stained Glass, the
battle at every key size (Ninja primary, dark; Wizard secondary, light) and Settings at every key size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtHMik8PTW5pFzpxCQ

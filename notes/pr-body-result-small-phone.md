## The result screen on a short phone, and the king attack inside the gutter

Light/targeted lane: markup and CSS that move or resize things, plus one value the row already reads (`--rd-l`). No new logic paths.

**What changed**
1. **Short phones** (`end-screen.css`, `@media (max-width: 899px) and (max-height: 700px)`): the same end screen, tighter. The gaps go
   12 → 6 px (6 → 4 inside a group), the screen's foot 14 → 8, the XP bar 80 → 68 px (its insides) and quest rows 42 → 38 px. Every box is
   still there in the same order. Among the key sizes only 360 × 640 is that short, so every other size is unchanged.
2. **The king attack on a loss** (`ResultDuo.tsx`): `--rd-l`, how far left of his feet the row keeps room for, now also takes his attack's
   frames (mirrored as drawn), so the row stands the whole attack inside the 16 px gutter the way it already did his figure.

**What players see**
- On a 360 × 640 phone, the result screen sits higher: both quest rows are on screen and Play again starts above the fold. A Battle Tower
  floor's result with two quest rows now fits whole.
- On a loss, the boss's attack never touches the screen's edge. Where the row is tight he and your pawn are drawn slightly smaller
  together (for example Hollow at 360: his box 152 → 145 px tall), so their sizes against each other don't change.

**Numbers (before → after)**
- 360 × 640, Hollow's loss, two quest rows: the rewards (XP, coins, both quest rows) end at 667 → 610 px, and the page is 791 → 720 px tall.
- A Battle Tower floor's result shares that block above its line and button. It ended 36 px below the fold (tower tickets note, item 12),
  and moves up 57 px plus one smaller gap, so it now ends about 27 px inside the screen. That's worked out from the shared block; I didn't
  shoot the tower itself, because a floor with quest rows needs the town walk.
- **Not fixed (left for the director):** the plain boss battle's result, with two stacked buttons and the bigger boss row, still runs
  80 px below at 360 × 640 with two quest rows (151 before). Closing that would mean putting the buttons side by side (Eric's Nov 25
  stacked buttons) or drawing the pair about half as big.
- The attack's leftmost painted px at 390 (iPhone 13; `scripts/frames-boss-result.mjs`, loss): Hollow went from −4 to 16. The Dec 5 note
  measured Big Boy, Grex, Smudgy, Timber and Wrangler at 7 to 14 px; all of them are now 16 or more. Every boss now, rounded: Hollow, Grex,
  Sawyer, Wrangler, Alfil, Smudgy, Folio, Timber and Chandy 16; Gardener 20; Birdie 22; Chub & Chirp 23; Big Boy and Babur 29; Don Dough
  33; Boingo 35; Ginger 44; Moo 47; Dash 60. At 360, the nine nearest the edge are 16 or 17. At rest, every boss stays 16 px or more from
  the edge and about 18 px or more from your pawn.

**Checks changed (old → new)** (neither guards a rule in docs/rules/eric.md)
- `e2e/boss-result.spec.ts`, the defeat (Hollow): the recorder also reads the painted left edge. New: on every frame of his attack, its
  painted left ≥ 16 px (before, only "never passes your pawn" was checked during the attack).
- `e2e/quests.spec.ts`, "a game that finishes quests" (phone): new block at 360 × 640 with the two quest rows: one 6 px gap between every
  container (endGaps), and the rows' foot at least 50 px higher than at 360 × 701 (full spacing). Play again is still there.

Run locally (phone): `boss-result.spec.ts` "victory and defeat screens" and `quests.spec.ts` "a game that finishes quests" both passed
(1.6 min). CI runs every spec, because `end-screen.css` is a shared foundation. Key sizes: only the small phone changes, and the other seven
look the same. On the sideways tablet (1024 × 768), Home was already below the fold before this change, and this PR doesn't touch it. `npm run typecheck`: clean. Decision: `docs/decisions/2026-12-06-result-small-phone.md`; area page
`docs/areas/bosses.md` updated. The key-sizes sheet and a before/after still were made locally under `stills/` (not committed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

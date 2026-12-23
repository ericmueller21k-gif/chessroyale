# First hour fixes: five small changes from the fresh-eyes report

Branch `claude/first-hour`. Read `rules-common.md`, `wave2-common.md`, `docs/rules/writing.md`, `docs/rules/eric.md`, then the report
`reports/fresh-eyes-2026-12-23.md` on branch `review/fresh-eyes` (pictures on `stills/fresh-eyes`). Build only these five:

1. **The wrong "A draw"** (its bug 3). Cut from a 50 v 50 against Bots, close "Why you went out", tap "Skip to your result": the result must say
   "Out at move 26" with your place under it, as the Dec 3 decision (first-50v50) says. In `Results.tsx`, `outAt` needs `podium && !left`. Look at every way
   to leave after a cut (Skip to your result, Home, online too) and at a real resignation, whose words stay. Add a check that fails today.
2. **Bots vote Rapid in a player's first 3 games** (change 4): `steadyVoteOption` in `packages/core/src/votes.ts`, already used for Strong and Normal.
   Check the server's `steady` path too: the same games, nothing more.
3. **The daily reward's button opens the crate you hold a key for** (change 6): "Open it now" goes to that crate, and crates you can open are listed first.
   The Welcome Crate still opens at level 5 (Eric's). If no key: today's button. No box or button changes its place or size.
4. **Squads' three tips start once the round's card has gone** (change 7). Eric designed the tips on Nov 5: only their start moves.
5. **The 50 v 50 shows ties as ties** (change 8): equal points share the best place ("T1") in the live table and in your own place. The order, the cuts, the
   final places and the pay don't change. Leave out the "Most of your team found it too" line. If "T1" doesn't fit a column at 360 px, tell me before widening it.

Not yours: the tutorials (their own helper has them), the Welcome Crate's box, the queue, names at sign-up.

The claude/shop-odds and claude/bonus-crate-opens branches also change `Crates.tsx`: keep your lines there few. The languages branches move words: use the
words where they are on main.

Targeted lane, light where it can be. Every screen you change is looked at in every key size (`scripts/key-sizes.mjs`). Push, write
`notes/pr-body-first-hour.md` (40 lines at most, decision note under 250 words), and message the director the sha.

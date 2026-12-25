**The same part looks the same everywhere, part two** (job 22, `same-parts`; after #1810)

**What a player sees**
- **The end page's "Item scoresheets" window is over the whole page.** On phones and upright tablets the gear and Download PGN drew over it, the board wasn't dimmed, and on a tablet the board covered the bottom of its Close button. The window opened inside the quest box, which is a drawing layer of its own; it now opens on the body, as the ranks sheet does.
- **Back keeps its place** on the Ladder, Events and Past winners: 20 px from the top on a phone (was 10), 28 on a computer (was 24), as Friends, Settings, Boss Battle, Handbook and Profile. The Ladder's list keeps its width and loses 10 px of height on a phone. The shop's pages and Trade are unchanged.
- **Tabs:** the profile's Crowd / Boss Battle strip is Settings' and Friends' size (44 to 48 px, words 13 to 14 px). What's under it starts 4 px lower.
- **Window titles:** Quest complete!, Item scoresheets and Your day streak have the shop windows' yellow title (they were white).
- **Rows that open a page:** "View public profile ›" has its › beside its words (it was at the far edge); Tutorials has one now.

**Words:** none changed but that ›.
**Left as it is:** the crate picture's "‹ Crates", from the crate room Eric approved on Dec 2.

**Tests:** 1 added (`scoresheets.spec.ts`: the window is over everything, on a phone and an upright tablet; it failed before the fix). No existing check changed or removed. Run here: `public-profile`, `tutorial-kit`, `scoresheets` (84 passed), then `events`, `home-ranked`, `sizes` with Back moved (44 passed, 4 skipped). On today's main (e1c104f65): the typecheck, the app's unit tests (4,943 passed), `scoresheets` and `public-profile` (40 passed).
**Lane:** light (CSS and markup, and one window's place in the page).
**Stills:** branch `stills/same-parts`: `part2-sizes`, `part2-back-sizes` at every key size; `part2-scoresheets-window` before and after.
**Decision:** `docs/decisions/2026-12-24-same-parts-2.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRugVYLwajbCi37cV6K

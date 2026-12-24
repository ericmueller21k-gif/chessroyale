**The same part looks the same everywhere** (job 22, `same-parts`)

Every scene, page and pop-up was opened on a phone and a computer, in light and dark, and each button, ✕, title, tab, price, bar, empty line and row was measured. The odd ones out now match the kind most screens use.

**What a player sees**
- **Light mode: the main button is home's gold with dark words** everywhere (Play again, Find a player, Random boss fight, Sign in, Back to the dungeon). It was brown, mostly with white words. Dark mode keeps its colors. A greyed one still reads as greyed, and the keyboard ring shows. Commit `bdace1fb4` holds this alone.
- **One ✕**: the front door's 44 px box, in the match options, Town settings, the scoring window, the chat sheet and the dungeon's map (which had a white "Close" button).
- **One page title**: 17 px in the page's own color. Ladder, Events, Past winners and Trade were 19 px on a phone; the Handbook's and the queue's were gray. On a computer the Events pages' titles are centered like the rest. The Ladder keeps its larger left title (Eric's mockup).
- The games' buttons have the front door's 14 px corner (was 12).
- The champions' Use, Open and Close have the shop's ▶. Past winners' empty line sits mid-page, as Events' does. The welcome capsule's bar has a round end.

**Moves:** the chat sheet's lines start 12 px lower, so the ✕'s box clears the gear. In every other scene and page nothing moved but the titles themselves (each part's place compared before and after).
**Words:** none new. The dungeon map's "Close" is now a ✕ with the same spoken name.

**Still brown in light mode** (they read `--accent`, unchanged): the bolts and unread counts in a game, the chosen vote's frame and poll bars, "waiting" dots, the host tag, boss tags and bars, the ready power's pill, chosen quick-chat tab, the invite +, your mark in Squads, the maintenance bar, the RP bar.

**Tests:** no check added, changed or removed: looks only. Run here: `champion-capsule`, `events`, `match-menu`, `crowd-scoring` (38 passed, 2 skipped) and the typecheck. `end-screen.css` is shared, so CI runs every browser spec.
**Lane:** light (CSS and markup).
**Stills:** branch `stills/same-parts`: `gold-*`, `close-*`, `titles-*` before and after, `sizes-1` and `sizes-2` at every key size.
**Decision:** `docs/decisions/2026-12-24-same-parts.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRugVYLwajbCi37cV6K

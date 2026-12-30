# The blacksmith, made good (etchings, part A)

Read `rules-common.md`, CLAUDE.md, `notes/explore-etchings.md` (the report this comes from: its numbers are used below), `docs/areas/scoresheets.md`, `docs/rules/eric.md`, `docs/rules/writing.md`. Branch `claude/etchings-blacksmith`, from main.
The drawings Eric said yes to: `git show origin/claude/explore-etchings:stills/etchings-look/mock-1-window.jpg` (and `mock-2-forging.jpg`, `mock-3-first-etching.jpg`).

Eric (Dec 30), asked whether to build it like the drawings with "etching" for "scoresheet": "yes please fix away do anything to this feature to make it better tbh". So use your judgment inside this brief, keep it simple, and write each call down.
`TRACKERS.enabled` stays false: only admins see it until he has tried it.

1. **The first etching** (change 1): the quest window sends a new player to the crate first and the blacksmith second; the empty picker says why it's empty and has a button that opens the Forge Crate. "Go there" ends with the walrus's window open, not at the shop door. A kept Forge is where the words say it is.
2. **One word** (change 2): "etching" everywhere a player reads "scoresheet", in six languages; the walrus says what it does in one plain sentence, translated; the button says what happens. "Forge" isn't five things. Code names and stored names stay. Opposites no longer read alike ("Queens taken" beside "Captures with a queen").
3. **The terms before you pay** (change 3): no trading for 30 days; it counts online games against people while you wear it. Short: Eric wants one sentence to a box. "Wear it" on the reveal.
4. **The walrus does the work** (change 6): he hammers the item on his own anvil with the animation he has, with his lines and a hammer sound that fits him (his idle hammering gets it too, soft, with distance as other town sounds). One flow, not two reveals in a row: the tier and the etching land in one moment.
5. **The small looks** (change 8).

**Not yours:** what shows in a game, on the end page and on profiles (part B, `claude/etchings-in-game`, `DuelEtchings.tsx`, `EndScoresheets.tsx`, the profile). The list of etchings itself (change 4) comes to you later by message, once Eric has seen it: rename only in point 2 for now, and keep the ids. Wherever you change a word part B also shows, yours is the word; keep to `i18n/scoresheets` keys that exist so the two merge.

**Lane: full** (odds, coins, stored items). Prices, odds, slots and the server's rules don't change here. A fresh reviewer after you. Tests for each fixed dead end; the paid path (buy, tier, item, replace, an answer lost in the middle, closed half way) played on a phone and a computer; all 8 key sizes, light and dark, six languages.
**Early look:** the window, the forging and the first etching, phone 390x844 and the whole page at 1366x768, on `stills/etchings-blacksmith`, with a GIF or short video of the hammering; message me. Carry on meanwhile.
**Deliver:** key-size sheets, area page, decision note, PR body `notes/pr-body-etchings-blacksmith.md`, a message with the sha.

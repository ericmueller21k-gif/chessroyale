# The clean-up: ten helpers, ten sections (Dec 31)

Eric, today: "go through the entire code base, section it off, and what they're looking for is if they can remove any code that's redundant, that's
still sitting there … But I don't want us removing lines that actually have a purpose. … maybe there's just large chunks that are totally worthless
now after some overhaul."

Also read `notes/briefs/rules-common.md` (this branch), CLAUDE.md, `docs/rules/eric.md` and the area pages of your section.

## The goal
Less code that does nothing, and **a game that plays, looks and sounds exactly the same**. A line that might have a purpose stays. A smaller clean-up
that is certain beats a bigger one that's likely. Ten thousand useless lines left in cost nothing tonight; one useful line taken out costs Eric a bug.

**The bar since 16:25Z (Eric: "this might be more risk than reward"): only chunks that are big AND proven dead by running the game get merged.** No small edits for
their own sake. Big removals in commits of their own. When no big chunk is left, stop and report.

## What to take out
1. Files, functions, components, types, settings, words, styles and assets **nothing reaches any more**.
2. **Whole chunks an overhaul left behind** (the big wins, look for these first): the old way of doing something still there beside the new one. The
   histories (`docs/history/`, `docs/decisions/`, `git log --stat`) say what replaced what.
3. Branches that can never run: a condition that's always true or false, a fallback for a case the code above rules out, a parameter every caller
   passes the same way or none reads, state that's written and never read.
4. The same thing written two or more times, when the copies do **exactly** the same and one can serve all with no new options. Not when they only look alike.
5. Comments about code that's gone, and imports, props and exports left over. (An export used only in its own file: just drop the word `export`.)

Not wanted: rewriting for style, renaming, new abstractions, new dependencies, shorter-but-cleverer code, reformatting.

## What looks dead but stays
- **Switched off on purpose:** anything behind a setting that's off or admin-only: `RUSH` and all of Rush (others are working there: nobody touches a
  `rush` file or its settings), `TUTORIAL.live`, `TRACKERS.enabled`, `PAYMENTS.*`, trades, `GLOBAL_CHAT_BOTS`, `LAUNCH.*`, `SHOP_FREE`, `RESIDENTS.*`,
  `INVENTORY.deleting`, `FIT_WINDOWS`, `BOSS_ADMIN_FIRST`, admin tools, test switches, hidden puzzles, Auto chess, Classic (Eric will rework it),
  the Abominable Snowman, everything on `claude/opening-day` (#1846).
- **Anything that reads stored data:** old rows in D1, Durable Object storage, replays, `localStorage` keys, old item ids, migrations, the clean-ups
  of old keys. Leave them, even when nothing writes that shape today. The same for the protocol's optional fields and its answers to a page from
  before a deploy.
- Safety code: limits, checks of what a client sends, fallbacks for a slow or lost connection, for no WebGL, for Safari. "It never happens" isn't proof.
- Scenes (`?scene=`), previews and scripts that a doc, `package.json`, a workflow, a test or an agent's file names; generators whose output is in use.
- Licenses and credits. Anything a check in `docs/rules/eric.md` guards, and **every guard test**: never edited or removed.
- Things reached by name: `import()` and `import.meta.glob`, registries keyed by id, class names put together from parts (`tone-${x}`), `data-*` read by
  tests or CSS, animation names, words picked by a built key (`t(\`boss.\${id}\`)`), files fetched by a built address. Search for the parts too.
If you can't tell in five minutes, leave it and write one line in your "left alone" list.

## Tests
A test goes only with the dead code it tests, and only when it tests nothing else. Otherwise no test is removed, loosened or reworded. A test that fails
after a removal means that the code had a purpose: put it back.

## Proof, for each removal
1. A search of the whole repo for the name and its parts (app, server, tests, e2e, scripts, docs, workflows, JSON, CSS, HTML).
2. `git log -S<name>` when it's more than a few lines: why it was there and what replaced it. Name that in the commit message.
3. For the app: build before and after (`cd packages/app && npx vite build`). For code nothing reaches, the built files must be the same, or smaller by
   exactly what you took out. Where a built file changes otherwise, say why.
4. For anything a player could see: before and after stills of the screens it's on, compared pixel by pixel (`scripts/key-sizes.mjs --scene <id>`, one at
   a time), at least at 390x844 and 1366x768.
5. `npm run typecheck` and the unit tests of the packages you touched, at the end and after each big removal (split with `--shard`, run in parallel).
6. **Before a big chunk goes (over about 50 lines, or anything a doc or an old note calls dead): run the game.** Eric, Dec 31, after the old town renderer's rooms
   half turned out to be live in the Battle Tower tutorial's lobby: "That's why we have to be careful." A search or a note isn't proof, the director's word included.
   Put a temporary throw or log in the chunk, then open what could reach it: the five tutorials (`/?tutorial=…`), the town, a shop, the dungeon, the Tower, each mode's match and end page, the
   scenes and previews of its area, as a guest and as an admin, phone and computer. It must never fire. Name in the commit what you opened. Any doubt: it stays.
Commit in small steps, one kind of thing each, so one can be taken back alone.

## A starting list
`notes/lean/knip.txt` (this branch): 34 files, 177 exports and 185 types that an import scan finds unused, with its settings in `knip.json`. **It's wrong in
places** (globs, workers, files made by scripts: the sidekicks and `src/dev` previews, for example). It also can't see what only tests use: look for that yourself,
as it's often the bigger part. Don't add the scanner to the repo.

## Sections: change only your own files
Tests of a section belong to it. `styles.css` and every other `.css` file is number 7's, `packages/core/src/settings.ts` is number 9's,
the words (`i18n/`) are number 6's, `e2e/` is number 10's (but delete your removed files' own lines in `e2e/areas.json`). What you find in another's files goes in
your report's "for others" list, never in your branch.

1. **Rooms of the town:** `packages/app/src/town/shops/`, `town/houses/`, `world/`.
2. **The street and the dungeon:** the rest of `packages/app/src/town/`, `colosseum/`, `dungeon/`, `dungeon-tokens/`.
3. **Bosses as figures:** `packages/app/src/characters/` without the shop champions (`champion-*.ts`, `champions-all.ts` and the twelve in
   `READY_CHAMPIONS`), the God King (`godKing.ts`, `components/GodKing.tsx`), the bosses' own components (`components/Stranger.tsx`, `Sawyer.tsx`, `Bramble.tsx`, `BossPowers.tsx`, …).
4. **Champions, items and crates:** the shop champions' files, `champion-*/`, `components/Items.tsx`, `components/rides/`, `components/tokens/`, `item-*`,
   `ride-*`, `crate-open/`, `claw/`, `scoresheets/`, `welcome-chest/`, `screens/Crates.tsx`, the locker, trades, finishers.
5. **The match:** `solo.ts`, `net.ts`, `game.ts`, `board/`, `squads*.ts`, `duel*.ts`, `tower*.ts`, `two-boards.ts`, `recluse-*.ts`, `speech*`, the match screens (`Play`, `Hud`,
   `Boss`, `Crowd`, `Duel*`, `Squads*`, `Recluse2`, `TowerBar`, `TwoBoards`, `Queue`, …) and `components/` that aren't 3's or 4's.
6. **The front door:** `App.tsx`, the other `screens/`, `tutorial/`, `handbook/`, `events/`, `home-art/`, `autochess/` (kept, but its own leftovers can go), `dev/`, `sizes/`, `fit/`,
   `account.ts`, `friends.ts`, `chat.ts`, `payments.ts`, `sound.ts`, `music.ts`, `scenes.ts`, `scene-views.tsx`, the other files at the top of `src/`, and **`i18n/`** (words no code asks for go from all six languages).
7. **Styles:** `styles.css` (38,900 lines) and every other `.css`. Rules for classes, ids, attributes and variables that no code writes; rules always beaten by a later
   one of the same or higher weight in the same place; keyframes nobody names; the same block written twice. The biggest single file in the repo: take it section
   by section. Proof here is by pictures too: every scene in `scenes.ts` at 390x844 and 1366x768, light and dark, the same before and after to the pixel (freeze the animations).
8. **The server:** `packages/server`, `packages/anticheat`, `packages/maia-worker`, `engine/`, `wrangler.jsonc`, `.github/workflows`. The most careful section: money, accounts, sign-in,
   fair play. Only code nothing can reach; no route, table, column, binding, cron or stored shape goes. A route no page of ours calls: list it, don't remove it.
9. **Rules and settings:** `packages/core`, `packages/chess`, `packages/sim` (without Rush). A setting nothing reads goes, with its comment. Results of matches stay the same: the
   existing tests, plus the same seeds played before and after where you touched the runner or a boss.
10. **Tests and tools:** `e2e/` (helpers no spec uses, options nobody passes, the same helper written in several specs), `scripts/`, `package.json` scripts and dependencies, `packages/app/public` (files
   nothing fetches: list anything over 100 KB before removing it), `mockups/`, `public/`, `stills/`, `reports/`. For pictures in `docs/`: no removal, only a list of those no document links, with sizes. Tests that check the same thing twice: a list, no removal.

## Teams
You work in pairs: 1 and 2, 3 and 4, 5 and 6, 7 and 8, 9 and 10. When both are finished I send you your partner's branch: read every removal in it as somebody who thinks it's a mistake, and try to
prove that something still needs it. So leave a trail your partner can follow.

## Deliver
- Your own branch from main, pushed at each real step. No PR: I join the branches and run the whole test suite on them.
- **By 19:00Z your first finished round** (stop earlier when you're down to crumbs). If a big chunk is only half proven by then, leave it out and say so.
- A report to me by message, at most 40 lines: lines removed (`git diff --shortstat origin/main...HEAD`), the five biggest things and what had replaced each, tests removed with their code, what you
  ran, "for others", "left alone, somebody should decide". The full list goes in `docs/decisions/`? No: only in your commit messages.
- Update an area page only where it names something you took out.

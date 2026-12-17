# Scoresheets build, part 2 of 4: the screens (Opus, high; targeted lane + every key size)

Effort high: new screens with logic and an animation. Part 1 (PR #1441, branch `claude/scoresheets-core`: settings `TRACKERS`, core
`scoresheets.ts`, `/api/shop/forge`, `/api/locker/forge`, `locker.scoresheets {etchings, forges}`, a crate open's `etching`,
`crateEtchingOddsLine()`) is merging; branch from it, and merge main into yours once it's on main. Everything stays behind
`TRACKERS.enabled` (off: admins only), so admins see it all.

## Read first
CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, docs/areas/{scoresheets,shop,town-square,
screen-containers}.md. On `claude/director-notes`: `notes/briefs/item-trackers.md` ("THE DESIGN NOW" and every section after it).
The mockups are the look Eric approved: branch `claude/forge-mockup` (forge-mock.tsx/.css, `forge-swords.ts` with design C, the walrus
`characters/sidekicks/walrus.ts`, the `forge` piece in `town/shops/pawnshop-art.ts`, scenes `forge-*`, `scripts/forge-mockup.mjs`) and
`claude/scoresheet-mockup` (`src/scoresheet-mock.tsx`, scenes `scoresheet-*`). Their stills are on `stills/forge-mockup` (swords/, phone/,
computer/, videos/) and `stills/scoresheet-mockup`. Build the real thing from them; reuse their art and data, not mock wiring.
`node scripts/impact.mjs <files>` before starting.

## What to build
1. **The walrus and his forge in the town shop** (the room's second keeper, the forge in the seasonal stall's corner, as mocked).
   Tapping him opens **the Forge window**: his line, the quiet italic "which items" line, the 4 tier odds rows, the Forge button at the
   bottom with the price; greyed in place with the reason when you own no forgeable copy or are short of coins; refused where crates
   can't be bought (Belgium), as the crate shop does. Unused forges you own show here too ("Gold Forge", use it).
2. **The forge moment** (design C, the Checkered Blade, king's-crown pommel): the dull sword, RankUp's light builds, bursts, the sword in
   its tier's color and the tier named. No lightning. Then **the item picker**: your forgeable copies, the others greyed in place with
   the reason ("Welcome items can't be forged"); on a full item, pick what to replace (the confirm names what's lost). Then **the anvil**:
   the sword comes down on the item and the etching is named. Closing early leaves the forge in your inventory.
3. **The item card's Scoresheet plate** (cream, "SCORESHEET" over its etchings, the crate one marked "In game"; "4/3" when it is) in the
   Locker, profiles and trades. **Locker tiles:** the small mark in the bottom-left corner; a copy with etchings never stacks.
4. **The end page:** one "Item scoresheets ›" line when a worn copy counted this game, opening a popup of each worn item's etchings with
   their +N. If the result doesn't carry this game's counts, add the smallest server read (the game's `etching_games` rows for you).
5. **Crate openings:** a won item with an etching shows it on the reveal; the odds panels add `crateEtchingOddsLine()`.
6. **The Handbook** (`packages/app/src/handbook/content.ts`): one short section on Scoresheets and the Forge, including which items can
   be forged. The internal handbook too (`npm run handbook:internal`).

## Checks
Every key size for each new screen (`node scripts/key-sizes.mjs`, `--scene` for scenes: add real scenes for the Forge window ready and
greyed, the moment, the picker, the anvil, the card plate, the end-page popup), light and dark. A new `e2e/scoresheets.spec.ts` with a
few focused checks (buy a forge as an admin, use it, the card shows it), mapped in `e2e/areas.json`. The animation watched frame by frame
(`npm run frames:boss`-style or Playwright video at real speed). Decision note ≤250 words; update docs/areas/scoresheets.md.

## How
Branch `claude/scoresheets-screens`. Push work in progress at each real step. When done, send your report to "@parent" with
send_message, including the PR body (≤40 lines; player-visible changes; changed checks old → new) as text, and the key-size sheets' paths
(push them to a `stills/scoresheets-screens` branch). Don't open a PR. Waiting: `timeout 590 bash -c 'until <done>; do sleep 30; done'`.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond the report, or read
auth/config files. Never force-push or rebase a pushed branch. Commit messages end only with the Claude-Session line. American English.

# Scoresheets build, part 4 of 4: the "Item Forger" quest and the Forge Crate (Opus, xhigh, alone; full lane)

Effort xhigh: quests, item grants and stored data. Parts 1 (#1441) and 2 (#1442) are on main; part 3 (in game) is a separate open PR
that doesn't touch quests. Branch from main. Everything stays behind `TRACKERS.enabled` (off: admins only).

## Read first
CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, docs/areas/{scoresheets,shop,payments,accounts,hub}.md
and whatever page covers the daily quests. On `claude/director-notes`: `notes/briefs/item-trackers.md`, above all "Eric (Dec 16 late):
changes after the forge mockup" (it replaces the earlier "first quest" section: no coins). The approved look: `stills/forge-mockup`,
`swords/quest-item-forger-phone-light.png`, `swords/quest-item-forger-done-phone-light.png`, `swords/forge-crate-reveal-phone-light.png`
(and the mockup code on `claude/forge-mockup`). `node scripts/impact.mjs <files>` before starting.

## What to build
- **The quest "Item Forger" (Play 5 games).** Every account starts with it until it's done (director's call: accounts that exist today
  get it too, since only testers exist), shown first in the Daily Quests card beside the usual dailies and the weekly, its reroll greyed
  in place ("can't be swapped"). Any finished game counts, as other "play" quests count (guests hold no quests). It never comes back.
- **Its rewards:** +250 XP, **a Forge** (a random tier by `TRACKERS.tierOdds`, rolled and stored on the server at the claim, free:
  `leg.forgeIn(…, "quest")`, never tradeable) and **the Forge Crate**: one item picked evenly from every forgeable non-rider item
  (Legendary and Mythic, `forgeable()` true; no riders), opened with no spin (a straight reveal, "From your Forge Crate"), with the
  crate open's usual 25% etching roll; the copy is `no_trade` (`NewItem.noTrade`) but forgeable. No coins. Every reward stored once,
  under the claim's op, so a retried claim lands the same.
- **The finish:** a pop-up saying what you got, pointing to the walrus ("Take your Forge to the blacksmith in the town shop"), with a
  "Go there" button to the town shop. The Forge Crate waits in your crates until opened, like other crates.
- Settings for every number (games 5, XP 250) in `packages/core/src/settings.ts`. The Handbook's scoresheets section gets one sentence.

## Checks
Unit tests: the quest's progress and claim (once only, retried claim the same, the Forge's tier stored, the crate's item forgeable,
non-rider, `no_trade`, never tradeable in a trade), existing accounts get it once. One focused check in `e2e/scoresheets.spec.ts`
(5 games → claim → the pop-up → the crate opens → the item can't be traded). Key sizes for the quest card, the finish pop-up and the
crate reveal, light and dark. Decision note ≤250 words; docs/areas/scoresheets.md updated.

## How
Branch `claude/scoresheets-quest`. Push work in progress at each real step. When done, report to "@parent" with send_message,
including the PR body (≤40 lines; player-visible changes; changed checks old → new) as text and the sheets' paths (on a
`stills/scoresheets-quest` branch). Don't open a PR. Waiting: `timeout 590 bash -c 'until <done>; do sleep 30; done'`.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond the report, or read
auth/config files. Never force-push or rebase a pushed branch. Never change anything in Cloudflare. Commit messages end only with the
Claude-Session line. American English.

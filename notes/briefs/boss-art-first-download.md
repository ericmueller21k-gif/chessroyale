# Brief: take Bramble's and the Hidden Boss's drawings out of the first download

Read `notes/briefs/rules-common.md` first, then the Dec 28 sweep's "Helper PRs" 1 (`notes/pipeline-audit-2026-12-28.md`), `docs/areas/bosses.md`, and
`node scripts/impact.mjs <files>` for what you plan to change. Branch `claude/boss-art-first-download`, from main. Targeted lane. Aim: about an hour.

**Why.** Every visitor downloads the app's main file before the home screen shows. Every boss's drawing loads with the match, except two, pulled in
by one import each: 87 kB, 32 kB gzip, 4% of that file.
- **Bramble, 50 kB:** `packages/app/src/components/Board.tsx:5` → `bramble-show.ts:14` → `characters/bramble-wild.ts` → `bramble.ts`.
- **The Hidden Boss, 37 kB:** `solo.ts:5` and `net.ts:112` (through `recluse-online.ts:12`) → `recluse-phase2.ts:2` → `characters/recluse.ts`, only to add
  up how long his animations last.

**What.** Pick the simplest of the two for each: load it through the match's own loading, as the other bosses do, or keep the few lengths and points the
main file needs in a small file of numbers, with a unit test that they equal the drawing's. Nothing a player sees or hears changes: same frames, same
timings, no blank or late first frame. Eric: "Never have random shit flashing between screens."

**Keep it from coming back.** One unit test: nothing `Board.tsx`, `solo.ts` or `net.ts` import (followed through static imports) is a boss's drawing file.
If a test for the main file's contents exists already, add to it. One line in the boss recipe where a new boss's files are listed.

**Prove it.** The main chunk's size before and after (same build command, both numbers). Typecheck, the unit tests of what you touched, and locally only
`bramble`, `recluse` and `boss-smoke` for those two bosses. Watch, frame by frame on a slowed phone, Bramble going after a piece straight after the battle
opens, and the Hidden Boss's change to his second phase, main beside yours: the first frame must be there. No stills branch unless something looks different.

PR #1869 (`claude/bramble-house`) is open and adds Bramble's house: check `git merge-tree` against it and keep clear of its files.
Rules as always: no guard test edits (`e2e/boss-powers.spec.ts`, `e2e/boss-side.spec.ts`, `banners.test.ts` and the others in `docs/rules/eric.md`), no model names
in commits, American English. Push, write `notes/pr-body-boss-art-first-download.md`, and message the director. Don't open the PR or wait on CI.

## Fix main's flaky test: Boingo's Boss Crate "it teased (?tease=shoot)"

**What happened:** main's e2e run on 31082877 (run 48006578517) passed `e2e/shop.spec.ts:1686` (phone) only on its retry. The first
attempt failed at "it teased (?tease=shoot)". Its page snapshot shows the cause: that opening rolled **Fischer Random** (the second strip,
every tile Boingo's Pogo, revealed in Gold Leaf). A boss crate lands on Fischer Random 2% of the time (the Beta Crate's strip). A
Transcendent landing never teases (`tease.ts` `rollTease`): `?tease=` only picks the tease's way when the landing can tease (a box, or the
rider tile). The server takes no test switch on a boss crate's roll (`openBossCrate`), so the test can't force a box.

**The game is right; the test assumed every roll teases.** None of the brief's other suspects applied. The tease data is set when the
stage mounts, well before the reveal. The `?tease` flag is read once at module load, from the page's first URL. "Open now" and the watcher
don't race (the watcher starts before the tap).

## What changed

- `e2e/shop.spec.ts` (the Boingo test): it reads the roll from the server's answer to its open (`/api/locker/open`) and checks the tease
  against it. On a box or rider landing it must tease, as before. On Fischer Random it must show Transcendent's banner and must not tease.
- `docs/decisions/2026-12-08-boingo-tease-flake.md`: the note.
- No game, server or settings change. Nothing a player sees changes.

## Before / after (local, phone, one fresh server per run)

(`--repeat-each` reuses the spec's one admin account, whose tokens then pile up and break the test's counts, so each run is a separate
invocation with a fresh local database.)

- **Before:** 20 runs, **1 failed** (run 4, at "it teased (?tease=shoot)"). Its snapshot shows the same Fischer Random second strip.
- **Forced Fischer** (the local server patched to roll Fischer Random on every boss crate, not committed): the old spec **fails** at
  "it teased"; the fixed spec **passes** 2 of 2.
- **After:** 20 runs, **0 failed** (20 passed).

## Checks changed (old → new)

- shop.spec.ts, Boingo's Boss Crate: `it teased (?tease=shoot)`: always true → true unless the server rolled Fischer Random. On Fischer
  Random, two new checks: "Fischer Random: Transcendent's banner" (it showed) and "Fischer Random: Transcendent never teases".
- Nothing removed. Neither of Eric's guard tests in shop.spec.ts ("Show unowned", "up is up") is touched.

Lane: targeted (a test fix). CI runs `e2e/shop.spec.ts` plus the smoke set.

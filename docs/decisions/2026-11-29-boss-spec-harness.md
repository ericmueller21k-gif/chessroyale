# One harness for the boss specs (Nov 29, 2026)

Phase 4 of the boss architecture (DESIGN.md on `claude/boss-architecture`, 2 (f)): `e2e/boss-battle.ts` holds `phase`, `yourMove`,
`powers`, `squareAt`, `tap`, `play`, the move pickers (all on helpers.ts's `pickMove`) and a frame recorder; the 35 boss-area specs
import them and state only what they want (their own timeouts, `want`/`keep`/`prefer`). Where copies differed the fix won: smudgy's
fail-at-once on a battle's end (opt-in `ended`: a replay waits through the last results), birdie's incremental frame read, and the
game's allowed moves read where some pickers ignored them. Kept in the specs: scenario moves, boss-powers' hint check, bespoke
recorders with observers.
The guard specs it edits (boss-powers' Freeze, Smudgy's status lines, Hollow's dark, bulbs and taunt) moved onto the harness with
their assertions word for word: Eric's OK, Nov 29 ("Yes, continue with phase 4").

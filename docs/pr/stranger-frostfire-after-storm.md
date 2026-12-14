The Stranger's Frostfire strikes again after his last storm

## What changed

- `packages/chess/src/bosses/stranger.ts`, `stormHolds`: a storm's warning now holds his Frostfire only until that storm comes. After
  that, the storm's own window (its turns plus `stormRest`) holds it. Before, his last storm's warning was never cleared (after the last,
  `ultimateRunning` holds for the rest of the battle so his meter stays spent), and `stormHolds` read any warning as "hold". So in a
  storm-alone battle (floor 10, Boss Battle) his Frostfire never struck again after his second storm.
- Decision note: `docs/decisions/2026-12-14-stranger-frostfire-after-storm.md`. No area page described the hold. The internal FAQ's
  "his Frostfire waits until 2 turns after it" was already the intended rule and is now true after his last storm too.

## What a player sees

On floor 10 and in Boss Battle, his Frostfire comes back after his second storm: it strikes as soon as the storm's rest is over (2 turns
after its last turn), then every 4 turns as usual. Gravity Well and Soul Blade battles are unchanged: their holds already read their
own landing.

## Lane and tests

Boss lane (one rule of his). Its e2e run: `e2e/stranger.spec.ts`, `e2e/boss-smoke.spec.ts` and the smoke set.

New check in `packages/chess/test/stranger.test.ts`, "his Frostfire waits from each storm's warning to stormRest turns after it, then
strikes again on its cadence, after his last storm too". Seeds 5 and 6 play a storm-alone battle with two storms warned the usual way
(his meter filled after your 8th and 20th moves). It checks four things:
- no strike from either warning until `stormRest` turns after its storm;
- the first strike lands on `strikeFrom`;
- after the last storm the first strike comes on the first turn its rest allows;
- the strikes after that come every `strikeEvery`.

Without the fix it fails: no strike after the last storm.

Run locally: the chess typecheck; `stranger.test.ts`, `stranger-soulblade.test.ts`, `stranger-cyclone.test.ts`, `boss-kit.test.ts`
(56), `packages/app/test/stranger.test.ts` and `packages/server/test/stranger-lobby.test.ts`. All 172 pass. No existing check changed
or was removed, and none of Eric's guard tests is touched.

Merge note: `claude/stranger-floor-ults` also edits `stormHolds` (it adds a branch at the top). This PR changes only its last line and
its comment, so the two should merge cleanly. If they conflict, keep both changes. The floor branch's list case already holds only while
the warning's ultimate hasn't come (`ultAt` unset).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtz8uQ3TqzQu5oSGKy

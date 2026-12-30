# The Octopus, a champion with a pneumatic drill and a sailor hat

Branch `claude/champion-octopus`. **Full lane** (he joins the shop's paid roll): please add `full-e2e`; an independent review follows.
Eric asked for "a cute octopus that's holding onto a pneumatic drill", in a sailor hat. The director approved his look.

**What players see**
- A new silly champion, the Octopus, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the
  Welcome Chest. Each now draws from eleven champions, all equally likely: 10% → 9.1% each (8.3% once the Stargazer is in too).
- The odds window and the Handbook work their chances and names out from the same list.
- He has his own animations, board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- Play move: his drill sends a crack along the ground to the square. Strike: two bursts of drilling, then he drops on it from above with
  all eight arms. In the Last Stand all eight hold the drill and he shakes with it (not with reduced motion).

**How:** `characters/octopus.ts` (drawing), `octopus-fx.tsx`, `octopus-sounds.ts`, `octopus-lines.ts` and `champion-octopus.ts`, his rows in
the champions' lists, and his id in `READY_CHAMPIONS`. No other champion's file changes. Reasons: `docs/decisions/2026-12-30-octopus-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `handbook.test.ts`: the champions named end "Sumo Wrestler or T-Rex" → "Sumo Wrestler, T-Rex or Octopus".
- `e2e/champion-capsule.spec.ts`: ten names → eleven; a fixed 10% for each → one over the number in the roll.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for him.

**Run locally**
- On the final commit: typecheck; all of `packages/app/test`, `packages/core/test` and `packages/server/test`.
- On the commit before it: the champion tab, shop, capsule, opening, boss dock, silly-fit and both finisher e2e specs, phone and computer;
  `@perf`, his effects on a slowed phone: longest frame 33 ms, the God King's 33 ms. The last commit changes only his Last Stand with
  reduced motion: all 294 normal frames are identical by hash. That reduced-motion pose was checked by its frames, not in a browser.
- Line fit: 2,008 checks at all 8 key sizes, 0 that don't fit.
- His widest pose in the dock ends inside the screen at every key size; the closest is 1 px, in the 900 x 700 window.
- `main` moved on during the work (#1910). It merges cleanly, but these runs don't include it.

**Stills:** branch `stills/champion-octopus`, folder `stills/`; `sizes/` has every place at every key size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRthBgy1xuGSZN8xXDL

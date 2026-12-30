Eric asked for both on Dec 30: "a cute octopus that's holding onto a pneumatic drill" in a sailor hat, and an anime-style star and moon champion with a planet hovering over her staff. **Full lane** (they join the paid roll).

**What players see**
- Two new champions, the Octopus (silly) and the Stargazer, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the Welcome Chest. Each now draws from twelve champions, all equally likely: 10% → 8.3% each. The odds window and the Handbook work this out from the same list.
- Both have their own animations, board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- **Octopus:** in Play move his drill sends a crack along the ground to the square. In a Strike he drills twice, then drops on the target with all eight arms.
- **Stargazer:** her planet shows what she's doing (a slow glow at rest, blue for Play move, pink for a Strike, gold for a cheer, white in the Last Stand). Play move throws a star. Her Strike lights three zodiac signs on the boss's king, then the planet's beam lands.

**How:** for each, `characters/<id>.ts`, `<id>-fx.tsx`, `<id>-sounds.ts`, `<id>-lines.ts` and `champion-<id>.ts`, a row in each of the champions' lists, and the id in `READY_CHAMPIONS`. No other champion's file changes. Notes: `docs/decisions/2026-12-30-octopus-champion.md` and `2026-12-30-stargazer-champion.md`. The two branches both added a row to the same lists: both are kept, the Octopus first.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `packages/app/test/handbook.test.ts`: the champions named end "Sumo Wrestler or T-Rex" → "Sumo Wrestler, T-Rex, Octopus or Stargazer".
- `e2e/champion-capsule.spec.ts`: ten names at 10% → twelve at 8.3%.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for each of them.

**Run before joining, each branch alone:** typecheck; all of the app, core and server unit tests; the tab, shop, capsule, opening, dock, silly-fit and both finisher specs on phone and computer; `@perf` (longest frame 33 ms, inside the allowance over the God King's); line fit (2,008 checks each, none that don't fit).
**Run on the joined branch:** typecheck, the core tests, and the champions, Handbook and spec-selection tests (953 passed). This run covers the rest.

**Independent review:** money, odds, the joining and the drawing are fine. Its fixes are in: eleven lines reworded (clearer, American, true of each power they answer), checked again at all 8 sizes (4,016 checks, none that don't fit).

**Known:** on bigger phones the Stargazer's planet passes behind her own speech box for a moment in Play move, as most champions' weapons do. Nobody has listened to the sounds on a phone.
**Stills:** `stills/champion-octopus` and `stills/champion-stargazer`; `sizes/` has them at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

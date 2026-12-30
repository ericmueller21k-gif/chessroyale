# The Stargazer, a champion with a staff and a planet over it

Branch `claude/champion-stargazer`. **Full lane** (she joins the shop's paid roll): please add `full-e2e`; an independent review follows.
Eric asked for her on Dec 30. The director approved her look and asked for four touches, all in.

**What players see**
- A new champion, the Stargazer, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the
  Welcome Chest. Each now draws from eleven champions, all equally likely: 10% → 9.1% each (8.3% when the Octopus joins).
- She has her own 14 animations and a "can't", board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- Her planet shows what she's doing: a faint slow glow at rest, brighter when she thinks, blue for Play move, pink for a Strike, gold for
  a cheer, white in the Last Stand and dark when she's beaten. These colors stay the same in all 12 chromas.
- Her Play move throws a star at the piece. Her Strike lights three zodiac signs on the boss's king, and the last one takes the planet's
  full beam. In the Last Stand she holds up a dome of stars that go out one by one.

**How:** `characters/stargazer.ts` (drawing), `stargazer-fx.tsx`, `stargazer-sounds.ts`, `stargazer-lines.ts` and `champion-stargazer.ts`,
her list rows and her id in `READY_CHAMPIONS`. No other champion's file changes. `docs/decisions/2026-12-30-stargazer-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `packages/app/test/handbook.test.ts`: the champions named end "Sumo Wrestler or T-Rex" → "Sumo Wrestler, T-Rex or Stargazer".
- `e2e/champion-capsule.spec.ts`: ten names at 10% → eleven at 9.1%.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for her.

**Run locally**
- On the final commit: typecheck; all of `packages/app/test`, `core/test` and `server/test` (10,127 passed, 4 skipped); her dock and idle
  rows, both finisher specs and the opening's tests, phone and computer (29 passed); `@perf`, her effects: longest frame 33 ms, the King's 17,
  inside its 17 ms allowance; line fit (2,008 checks, 0 that don't fit), run before her last pose edits.
- One small drawing fix before it: all of boss-dock, silly-fit, capsule, opening, tab, shop and finisher (128 passed, 10 skipped).
  Chromium wasn't the pinned version.
- On bigger phones her planet passes behind her speech box for a moment in Play move. Most champions' weapons reach about as far.

**Merging:** clean with main; conflicts with `claude/champion-octopus` where both add a row to the same lists (the Octopus goes first).
**Stills:** branch `stills/champion-stargazer`, folder `stills/`; `sizes/` has her places at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5LFgG284CuEYPc6r

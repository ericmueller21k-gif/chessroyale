# The Sumo Wrestler, a champion: he pushes the boss out of the ring

Branch `claude/champion-sumo`. **Full lane** (he joins the shop's paid roll): please add `full-e2e`; an independent review follows.
Eric asked for him on Dec 29, to go live that night. The director approved his look and his lines.

**What players see**
- A new champion, the Sumo Wrestler, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the
  Welcome Chest. Each now draws from nine champions, all equally likely: 12.5% → 11.1% each.
- The odds window and the Handbook work their chances and names out from the same list. The terms name no champion.
- He has his own 14 animations and a "can't", board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- His Play move is a palm thrust that sends a ring of air at the piece. His Strike is three palm blows, each leaving a handprint in his
  paint. In the Last Stand he's pushed back to the edge of a rope ring, then sits down hard and bows.
- His first colors have light skin and his second dark skin, in all 12 colors. A color changes his paint, belt and headband only.

**How:** `characters/sumo.ts` (drawing), `sumo-fx.tsx`, `sumo-sounds.ts`, `sumo-lines.ts` and `champion-sumo.ts`, his rows in the
champions' lists, and his id in `READY_CHAMPIONS`. No other champion's file changes. Reasons:
`docs/decisions/2026-12-29-sumo-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `packages/app/test/handbook.test.ts`: the champions named end "Baboon or Turtle" → "Baboon, Turtle or Sumo Wrestler".
- `e2e/champion-capsule.spec.ts`: eight names at 12.5% → nine at 11.1%.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for him.

**Run locally**
- On the final code: typecheck; all of `packages/app/test` (5,274 passed); boss dock (20); line fit (2,008 checks, 0 that don't fit);
  `@perf`, his effects: longest frame 50 ms, the God King's 67.
- Before his last pose and line edits: all of `packages/core/test` (721); the server's champion, capsule, chest and permissions tests
  (507); the capsule, shop, opening, tab, finisher and silly-fit specs, phone and computer. All passed, on Chromium 1243, not the pinned one.
- Fixed on the way: on the a-file, 390 and 430 px phones cut 6-7 px off his palm in the Last Stand. It's now 1-3 px inside.
- On a boss win at 390 px he covers part of your pawn, as the other champions compared do.

**Stills:** branch `stills/champion-sumo`, folder `stills/`; `sizes/` has his places at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtsQM9hqMXn9ZMspsU

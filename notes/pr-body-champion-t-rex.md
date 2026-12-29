# The T-Rex, a champion with a toy propeller airplane

Branch `claude/champion-t-rex`. **Full lane** (he joins the shop's paid roll): please add `full-e2e`; an independent review follows.
Eric asked for him: "slightly like cute looking, but like still realistic, so he doesn't just look like a psycho". The director approved his look.

**What players see**
- A new silly champion, the T-Rex, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the
  Welcome Chest. Each now draws from nine champions, all equally likely: 12.5% → 11.1% each (10% once the Sumo Wrestler is in too).
- The odds window and the Handbook work their chances and names out from the same list.
- He has his own animations, board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- Play move: he throws his airplane, and it lands on the piece. Strike: two swipes of his small claws, then a stomp that leaves a
  footprint. While he waits for your tap he balances the airplane on his nose. In the Last Stand he takes the blows himself.

**How:** `characters/t-rex.ts` (drawing), `t-rex-fx.tsx`, `t-rex-sounds.ts`, `t-rex-lines.ts` and `champion-t-rex.ts`, his rows in the
champions' lists, and his id in `READY_CHAMPIONS`. No other champion's file changes. Reasons: `docs/decisions/2026-12-29-t-rex-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `handbook.test.ts`: the champions named end "Baboon or Turtle" → "Baboon, Turtle or T-Rex".
- `e2e/champion-capsule.spec.ts`: eight names at 12.5% → nine at 11.1%.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for him.

**Run locally**
- Typecheck; all of `packages/app/test` and `packages/core/test`; the server's champion, capsule, chest, crate and permissions tests.
- The champion opening, tab, shop, capsule, boss dock, silly-fit and finisher e2e tests, phone and computer.
- Line fit: 2,008 checks at all 8 key sizes, 0 that don't fit. `@perf`, his effects on a slowed phone: longest frame 17 ms.
- Every frame of his in the dock and on the end pages, measured at every key size: nothing cut by the screen's edge. On the win page his
  effects cross no words. They first did (bits from the stomp over the player's name), so they now stop at the ground.
- After that last fix, the dock, silly-fit, tab, shop, opening and `@perf` tests weren't run again; the rest were.

**Stills:** branch `stills/champion-t-rex`, folder `stills/`; `sizes/` has every place at every key size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs919eyBd1KwwHKRMK

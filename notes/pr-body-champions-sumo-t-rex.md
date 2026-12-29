**Full lane** (both join the shop's paid roll; an independent review is running). Eric asked for both on Dec 29, to go live that night:
"just make them and push them live. And then everything now will have a 10% odds".

**What players see**
- Two new champions, the Sumo Wrestler and the T-Rex, in the Champions tab, the random champion for 500 coins, the free Welcome Champion
  Capsule and the Welcome Chest. Each now draws from ten champions, all equally likely: 12.5% → 10% each.
- The odds window and the Handbook work their chances and names out from the same list. The terms name no champion.
- Each has his own animations, board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- **Sumo Wrestler:** Play move is a palm thrust that sends a ring of air at the piece; Strike is three palm blows that leave handprints.
  Light skin first, dark skin under "Swap colors", in every color. A color changes his paint, belt and headband.
- **T-Rex:** Play move throws his toy propeller airplane; Strike is two swipes of his claws and a stomp. A color changes his hide, and
  his stripes and airplane take the partner color. He speaks plain English.

**How:** for each, `characters/<id>.ts` (drawing), `<id>-fx.tsx`, `<id>-sounds.ts`, `<id>-lines.ts` and `champion-<id>.ts`, his rows in the
champions' lists, and his id in `READY_CHAMPIONS`. No other champion's file changes. The two were built on their own branches and joined
here. Reasons: `docs/decisions/2026-12-29-sumo-champion.md` and `2026-12-29-t-rex-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `packages/app/test/handbook.test.ts`: the champions named end "Baboon or Turtle" → "Baboon, Turtle, Sumo Wrestler or T-Rex".
- `e2e/champion-capsule.spec.ts`: eight names at 12.5% → ten at 10%.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for each.

**Pictures:** branches `stills/champion-sumo` and `stills/champion-t-rex`, folder `stills/`; `sizes/` has every place at every key size.
Nobody has listened to their sounds yet: they were matched to the God King's by measurement.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

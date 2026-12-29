Main's run on 3c6195ac needed a retry on Bramble's attack in the Last Stand: "brambleSwing, expected at least 4, received 3".

**Cause:** the test asks for at least four of each of a boss's hit sounds. Bramble's attack is drawn with ten splats, one a hit, but only
three swings. The fourth it counted was his drop into the battle, about 14 seconds earlier. Logged over four passing runs: swings at -14.4
to -14.9, 0.2, 0.5 and 2.5 s.

**Changed test check** (`e2e/king-attack.spec.ts`, not one of Eric's guard tests)
- Bramble's sounds asked for: `brambleSwing` and `brambleSplat` → `brambleSplat`. His swing is still asked for in the test of his mate.

Nothing players see changes. The test passes on phone and computer. Every other boss in the list has at least four of each sound asked for
in the attack itself. Reasons: `docs/decisions/2026-12-29-brambles-hits-by-his-splat.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

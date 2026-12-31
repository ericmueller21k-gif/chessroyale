Three small things for Rush. No number changes.

**Lane:** targeted. Note: `docs/decisions/2026-12-31-rush-turning-back.md`.

- **A turned piece shows that it's about to turn forward.** Over its last second it crouches and trembles with the Hand's winding sound, and its arrow swings around and changes color. Today only the queen turns back by herself. The screen already reads `back`, the field the next round of rules gives the other pieces.
- **Stopped pieces are drawn under those that walk,** so a pile never hides a walker's feet.
- **The Hand's text is true now:** "Winds up the pieces of yours it touches, even stopped ones, but not another Hand. It also turns a turned one forward again."
- The Pieces page has a line about turning, which stays hidden until `RUSH.turnedFor` is in the settings.

**Checks changed:** none. New in `rush-feel.test.ts`: "winds itself up over the last second before it turns forward: seen more and more, and heard once".

**Checked:** typecheck of `app` and `e2e`, the Rush unit tests of `app`, `chess` and `sim` (125 passed), `e2e/rush.spec.ts` and `rush-hands` (29 passed, 3 skipped for the other device type). By eye: the crowded board at 360x640 and 390x844, the Pieces page at every key size. With about 48 pieces at 360x640 the development build draws 60 frames a second, and 25 to 28 with the processor slowed 4 times.

**Not checked:** the sound by ear, a real phone, and any piece but the queen turning back by itself.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

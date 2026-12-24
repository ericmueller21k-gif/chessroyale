# The front page's logo without the browser's fake bold

The logo's font, Archivo Black, has one weight: 400. On the landing the logo sits in an `h1`, so it took 700, and the browser drew the
letters thicker until they touched and the "e" nearly closed. `.fd-logo` now asks for 400 itself. Its ™ keeps its own 700.

**What players see:** the landing's logo has clean letters. Home's logo was already right and looks the same.

**Nothing moves:** every box on the landing and on home is the same with and without the change, in all eight key sizes, light and dark.
Before and after: `stills/small-clarity`, `logo-before-after.png`.

**Checks changed:** none changed or removed. Added to `landing.spec.ts`'s computer test: the logo's computed weight is 400 on the landing
and at home.

**Tests run:** the e2e typecheck, and that `landing.spec.ts` test on the computer, both green.

**Lane:** light (one CSS rule).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtv1MdFXphBqG55r5w

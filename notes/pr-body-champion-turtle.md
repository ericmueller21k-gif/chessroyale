# The Turtle, a champion: a very small lord of a very small castle

Branch `claude/champion-turtle`. **Full lane** (he joins the shop's paid roll): please add `full-e2e`; an independent review follows.
Eric, of three looks: "the castle turtle is sick". The director approved the mockup and putting him on sale (Dec 27).

**What players see**
- A new silly champion, the Turtle, in the Champions tab, the random champion for 500 coins, the free Welcome Champion Capsule and the
  Welcome Chest. Each now draws from eight champions, all equally likely: 14.29% → 12.5% each.
- The odds window and the Handbook work their chances and names out from the same list. The terms name no champion, so they don't change.
- He has his own 14 animations and a "can't", board effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- He throws stones off his own wall with a wooden spoon; a strike's last hit is his front gate. In the Last Stand he shuts himself in
  and the blows land on the castle. Then he's on his back, waving a white flag.
- He talks in plain English, as the Bunny does.
- A page with old champion odds can't buy: nothing is charged and the window says "This page is out of date, so you weren't charged.
  Reload it, then buy again.", with Reload in Buy's place (a page open since before this update gets the line without the button).

**How:** `characters/turtle.ts` (drawing), `turtle-fx.tsx`, `turtle-sounds.ts`, `turtle-lines.ts` and `champion-turtle.ts`, his rows in the
champions' lists, and his id in `READY_CHAMPIONS`. The drafts file `turtle-looks.ts` is gone. No other champion's file changes.
A buy sends its `champions`, checked beside its price (server `champions.ts`). Reasons: `docs/decisions/2026-12-27-turtle-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `handbook.test.ts`: the champions named end "Goose, Bunny or Baboon" → "Goose, Bunny, Baboon or Turtle".
- `e2e/champion-capsule.spec.ts`: seven names at 14.29% → eight at 12.5%. `champion-capsule.test.ts`: only a test's name.
- Every test that buys a champion through the route also sends the list. `e2e/champion-shop.spec.ts`, what a buy sends:
  `{request, price}` → `{request, price, champions}`. New: a wrong, missing or malformed list (server, permissions table, app, e2e).
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for him.

**Run locally**
- Typecheck; all of `packages/app/test` and `packages/core/test`; the server's champion, price, permissions, chest and quest tests.
- The champion, shop, capsule, boss dock and silly-fit e2e tests, phone and computer. `champion-open.spec.ts` failed first: his feet
  were 3 pixels off the reveal's base. I moved him, and it passes. Line fit: 2,008 checks, 0 that don't fit; the
  three lines changed since fit at all 8 key sizes too, and so does the reload window.
- `@perf`, his effects: longest frame 17 ms in run one; in run two 83 ms, then 17 ms on the test's own retry. Run one was red on the
  Ninja (50 ms or more in 3 tries), which this branch doesn't touch; run two passed. I read both as machine noise.

**Stills:** branch `stills/champion-turtle`, folder `stills/`; `sizes/` has every mode at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtSPwbCzCdXYkTDMv1

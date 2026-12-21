# The Crate + Key Bundle's drop: its crates stack and its keys fan in

Branch `claude/bundle-drop`. Lane: targeted (animation and timing). Stills and GIF: branch `stills/bundle-drop` (f457c394 mockup, e61dd2ec key-size sheets).

## What changed for players
- After a bundle buy, the pop-up's picture shows the crates you actually got, in their own art. They fall one by one onto a stack, two
  below and one on top, with a Mythic Crate always on top. Each lands like the crate opening's box: a squash, a small hop, a puff of
  gold light and the crate opening's landing sound. Then the 3 keys spin in beside the stack into a fanned hand, each with a metal tick,
  and the words ("Added to your crates and keys." and what you got, as before) fade in. It takes about 2.1 s.
- The bundle's picture box is 196 × 124 at every step (it was 120 × 88), so nothing moves between asking and bought. The coin rows and
  buttons keep their places through the drop. No new text.
- It starts only once its sounds are made (they're warmed as the pop-up opens), two frames on. It uses Web Animations on transforms and
  opacity, built before the first paint. Reduced motion shows the stack and keys at rest. Every image is an inline SVG, so there's
  nothing to decode.

## Code
`components/BundleDrop.tsx` (new), `BuyPop` in Shop.tsx, settings `BUNDLE_DROP`, sound.ts `crateSoundMade`, styles `.bd-*`, scene
`bundle-bought` (`&crates=mythic,beta-001,winter-1`, `&crates=ask`), e2e/areas.json (BundleDrop.tsx in the shop area).
Docs: docs/areas/shop.md, docs/decisions/2026-12-21-bundle-drop.md.

## Checks (old → new)
- e2e/shop.spec.ts "crates and the bundle for coins" (a guard of "Nothing hidden, nothing shifts"; the brief asked for this check):
  checks added only, none changed or removed. The words', rows', buttons' and art box's boxes are the same from asking, through the drop
  (`data-bd="run"`) and at rest. The stack's crates are the server's grant (from /api/locker), with 3 keys.
- e2e/perf.spec.ts: new @perf test "the bundle's drop on a slow phone". Locally at 4x CPU: p95 16.8 ms, longest frame 17 ms, 0 of 129
  frames over 20 ms.

## Results
Typecheck clean. Unit tests scenes.test.ts and sound-return.test.ts pass (32). The shop.spec test passes on phone and desktop locally.
`impact.mjs --diff`: 29 specs plus the smoke set. Key sizes: all 8 checked, bought and asking.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvb3eTw1CWEYa75sXr

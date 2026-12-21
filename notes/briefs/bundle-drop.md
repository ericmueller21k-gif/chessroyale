# Brief: the Crate + Key Bundle's drop animation (Eric, Dec 21)

Fresh helper. Opus, effort high (animation and timing). Targeted lane; MOCKUP FIRST (stills and a short GIF to the director, who sends
them to Eric) before wiring it in. New branch `claude/bundle-drop` from main. `notes/briefs/rules-common.md` holds; read
.claude/LESSONS.md (frame-by-frame rule: `npm run frames:boss` style checks) and docs/rules/writing.md.

Eric, Dec 21 (a screenshot of the bundle's "Added to your crates and keys." pop-up, its stock art of three black crates and a ×3 key):
"The 3 crates should drop on top of each other in a stack similar to the image but in a nicer animation kind of like the same artwork
and style of when you open a crate. Then it says underneath like what you got, you can also put the 3 keys next there in a cool style
as well, as always, only begin the animation and stuff once it's fully loaded, no dropping frames etc."

Code: `packages/app/src/screens/Shop.tsx:~443` (the bundle's done step), the crate-opening scene in `screens/Crates.tsx` (its art,
glow, sparkle, sounds: reuse them; Simple beats flashy).

Do:
- After a bundle buy, the done step shows the three crates you actually got (their real art: e.g. 2 Spring and a Winter), dropping one
  by one onto a stack (two below, one on top, like the stock picture), each landing with a small bounce and the crate-opening's own
  glow/sparkle and sound. Then the three keys fan in beside the stack in the same style. Then the words underneath (what you got; today's
  text) and the coins table and buttons, which keep their places from the first frame (nothing shifts: reserve the stage's box).
- Start only once every image and sound it uses is loaded and decoded (preload; `img.decode()`), and on the next frame. Transforms and
  opacity only (no layout in the loop). Reduced motion: the stack shown at rest, no drop.
- Same in every key size; the stage keeps its size against the pop-up.
- Measure: the @perf way (frame budget on a phone project with CPU throttle); no frame over budget. Look frame by frame.

Prove: typecheck, touched unit tests, one e2e check in the existing shop spec (the stack's three crates match what was granted; the
words and buttons don't move during the drop), the perf check, `node scripts/impact.mjs --diff`. Stills and the GIF on
`stills/bundle-drop`. PR body to `notes/pr-body-bundle-drop.md`; wait for CI green; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message (send the mockup message first, then keep building unless the director says stop).
About an hour and a half.

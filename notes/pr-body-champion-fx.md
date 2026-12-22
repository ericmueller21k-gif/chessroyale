Title: Champions: their own effects on the board, and the Ninja's stars and cuts

A champion can now have his own effects for the God King's two commands, in the God King's times, reach and place. The Ninja is the first.

**What changed for players** (a tester's champion only, but for the tablet fix, which is for everyone)
- **Tablet on its side:** the God King's bolt, slashes and numbers landed about two squares low. They now land on their square.
- The Ninja's Play move: three throwing stars leave his open hand, spin to the square and stick round the piece, gone as it lands.
- His Strike: a dash from the dock and a blade's cut for each of the three hits, the last the widest. The numbers and the banner stay.
- With no charges left he crosses his arms and shakes his head, in the time of the God King's shake.
- In Stained Glass each star's trail and each cut has a different pane's color; in every other chroma, its trim's.
- New sounds for his stars and his cuts, as loud as the ones they replace. No new text.
- With reduced motion, his hits show without the flight. The God King's bolt still flies, as before.

**The slot** (`characters/champion-fx.tsx`): `fx` in a champion's row, plain shapes from the time. Either effect left out, or one that throws, is the God King's.

**Changed checks (old → new)**
- `champions.test.ts`, "has every one of his animations": his animations exactly the God King's → the same, and `cant` allowed. New: `cant` lasts 400 ms, inside the frame, ending within reach.
- `boss-dock.spec.ts`, "another champion": also checks whose effects are drawn, and the "can't" with no charges left.

**New checks**
- `champion-fx.test.ts`: the God King's shapes pinned by a hash (compared with the old code's before it was removed), every champion's reach, fade and reduced motion, and one that throws.
- `perf.spec.ts` (`@perf`, not in CI): every champion's effects against the God King's bolt on a 4x-slowed phone, one frame (17 ms) of slack. One over it is measured again, up to three battles each, each keeping his best: one battle's longest frame varies by that much on its own.
- `boss-dock.spec.ts`, "a tablet on its side" (1024 × 768): the Strike's hit and Play move's are within half a square of the target's middle. Before the fix the Strike's was 1.59 squares off and failed it.

**Tested locally:** typecheck of the app, server and e2e; the champion, God King and effects unit tests; the "another champion" battles and the tablet check; line-fit for the Ninja at every key size (1,448 checks, all fit); the `@perf` test on the merged code (95th percentile 33 ms for both; longest frame 83 ms for the Ninja, 100 for the God King, on a busy machine).

Clips and stills (phone, laptop, tablet; his own colors, Royal, Stained Glass): branch `stills/champion-fx`.

Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvyjQjLGL8mQLRMPT6

# Brief: the silly champions never speak English, and their tips still teach (Dec 21)

Targeted lane. Branch `claude/silly-tips` from `claude/gallant-hamilton-laoi45` (the champions' base; `line: "silly"` in champion-voices.ts). Read rules-common.md,
wave-dec21.md, docs/areas/god-king.md, champions-3.md and -4.md (the Baboon, the Goose), docs/rules/eric.md, docs/rules/writing.md.

Eric on the Baboon: he "doesn't actually use English just gibberish". Two places still put the God King's English straight in the champion's bubble: the five power tips
(`power-tips.ts`) and the Freeze item's line (`dice-lines.ts`, `freezeLine`). The tips teach a player what a power does, so the words must stay readable.

1. Find every other place fixed English reaches a champion's bubble (grep the shared code, not only these two), and list them.
2. For a `silly` champion: his own short noise in his bubble, and the tip's words somewhere that isn't him speaking. Mock up two ways, phone and laptop, with the Baboon
   (merge claude/champion-baboon locally to draw them, never into your branch): (a) the boss's banner carries the words; (b) a small subtitle under his bubble, like a
   translated film. Nothing moves or covers the board. Recommend one. Mockup to `stills/silly-tips`; tell the director the sha before you build it.
3. `classic` champions and the God King stay exactly as they are, held by a test. A test that no silly champion's bubble gets a line that isn't his own.

PR body to notes/pr-body-silly-tips.md. About 1.5 hours.

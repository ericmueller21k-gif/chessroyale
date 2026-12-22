# Champions: the Baboon

Branch `claude/champion-baboon`, part of the champions' train, after the Bunny. Lane: targeted. Note:
`docs/decisions/2026-12-21-champion-baboon.md`. The third `silly` champion: he stands in the God King's place, goes wild, and speaks only
gibberish. Testers pick him in Settings, Testing, "Champion", or with `?champion=baboon`.

**What a player sees change:** he's on display in the shop's Champions tab, with his preview, and he's in its odds. In a battle, only a
tester can turn him on.

**What's his:** 14 animations at the God King's frame times and cues, and a shrug for when he has no charges left. Play move is a banana
he hurls, which splats on the square. A strike is his fists pounding the boss's king: one, the other, then both. He has 16 sounds made in
code and 165 lines of baboon sounds. A chroma colors his fur, its trim color his mane, and his face stays red and blue.
**In the dock** his arms stay bent and his crouches shallow, so he never covers the clock and his bubble never covers his hands. At every key size he
stays at least 11 px from the clock, and at 900 × 700 he stays 6 px inside the window.

**Every mode he appears in** (`stills/champion-baboon`, `stills/sheet-*.png`, every key size, each cell checked by eye): battle, strike,
Last Stand (banner, blows, fallen), two boards, Santa, the Hidden Boss's phase 2, a tower floor, a tower party, solo's party, the online
raid, Settings, and the shop's Champions tab (his tile, his preview, his strike and leap in it). The Crowd's boss final has no sheet: no player can reach it (`docs/areas/crowd.md`). `stills/clips` has the banana, the
strike and the shrug on a real board, phone and laptop.

**Known gap:** two lines every champion shares are still English in his bubble (`power-tips.ts`, `dice-lines.ts`): `claude/silly-tips`
has them.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test's list: the five before him → those and the Baboon. Nothing else
changed: `champions.test.ts` and `champion-fx.test.ts` cover him through the registry, and his strike already counts as his own there.

**Run locally,** with the Bunny and main merged in: typecheck; every app unit test (4,469 passed); the champion tests in `boss-dock` for
all six, and `champion-tab`, on phone and desktop. Just before that last merge: `king-attack`; all his lines whole in his bubble at all 8
key sizes; three `@perf` tests on the phone (a long battle and two boards with him on, the Champions tab with all six).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTHjPsKW4q5bfuaga

# Champions: the Baboon

Branch `claude/champion-baboon`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-baboon.md`. The first `silly` champion: he
stands in the God King's place, goes wild, and speaks only gibberish. Testers pick him in Settings, Testing, "Champion", or with
`?champion=baboon`.

**What a player sees change:** he's on display in the shop's Champions tab, with his preview, and he's in its odds. In a battle, only a
tester can turn him on.

**What's his:** 14 animations at the God King's frame times and cues, and a shrug for when he has no charges left. Play move is a banana
he hurls, which splats on the square. A strike is his fists pounding the boss's king: one, the other, then both. He has 16 sounds made in
code and 165 lines of baboon sounds. A chroma colors his fur, its trim color his mane, and his face stays red and blue.
**In the dock** his arms stay bent and his crouches shallow, so he never covers the clock and his bubble never covers his hands.
**Shared code:** `ninja-sounds.ts` exports its building blocks so his sounds can use them; the Ninja's own calculation is the same.

**Every mode he appears in** (`stills/champion-baboon`, `stills/sheet-*.png`, every key size, each cell checked by eye): battle, strike,
Last Stand (banner, blows, fallen), two boards, Santa, the Hidden Boss's phase 2, a tower floor, a tower party, solo's party, the online
raid, Settings, and the shop's Champions tab (his tile, his preview, his strike and leap in it). The Crowd's boss final has no sheet: no player can reach it (`docs/areas/crowd.md`). `stills/clips` has the banana, the
strike and the shrug on a real board, phone and laptop.

**Known gaps:** two lines every champion shares are still English in his bubble (`power-tips.ts`, `dice-lines.ts`): `claude/silly-tips`
has them. On "tablet across" the strike lands two squares low, as every champion's does: the effects helper has it.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → also the Baboon. No other check
changed; `champions.test.ts` and `champion-fx.test.ts` cover him through the registry.

**Run locally:** typecheck; the champion, `test-switches`, `lazy-art-paint` and two-board unit tests (106 passed); his browser test and the
Champions tab's, on phone and desktop (4 passed); four `@perf` tests on the phone: three battles with him on, and the Champions tab with
him in it (4 passed). His strike's frames beside the God King's: p95 17.4 ms, the King's 17.6.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTHjPsKW4q5bfuaga

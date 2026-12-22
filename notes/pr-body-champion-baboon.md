# Champions: the Baboon

Branch `claude/champion-baboon`, last but one in the champions' train; it holds the Bunny and is built on the Goose's #1635. Lane: targeted.
Note: `docs/decisions/2026-12-21-champion-baboon.md`. The third `silly` champion: he stands in the God King's place, goes wild, and speaks
only gibberish. Testers pick him in Settings, Testing, "Champion", or with `?champion=baboon`.

**What a player sees change:** he's on display in the shop's Champions tab, with his preview, and he's in its odds. In a battle, only a
tester can turn him on.

**What's his:** 14 animations at the God King's frame times and cues, and a shrug for when he has no charges left. Play move is a banana
he hurls, which splats on the square. A strike is his fists pounding the boss's king: one, the other, then both. He has 16 sounds made in
code and 165 lines of baboon sounds. A chroma colors his fur, its trim color his mane, and his face stays red and blue.
**In the dock** his arms stay bent and his crouches shallow, so he never covers the clock and his bubble never covers his hands. At every key size he
stays at least 11 px from the clock, and at 900 × 700 he stays 6 px inside the window.

**His subtitles** (#1627): every teaching line at every key size and in every mode, 0 problems. An upright tablet shows only the words.

**The Bunny talks** (`docs/decisions/2026-12-22-the-bunny-talks.md`): #1627 took every silly champion for one who only makes noises, so the
Bunny's English was subtitled. `talks: true` marks him and `onlyNoise` decides it in one place. Ten of his lines now say what to do.

**Every mode he appears in** (`stills/champion-baboon`, `stills/sheet-*.png`, every key size, each cell checked by eye): battle, strike,
Last Stand, two boards, Santa, the Hidden Boss's phase 2, a tower floor, a tower party, solo's party, the online raid, Settings, the shop's
Champions tab and preview, and new: `subtitles`, `subtitles-tower`, `opening`. No sheet: the Crowd's boss final, which no player can reach.

**Known gap, not from here:** in the opening every champion stands about 10 art pixels right of the pedestal's middle (`champion-open.css`).
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new)**
- `boss-dock.spec.ts`, the champion test's list: up to the Goose → those, the Bunny and the Baboon. The Bunny's other changes are in his body.
- `silly-fit.ts`: every silly champion → every silly champion who only makes noises (the Goose, the Baboon). `silly-champions.test.ts`, the
  same. New there, for the Bunny: his lines as they are, no subtitle, and each teaching line names what it's about.

**Run locally** on the final merge with main: typecheck; every app unit test (4,493 passed); `boss-dock` with the Bunny and the Baboon, phone
and desktop; `silly-fit` alone, with bots and online. Just before it: `silly-fit`'s other modes, the tower party, the Hidden Boss's room,
`champion-tab`, `champion-open`; the Bunny's lines whole at all 8 sizes. On an earlier merge: `king-attack` and three `@perf` tests.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTHjPsKW4q5bfuaga

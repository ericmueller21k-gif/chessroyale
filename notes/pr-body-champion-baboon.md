# Champions: the Baboon

Branch `claude/champion-baboon`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-baboon.md`. The first `silly` champion: he
stands in the God King's place, goes wild, and speaks only gibberish. Only testers can pick him: Settings, Testing, "Champion", or
`?champion=baboon`.

**What a player sees change:** nothing. Only a tester can turn him on.

**What's his:** all 14 animations at the God King's frame times and cues, 16 sounds made in code at the King's lengths, 165 lines of
baboon sounds, and his name on every label. A chroma colors his fur, its trim color his mane, and his face stays red and blue.
**Shared code:** `ninja-sounds.ts` exports its building blocks so his sounds can use them; the Ninja's own calculation is the same.

**Where he appears** (`stills/champion-baboon`, `stills/sheet-*.png`, every key size, each cell checked by eye): `battle`, `strike`,
`last-stand-banner`, `last-stand-blows`, `last-stand-fallen`, `two-boards`. The same branch has a GIF of each animation, the chroma
sheet, the sounds and the lines. Still to come: Santa, the hidden boss's phase 2, the tower floor and Settings. None planned: online
raids, parties, the Crowd's boss final.

**Known gap:** two lines in his bubble are still English, because every champion shares them: the tip for a boss's power
(`power-tips.ts`) and the Freeze item's line (`dice-lines.ts`).
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → also the Baboon.
`champions.test.ts` is unchanged and covers him through the registry.

**Run locally so far:** typecheck; `champions.test.ts`, `test-switches.test.ts`, `lazy-art-paint.test.ts`; all 165 lines measured whole
in his bubble at all 8 key sizes. Still to run: the champion's browser test, the boss specs and `@perf`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTHjPsKW4q5bfuaga

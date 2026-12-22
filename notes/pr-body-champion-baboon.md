# Champions: the Baboon and the Bunny

Branch `claude/champion-baboon`; all of `claude/champion-bunny` is in it. Lane: targeted, with the full run. Notes: `docs/decisions/`
`2026-12-21-champion-baboon.md`, `2026-12-21-champion-bunny.md`, `2026-12-22-the-bunny-talks.md`. Two `silly` champions who stand in the
God King's place. Testers pick them in Settings, Testing, "Champion", or with `?champion=baboon` and `?champion=bunny`.

**The Baboon** goes wild and speaks only gibberish. He hurls a banana for Play move and pounds the boss's king for Strike. A line that
teaches has the God King's words under his noise (#1627). An upright tablet, and a big phone in some modes, shows only the words.
**The Bunny** is friendly and throws painted eggs from his basket. His fur is white (Primary) or black (Secondary) in every chroma. He
speaks English, so he's never subtitled: `talks: true` marks him, and `onlyNoise` decides it in one place. Both have 14 animations, 16 sounds
and 165 lines of their own, at the God King's times.

**What a player sees change**
- Both are on display in the shop's Champions tab, with their previews, and in its odds. In a battle, only a tester can turn them on.
- The God King at Wrangler's showdown: "Three duels, and one's a trap. Choose well!" → "At least one duel's a trap. Choose well!", and "We
  must draw. Pick the duel that wins!" → "Our next move is a duel. Pick well!" There can be two duels and more than one trap, and none
  wins. The Ninja's, Reina's and the Storm Wizard's are fixed the same way.
- In windows 900 to 1099 px wide, two of the God King's lines touched his bubble's frame ("everywhere,", "remembered!"). A champion's line
  with a word that wide now takes the smaller bubble text (`speech.tsx`). Of 2,475 boxes measured before and after, only those two changed.

**Stills,** every key size, each cell checked by eye: `stills/champion-baboon` and `stills/champion-bunny`, `stills/sheet-*.png`. No sheet:
the Crowd's boss final, which no player can reach. **For Eric to judge:** both champions' sounds, measured but not listened to.

**Changed checks (old → new)**
- `boss-dock.spec.ts`, the champion test: up to the Goose → and the Bunny and the Baboon. A champion's own strike: a polygon or an ellipse →
  or a rectangle, which the Bunny's paint is made of (the God King's effect has none).
- `champion-open.spec.ts`, feet on the pedestal's middle: the whole drawing → without the Bunny's basket, which stands against his foot and was
  counted as part of it (his feet: 64.5, the middle: 64). The tolerance is the same.
- `silly-fit.ts`, `silly-champions.test.ts`: every silly champion → every one who only makes noises (the Goose, the Baboon).
- New: the Bunny's lines unsubtitled, each teaching line naming its subject (`silly-champions.test.ts`); his fur's colors (`champions.test.ts`);
  no word on the frame at 900 × 700 (`boss-speech.spec.ts`).

**Run locally** on main at a38e1d43: typecheck; every app unit test (4,511 passed); `silly-fit` with the Baboon, every mode, 0 problems;
`boss-dock` for both; `champion-tab`; `champion-open`; every line of the Bunny and the God King whole at all 8 sizes. On earlier merges only:
`king-attack`, and `@perf` on the phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsTHjPsKW4q5bfuaga

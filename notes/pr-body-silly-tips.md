# Silly champions: a tip's words are a subtitle under their noise

Branch `claude/silly-tips`, from `claude/gallant-hamilton-laoi45`. Targeted lane.

**What changed for players** (testers only for now, once the Baboon or the Goose is in)
- With a silly champion on, a power tip or a Freeze item's line no longer puts the God King's English in his bubble. He makes one of his own
  short noises, and the words show under it in white on black, like a translated film.
- The box stays up as long as the words take to read, stands where his bubble always stands and never covers the board.
- The God King and every other classic champion say each line as before. No new text.

**How:** the champion's voice does it (`kingWords`, `godKing.ts`), so any line that isn't his own is subtitled, whoever says it. The two
places that said fixed English, `power-tips.ts` and `dice-lines.ts`, are unchanged; the search found no others.

**Tests**
- New: `packages/app/test/silly-champions.test.ts`. Every silly champion's bubble holds only his own lines, each tip's words come as the
  subtitle at the right time, and every classic champion's lines, subtitle (none) and time are unchanged. The Ninja stands in as a silly
  champion; the Baboon and the Goose are covered as they join the registry. With the rule off, 6 of its 10 checks fail.
- Changed or removed checks: none.
- Not covered by a test: the subtitle's drawing. It was checked by eye with the Baboon merged locally, in all 8 key sizes.

**Stills:** `stills/silly-tips` at d5d1a8f08891de944c6663aa97cacc0a4edb89f5 (`silly-tips-mockup.png`, `key-sizes-tip.png`, `key-sizes-god-king.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuZJCLx5SFr5X5fYJU

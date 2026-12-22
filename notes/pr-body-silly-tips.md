# Silly champions: a teaching line's words are a subtitle under their noise

Branch `claude/silly-tips`, from `claude/gallant-hamilton-laoi45`. Targeted lane.

**What changes for players** (once the Baboon or the Goose is in)
- A silly champion makes his own noise, with the God King's words under it in white on black, for every line that tells the player what to do or
  why something can't be done. His pure reactions stay noises. The God King and the classic champions are unchanged.
- The bubble is never bigger than the God King's with his longest teaching line, and covers nothing that one doesn't. To fit, the words go from
  12 to 11 px as drawn, then he makes his shortest noise, then only the words show, as the God King's bubble looks today.
- It stays put while a line is up and never covers his face. Screen readers hear the words.

**Teaching cues** (`TEACHING`, `godKing.ts`; the typecheck makes a new cue pick a side): nudge, queenDanger, inCheck, mateThreat, bossBlunder,
spent, ballNo, foeIntro, foeBlocked, blizzard, blizzardKing, blizzardOne, thaw, thawed, showdown, fullMoon, fireTile, dough, shotQueen, shotRook,
rushAsk; and power tips and Freeze items. The words come from the God King's own lists. First-person ones ("Tap me") read right, so none changed.

**Where the 82 lines end, playing alone** (12 px / 11 px / shortest noise / words alone; the Goose, the Baboon the same)
- Small phone 79/1/0/2, phone 77/1/0/4, big phone 50/5/0/27, tablet 0/0/0/82, tablet across 78/1/0/3, small window 0/0/82/0, laptop 82/0/0/0,
  desktop 0/0/82/0, 1536 × 730 82/0/0/0. Online, a tablet and a big phone show the words alone.

**Tests**
- New `e2e/silly-fit.spec.ts` (with `silly-fit.ts`): every teaching line under his longest noise, at the 8 key sizes and 1536 × 730, alone, with
  bots, online, fallen, in the tower, against the Hidden Boss and on two boards. It fails with the box limit off, or his words following his head.
- One measuring line added in `tower-party.spec.ts` and in `hidden-boss-room.spec.ts`. New `packages/app/test/silly-champions.test.ts`.
- Changed or removed checks: none. Until a silly champion is in, the God King stands in with a made-up noise; the real Baboon and Goose, merged
  locally, pass every mode, and Birdie's real tip was watched arriving in a live battle with each.

**Already so today, not changed:** with the longest tips the God King's own bubble has its border 1 to 2 px past the bottom of the screen on phones
on two boards, and on the small phone with two bots. The text is whole.

**Stills:** `stills/silly-tips` at 3e4c9a678befccbfd3551a072219850338f4f760 (`key-sizes-longest-tip.png`, `key-sizes-freeze.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuZJCLx5SFr5X5fYJU

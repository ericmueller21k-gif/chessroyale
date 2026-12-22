# Silly champions: a teaching line's words are a subtitle under their noise

Branch `claude/silly-tips`, from `claude/gallant-hamilton-laoi45`. Targeted lane.

**What changes for players** (once the Baboon or the Goose is in)
- A silly champion makes his own noise, and the God King's words show under it in white on black, for every line that tells the player what to
  do or why something can't be done. His pure reactions stay noises.
- Where both don't fit, the noise goes and the bubble shows only the words, as the God King's looks today. That is most lines on phones.
- The bubble stays put while a line is up. It covers no board, bar, button, chat, your pawn or his own head.
- The God King and the classic champions are unchanged. Screen readers hear the words.

**Teaching cues** (`TEACHES`, `godKing.ts`): nudge, queenDanger, inCheck, mateThreat, bossBlunder, spent, ballNo, foeIntro, foeBlocked,
blizzard, blizzardKing, blizzardOne, thaw, thawed, showdown, fullMoon, fireTile, dough, shotQueen, shotRook, rushAsk; and any line that isn't his
own (power tips, Freeze items). The words come from `KING_LINES` and the tips' own lists, never copied. "Tap me" and the other
first-person lines read right as his own words translated, so none were reworded.

**Tests**
- New `e2e/silly-fit.spec.ts` (with `silly-fit.ts`): all 85 teaching lines with each silly champion's longest noise, at the 8 key sizes and
  1536 × 730, alone, with bots, online, fallen, in the tower, against the Hidden Boss and on two boards. Words whole and on screen, nothing covered
  beyond the God King's longest tip, nothing else on the page moves by a pixel, and the bubble stays put (within 2 px) through his idle.
- The same measuring was added to one test each in `tower-party.spec.ts` and `hidden-boss-room.spec.ts`.
- It fails when the noise is never dropped, and when his words follow his head as drawn.
- New `packages/app/test/silly-champions.test.ts`. Changed or removed checks: none.
- Until a silly champion is in the registry the God King stands in with a made-up noise. The real Baboon and Goose, merged locally, pass all 10.

**Already so today, not changed:** with the longest tips the God King's own bubble has its border 1 to 2 px past the bottom of the screen on phones
on two boards, and on the small phone with two bots. The text is whole.

**Stills:** `stills/silly-tips` at 6f804a80996d633797cda1c2ba063c049e7c62ed (`key-sizes-longest-tip.png`, `key-sizes-freeze.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuZJCLx5SFr5X5fYJU

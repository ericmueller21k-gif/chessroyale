Walking into a shop on a computer, the town's chat box lay over the Shopkeeper, so a click on him opened typing. Measured in all 18 shops: at 1536 x 730 he was fully covered in 15 of them. A phone had the same fault, fixed on Dec 24.

**What changed**
- The room is drawn lower as you walk in, by just what the Shopkeeper and his name tag need to stand under the box. By the counter it's back in its place. The chat box keeps Eric's size and place.
- Only where he'd be under the box: in a big window he's beside it, and nothing moves.
- `match-load.ts` no longer leaves the Hidden Boss's effects out of its pieces (they left the first download in #1871), and a missing line break in `e2e/areas.json`.

**What a player sees:** on a computer or a tablet on its side, a shop's room starts lower on the screen. Phones and an upright tablet are unchanged.

**Checked**
- All 18 shops at 900x700, 1024x768, 1366x768, 1536x730, 1886x959 and 1920x1080: the chat covers him in none.
- One shop with touch: a tablet on its side is clear, and an upright one is as before.
- Your own pawn stays above the bottom edge at every size.

**Test checks**
- New: `e2e/town-chat-box.spec.ts`, four shops at five computer windows, then a real click on him. No check was changed or removed.

**Runs:** everything, because `match-load.ts` and `ShopRoom.tsx` are shared.

Decision: `docs/decisions/2026-12-28-shopkeeper-clear-computer.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

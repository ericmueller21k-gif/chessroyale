Rush's first round of bug fixes, found by playing it at every size. It holds #1966's commits until that one merges.

**What a player sees**
- On a computer, the box that shows the card under the mouse was empty. It shows the card now, and a card played by its number leaves it.
- A piece held before the bar can pay for it starts to wind once the bar has its first notch.
- A page hidden during 3, 2, 1 comes back paused.
- A finger on Resume or Play again no longer moves the arrow.
- "Next to cross wins" shows only while a tie is played on, on one line, clear of the arrow. The clock's small line sits 6 px lower.
- Resizing the window no longer blinks the board.
- A Hand plays its own move when it winds a friend.
- Pieces no longer flicker beside a Hand, or leap as a pull ends.

**The rules** (`packages/chess/src/rush/sim.ts`)
- Both sides now play the same battle: everyone's clock is read first, then the stomps, the Broker's pawns and the heroes' tricks happen, then all move. Before, a King against a Broker ended 6 to 0 one way around and 2 to 0 the other.
- `separate` measures each pair where the pieces stood and moves each piece once a step, by at most `APART`.
- `TOUCH` goes 4 → 30 (thousandths of a square), so a Hand and the friend it walks through push together.

**Changed checks**: none changed or removed. New: `e2e/rush-hands.spec.ts`, and cases in `rush.test.ts` and `rush-hold.test.ts`.

**Lane**: targeted. Rush is for admins only; nothing outside its own files changes but `e2e/areas.json` (the new spec).
**Ran**: all typechecks; app, server and core unit tests plus Rush's, 10,462 passed and 4 skipped; e2e rush and rush-hands on both projects; 200 fuzzed battles on this code.
**Not checked**: a real phone, Safari.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

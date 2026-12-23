The tower's door asks afresh, and Back wins over its tutorial

**What changed:** two orders of events in the tower's lobby (`Town.tsx`), both found in the review of #1724. No player reaches either while `TUTORIAL.live` is false.

1. **An older account that has started climbing no longer gets the tower's tutorial.** The clerk's card was open as the server answered "never climbed", so the tutorial waited. After Start, floor 1 and Back, the lobby still went by that old answer and opened it over the climb. Now the door asks again before the lobby looks at its last answer.
2. **Back tapped while the lobby is still black wins.** The tutorial used to open anyway, and you were walked out as it ended. Now the lobby shows, you go out, and the tutorial waits for your next visit. The same holds for any way out of the lobby while the server's answer is still on its way.

**Player-visible changes:** none until the tutorials go live.

**Proof**
- One new check for each in `tutorial-tower.spec.ts`. Both fail without the fix, as the review described, and pass with it.
- `packages/app` unit suite: 4,690 passed.
- `tutorial-tower`, `tower-party` and `battle-tower` specs, phone and computer: 43 passed. A frame-budget test (`@perf`, the Dice Block's roll) missed its limit once beside the others. Alone, the new code met it 11 times of 12 and the old 12 of 12. That roll plays inside a match, with the town closed, so this code isn't running there: noise on this machine.

**Lane:** targeted (the town's screen).

**Changed checks (old → new):** none changed or removed; two added.

**Area page:** `docs/areas/tutorial.md`, how it opens in the tower.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh

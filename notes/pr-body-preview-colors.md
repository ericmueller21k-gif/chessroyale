Eric, Dec 28, on the Goose's preview: "can you make it so if u click on any color u can see it but it just shows unowned, and u cant equp, so people can preview all".

**What players see**
- In the Shop's preview of a champion, every color can be tapped, and he shows in it, with his moves and "Swap colors".
- A color you don't have (or a champion you don't have) says "Unowned", greyed, where "Use" is. Its dot is dimmer than yours until you look at it.
- The locker's Champions tab is as it was: a tap there puts the color on.

**Changed checks, old → new** (`e2e/champion-shop.spec.ts`, "buying a champion"; not a guard)
- A color you don't have: its dot is disabled → every one can be tapped, he shows in it, the button says "Unowned" and is disabled, the buttons don't move, and what you wear on the account doesn't change.
- A champion you don't have: "Use" disabled → "Unowned" disabled, in a color tapped too.

**Tested here:** typecheck; all of `packages/app/test` (5,121 passed); `champion-shop` and `champion-tab` specs on phone and computer. The window looked at by eye in all eight key sizes and at 1536 x 730: nothing cut, no scrolling, the word fits.

**Lane:** light (a dot's `disabled`, a word, CSS). The server's check on wearing is unchanged.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

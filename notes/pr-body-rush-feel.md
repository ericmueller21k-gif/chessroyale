**Lane:** targeted (Rush is a prototype only admins can open). Eric, Dec 31: "you just use pieces by tapping them on your tray, and then they go out, and then your meter drops." How it works: `docs/areas/rush.md`; why: `docs/decisions/2026-12-31-rush-*.md`.

**What a player sees**
- **A tap sends a piece** on the arrow's file and the meter drops. All twelve pieces are in sight, cheapest first, with the Hand second in its own color. One you can't pay for is gray and fills up.
- **A stopped piece stays on the board** until a Hand winds it full again, it's beaten or it's pushed off. (It used to go after 6 seconds.)
- **Up to five pieces wait** below the board and set off by themselves.
- Four hints in a first battle, new wind-up sounds with a cry for each piece, and a Pieces page that says what stops what (measured by `packages/sim/scripts/rush-matchups.ts`).
- No cards, packs or deck (`RUSH.cards.on` false). Holding a piece to wind it is gone.

**Checks changed, old → new** (none guards a rule in `docs/rules/eric.md`)

| Old | New |
|---|---|
| `rush.spec`: hold a piece to wind it, let go, play a card, win, Back | tap a piece to send it, aim, win, play again, Back |
| `rush.spec`: every piece and every card's picture whole | every piece whole, with its cost and name |
| `rush.spec`: only the key that holds a piece lets it go | a number sends its piece, Space the lit one, once a press |
| `rush-hands.spec`: a card under the mouse; `rush-cards.spec`: every card readable in a battle | removed: no cards in a battle (packs and deck still checked) |
| `rush-hold.test`: a piece held before the bar's first notch | removed; `rush-feel.test`, "a tap on a piece" |
| `rush-sounds.test`: each heard, under a move, quick to make | each heard, under a move; none dings; clockwork and cries |
| `rush.test`: a stopped piece is gone after 300 steps | still there after 1,800, and a Hand gets it going |
| `rush.test`: 3 pieces wait | 5 wait |
| `rush.test`: hard against itself, middle 2.5 to 4.5 minutes | a good player against hard, same limits: 4.2 (hard against itself now runs the full 5.0) |
| other Rush rules and tricks tests | the same checks on the new send command and the pieces' new rules |

**Numbers** (400 battles each): a beginner wins 65% on easy and 27% on normal; a good player 92% on normal and 53% on hard. 30 pieces a side was never reached (most: 19).

**Checked:** on 42937dee8, all unit tests of six packages (13,181), typecheck, and the Rush and front door e2e (69 passed). The last commit only corrects a number in a note. Every key size by eye. 60 frames a second with 45 pieces, about 30 at a 4x slowdown.

**Not checked:** the sounds by ear, a real phone, and whether it's fun. `reports/rush-balance.md` still has tables from before the last rules; the next round makes them again.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

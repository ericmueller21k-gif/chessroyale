**What it is.** Rush (a working name): a new real-time mode against the computer. You hold a piece to wind it and let go to send it up the board; the first side to 21 points wins. Cards made from the bosses' and champions' powers are a layer on top.

**Who sees it.** Only admins, and test servers. Home shows Rush in Auto chess's place only for an admin on a device that has opened `/rush` once; `/autochess` still opens Auto chess. For everyone else home is unchanged, and `/rush` opens home. Nothing is saved except on the device: no server code, no coins, no accounts.

**What's in it**
- Twelve pieces, 87 cards, heroes, three levels of computer opponent, battles of up to 5 minutes
- Ten packs of five cards, and a deck of 20
- Touch, mouse and keyboard; it pauses when the tab is hidden
- Figures, effects and sounds of its own
- `docs/areas/rush.md`, `docs/decisions/2026-12-31-rush-way-in.md`

**Lane.** Targeted. `packages/core/src/settings.ts` only gains the new `RUSH` block at its end; nothing that exists reads it.

**Also in it.** The bug hunt's fixes (#1967's commits), the first balance pass (`reports/rush-balance.md`) and all 34 heroes' tricks drawn. The next pass (feel, the pieces' worth) follows in its own PR.

**Tests**
New: `e2e/rush.spec.ts`, `packages/chess/test/rush.test.ts`, `packages/chess/test/rush-cards.test.ts`, `packages/app/test/rush-cards.test.ts`, `packages/app/test/rush-figures.test.ts`, `e2e/rush-hands.spec.ts`, `e2e/rush-cards.spec.ts`. The full run on 380341c3: 2,525 passed, 0 failed; one retry, `champion-capsule.spec.ts:20`, main's own slow wait, fixed in #1968.
Changed, old → new:
- `home-layout`, `autochess` and `long-play` specs: unchanged.
- `packages/app/test/no-english.test.ts`: `rush/` joins the parts that are in English only.

No check was removed.

**Not checked.** A real phone, and how the sounds sound. The frame rate was measured on one computer only (35 pieces and two heroes: no late frame in 5 seconds).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

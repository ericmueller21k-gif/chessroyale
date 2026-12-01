## The HunChess Handbook (Eric, Dec 1)

Replaces the FAQ and the legal pages with one Handbook. Lane: **targeted** (a new screen and its entry points, plus docs that must match the code).

**What changed**
- **The Handbook** (`/handbook`; `screens/Handbook.tsx`, `handbook/content.ts`), in short, plain points: Chess first (272 words, its "Protected in layers" with six sub-points: the director's text for Eric, word for word but "Before anything ships" → "Before a mode or boss ships", since light changes ship without a sim), 1 v 1, 50 v 50, Squads, Bosses (powers, the God King, each live boss in the boss menu's own words), Fair play, Crates and items (every odds table), XP, quests and coins, then the **Privacy policy** and **Terms** word for word. The copyright page is now one line in the terms that still names the agent. Credits are three lines: Stockfish and Maia-3 with their source, and "everything else" linking `/licenses/third-party.txt`, which keeps every other notice.
- **Words:** the FAQ's 19,739 are now 1,571 (8%). The legal text is 6,479 → 6,098 source words: the copyright page folded in, nothing else cut.
- **Hidden:** Mercenary, Auto chess, Classic's 8 boards, the bosses still for admins first, the Hidden Boss's name, every engine internal (Maia and Stockfish, depths, thresholds, the handover, which device checks what) and all scoring math. The draft's "to decide" list now shows to admins only; players see one line.
- **Ways in:** Settings has one row, "📖 HunChess Handbook ›", in place of "How each mode works" and the three PRIVACY AND TERMS rows (the walkthrough row stays). **Chess first ⓘ** sits under the wordmark (on a phone, in the top bar's left column, so the bar keeps its height; on a computer, under the side menu's logo). The side menu has **Handbook** second.
- **™** after HunChess wherever the wordmark shows (the Logo and the shell's splash).
- **The full FAQ is kept as an internal handbook** (Eric: "not forward exposed at all"). `packages/app/internal/faq-content.ts` holds every section and number. It sits outside `src/`, a test checks nothing imports it, and the built bundle has none of its words. `npm run handbook:internal` writes `docs/internal/handbook.md` (committed), and `CLAUDE.md`'s "Start here" points to it. `package.json` gains the script, so CI runs the whole suite.
- **Old addresses still work:** /privacy, /terms and /copyright land on their sections, and /faq#faq-<id> lands on the section that took it over (`handbook/route.ts`).

**Player-visible**
Home's wordmark gets ™ and the blue Chess first ⓘ line. Settings is shorter. The computer's side menu has one more item. The FAQ and the legal pages are now one page.

**Checks changed (old → new)**
- `faq.test.ts` → `internal-handbook.test.ts`, unchanged: it now checks the internal generator's numbers. The boss tests (alfil, hopper, gardener, moo, smudgy) still check their blocks there. New `handbook.test.ts`: order, Chess first's text and length, under a third of the FAQ's words, links, never-says (Mercenary, engine names and internals, devices, the Hidden Boss), points under 60 words, numbers from settings, every live boss, odds tables, the three credit lines, nothing in `src/` importing the internal handbook, and the old addresses.
- `e2e/faq.spec.ts` and `e2e/legal.spec.ts` → `e2e/handbook.spec.ts`: Settings' one row, the ™ and Chess first (44 px tall, under the wordmark, clear of the live line), the side menu's Handbook, /privacy, /terms, /copyright, an old FAQ link, Back.
- `bonus-crate.test.ts` also checks the Handbook's crates. The credit tests read the internal generator; `maia.spec` and `piece-sounds.spec` check the three-line credits and the licenses file.
- The side-menu lists in `home-layout.spec.ts` and `desktop-board.spec.ts` gain "Handbook". The Settings sections in `front-door.spec.ts` lose "PRIVACY AND TERMS". `landing.spec.ts` checks the privacy section, not the old draft heading. 
- No guard in `docs/rules/eric.md` names the FAQ or Settings' rows.

**Ran locally:** typecheck; the touched unit tests; e2e `handbook`, `home-layout`, `landing`, `front-door` (settings), `walkthrough`, the `desktop-board` side-menu test and the credit tests, phone and desktop: all green. The full app unit run has 2 failures (`dash-wired`, `stale`) that fail on main too.

**For the director:** Squads' in-game vote still offers Mercenary to players; this PR only keeps it out of the Handbook.

Decision: `docs/decisions/2026-12-01-handbook.md`. Stills: branch `stills/handbook`.

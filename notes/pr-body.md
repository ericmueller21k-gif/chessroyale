## The HunChess Handbook (Eric, Dec 1)

Replaces the FAQ and the legal pages with one Handbook. Lane: **targeted** (a new screen and its entry points, plus docs that must match the code).

**What changed**
- **The Handbook** (`/handbook`; `screens/Handbook.tsx`, `handbook/content.ts`): Chess first (195 words), 1 v 1, 50 v 50, Squads, Bosses (powers, the God King, each live boss in the boss menu's own words), Fair play, Crates and items (every odds table), XP, quests and coins, then the **Privacy policy** and **Terms** word for word. The copyright page is now one line in the terms that still names the agent. Credits and licenses close the terms.
- **Words:** the FAQ's 19,739 are now 2,233 (11%). The legal text is 6,479 → 6,098 source words: the copyright page folded in, nothing else cut.
- **Hidden:** Mercenary, Auto chess, Classic's 8 boards, the bosses still for admins first, the Hidden Boss's name, every engine internal (Maia and Stockfish, depths, thresholds, the handover, which device checks what) and all scoring math. The draft's "to decide" list now shows to admins only; players see one line.
- **Ways in:** Settings has one row, "📖 HunChess Handbook ›", in place of "How each mode works" and the three PRIVACY AND TERMS rows (the walkthrough row stays). **Chess first ⓘ** sits under the wordmark (on a phone, in the top bar's left column, so the bar keeps its height; on a computer, under the side menu's logo). The side menu has **Handbook** second.
- **™** after HunChess wherever the wordmark shows (the Logo and the shell's splash).
- **Old addresses still work:** /privacy, /terms and /copyright land on their sections, and /faq#faq-<id> lands on the section that took it over (`handbook/route.ts`).

**Player-visible**
Home's wordmark gets ™ and the blue Chess first ⓘ line. Settings is shorter. The computer's side menu has one more item. The FAQ and the legal pages are now one page.

**Checks changed (old → new)**
- `faq.test.ts` → `handbook.test.ts`: order, Chess first's length and claims, under a third of the FAQ's words, links, never-says (Mercenary, engine names and internals, devices, the Hidden Boss), numbers from settings, every live boss, odds tables, credits, old addresses.
- `e2e/faq.spec.ts` and `e2e/legal.spec.ts` → `e2e/handbook.spec.ts`: Settings' one row, the ™ and Chess first (44 px tall, under the wordmark, clear of the live line), the side menu's Handbook, /privacy, /terms, /copyright, an old FAQ link, Back.
- Boss tests (alfil, hopper, gardener, moo, smudgy): their FAQ-block checks became "listed in the Handbook with `powersLine`". `bonus-crate.test.ts` reads the Handbook's crates.
- The side-menu lists in `home-layout.spec.ts` and `desktop-board.spec.ts` gain "Handbook". The Settings sections in `front-door.spec.ts` lose "PRIVACY AND TERMS". `landing.spec.ts` checks the privacy section, not the old draft heading. `maia.spec.ts` checks the credits at `#hb-credits`.
- No guard in `docs/rules/eric.md` names the FAQ or Settings' rows.

**Ran locally:** typecheck; the touched unit tests; e2e `handbook`, `home-layout`, `landing`, `front-door` (settings), `walkthrough`, the `desktop-board` side-menu test and the credit tests, phone and desktop: all green. The full app unit run has 2 failures (`dash-wired`, `stale`) that fail on main too.

**For the director:** Squads' in-game vote still offers Mercenary to players; this PR only keeps it out of the Handbook.

Decision: `docs/decisions/2026-12-01-handbook.md`. Stills: branch `stills/handbook`.

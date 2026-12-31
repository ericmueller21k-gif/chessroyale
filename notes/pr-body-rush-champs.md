Rush gets its 22 champions: boss characters you play from cards, who stand on the board, get in the way and use their powers. **They are switched off** (`RUSH.champs.on: false`), so nobody sees them in the game yet. The scenes play them either way.

**Lane:** targeted, plus the boss lane's quick review by a second helper (a bug hunt over all 22; its findings are fixed here).

**What's added**
- **Rules** (`packages/chess/src/rush/champions/`): one small data file for each champion, a champion bar, ten cards with five shown, and at most two champions of a side out at once. Each has a passive power and an ult.
- **The computer** picks, saves for and places its champions, and attacks yours.
- **Drawing** (`packages/app/src/rush/champ-fx/`): each champion walks, fights, strikes and goes down in his own art, with his own effects. Every champion stays whole on the board.
- **Screens** (`packages/app/src/rush/champs/`): the bar and card row in the battle, and the page for picking your ten.
- **Figures:** hurt, cast, ult and beaten moves (4.5 MB to 5.0 MB in the repo). A battle fetches only the champions in its two decks.
- **Scenes:** `rush-champs`, `rush-champ`, `rush-champs-live`, `rush-champs-battle`.

**With the switch off** the rules and the computer play exactly as on main 317e48514: 180 battles (easy, normal and hard) match step by step. The start page and the Pieces page read the same.

**Existing checks changed (old → new); none removed**
- `packages/chess/test/rush.test.ts`: used the cards as the rules had them → turns `RUSH.cards.on` on for itself, since the rules now deal none by default. Its checks are the same.
- `packages/app/test/rush-ready.test.ts`: nothing stubbed for champions → stubs the champions' effects. Its checks are the same.
- `packages/app/test/rush-feel.test.ts`: a tap after the last point is refused for a piece → for a champion too.

**New checks**
- Rules: `rush-champions.test.ts`, one `rush-champion-<id>.test.ts` for each of the 22, and `rush-pairs.test.ts` (all 231 pairs, a whole battle each).
- Drawing: `rush-champ-fx`, `rush-champ-stage`, `rush-champ-reach` (how far each is drawn, over all his moves), three checks in `rush-heroes`.
- Screens: `rush-champs.test.ts`, a double tap in `rush-feel.test.ts`; in the browser two in `e2e/rush-hands.spec.ts` and one at each of the 8 sizes in `e2e/rush-cards.spec.ts` (all 22 champions' texts fit, and the cost and number hide under a quarter of each picture).

**Run by the author:** typecheck; Rush rules and sim 284; app and core 6,420 (4 skipped); server 4,107; the three Rush browser specs on the built app, 49 passed.

**Not checked:** a real phone, and the frame rate since the last drawing changes. Balance waits for the pieces' next round (Sawyer 42%, Big Boy 56%); `reports/rush-champions.md` is from before the last rule changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

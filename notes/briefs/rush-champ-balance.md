# Rush: the champions' balance pass

Read first: `notes/briefs/rules-common.md` (this branch), CLAUDE.md, `docs/areas/rush.md`, `notes/rush/champions.md` (the design), `docs/decisions/2026-12-31-rush-retuned-for-100.md`.
Branch: `claude/rush-champ-balance`, from origin/main (4297dd024 or later). Rush is admins-only and its own mode; touch nothing outside it.

## Goals, in this order
1. **No champion is a waste or an auto-pick.** Two good players, otherwise equal decks: a deck with two of one champion wins 42 to 58%. Known hints: Sawyer weak, Big Boy strong.
   Change his numbers, never his idea; Eric's costs of 1 to 8 stay unless one is plainly wrong: then tell the director first.
2. **The ready-made decks.** Between good players they win 62, 31, 57 and 49%: bring all to 43 to 57%. The weak one is `championDeck(1)`.
3. **A champion can be beaten by pieces:** none stays out over about 40 s against a good player who goes for him, and none decides a battle alone.
4. A good player's battle on normal has a longest stretch of about 93 s without a point. Under 60 if it comes naturally from 1 to 3; no new rules for it.
5. **A jammed queue behind a champion:** say what the player sees and whether it needs anything. Lead: at 3b3c705ba both sides had five pieces waiting on one file, normal, seed 10, step 3301, `championDeck(10)` against `(11)`.

## Untouched
Eric's: first to 100, 10 minutes, pace 80, the bar's speed, two out at most, a deck of 10 with 5 shown, no points for beating a champion. The retune's results for beginners: 4.5 s taps win at least
50% on easy and 25% on normal, at most 5 behind at 1:00 (medians): `packages/sim/test/rush.test.ts` after every change of numbers.

## Fix the tool first
`packages/sim/scripts/rush-champions.ts` predates the retune: it stops battles at step 9000 (the whistle is `RUSH.endStep`, 9600), counts a minute as 1200 steps and a second as 20 (at pace 80: 960 and 16; 40 s = 640 steps),
and `worth` puts in three of a champion with the computer playing. Use two, and the good player (`packages/sim/src/rush/ways.ts` `GOOD`, a `Way` can carry a `deck`; `battles.ts` `battle(a, c, seed)`; as `rush-balance.ts` does).
Take steps, minutes and seconds from `RUSH`, never typed numbers.

## Where the numbers are
- All champions: `RUSH.champs` in `packages/core/src/settings.ts`. Each one's own: `packages/chess/src/rush/champions/data/<id>.ts`. Decks: `DECKS` in `champions/index.ts`.
- Leave `drawn` alone (`rush-champ-reach.test.ts` guards it).
- Before the retune (computer against computer, three copies; hints only): Sawyer 42, Don Dough 48, Ginger 48, Birdie 50, Alfil 50, Babur 55, Chub & Chirp 55, Santa 55, Big Boy 56, the rest 47 to 52.

## Lessons
- 200 battles is good to about 7 points either way, 1,000 to about 3. Sort all 22 at 200, rerun at 1,000 only those you change or near a limit. `worth` takes a part (`0/22` to `21/22`); four at once fills a machine.
- Some card texts state numbers: after a change check his `text`, his own test and the texts check in `e2e/rush-cards.spec.ts`; grep the specs for the old number.
- `rush-pairs.test.ts` (all 231 pairs) after rule changes.
- Simulated players miss what a person does: also run a blind tapper with champions at 1.2, 3 and 4.5 s (`packages/sim/src/rush/tapper.ts`). It must not win more than now: 17 to 52% on easy, 8 to 30% on normal, 0 to 10% on hard.
- Browser specs: rules-common has the local config with `/opt/pw-browsers/chromium`; build with `TOWN_DOUBLED=1 FIT_ASKED=1`.

## Hand back, by message to the director
The sha; a table of the 22 (before, after, what changed and why); the four decks; what missed, plainly; `reports/rush-champions.md` regenerated once at the end; a decision note (250 words at most) and `docs/areas/rush.md`;
the PR body (40 lines at most) with changed checks old → new. Typechecks; Rush's tests in chess, sim and app; `rush`, `rush-hands`, `rush-cards` on both projects; and look at the six champions you changed most at 390x844 and
1366x768 (`?scene=rush-champ&who=<id>`). Don't open a PR, don't wait on CI. About two hours.

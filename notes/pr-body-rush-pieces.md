Rush retuned for first to 100 with champions: a fair first minute for a new player, life in the order a player expects, and no way to win by tapping blindly.

**Lane:** targeted (Rush only: rules, the computer, texts; admins only). Browser specs: `rush`, `rush-hands`, `rush-cards`. First to 100, the 10 minutes and the slower pace are untouched.

**What a player sees**
- **The computer** on easy and normal stops attacking for a while against someone who sends fewer than 16 pieces a minute. It answers a crowd before it saves for a champion, and leaves a jammed file.
- **Life:** passed pawn 48, hand 65, pawn 86, jester 92, knight 92, bishop 95, clock 98, fork 110, broker 126, king 136, rook 240, queen 258.
- **Costs:** knight 4, rook 7.5, queen 10, king 6, clock 1.5, fork 3.5, broker 3.5; the rest as before.
- **Every turned piece** turns forward again after 4.25 seconds (a queen after 2), once only.
- **Levels 2 and 3** start at 1:15 and 3:00 (0:56 and 2:11), and a crossing there scores 3 and 6 more (1 and 2). Without it most of a good player's battles went to the whistle.
- **Pieces page:** new lines for the rook, the queen and the passed pawn; matchups regenerated.

**Balance** (`reports/rush-balance.md`, `docs/decisions/2026-12-31-rush-retuned-for-100.md`)
- A beginner who taps every 4.5 s wins 62% on easy and 36% on normal, and is 1 and 3 points behind at 1:00 (medians).
- A good player's battle takes 4.7, 6.6 and 6.7 minutes on easy, normal and hard.
- Tapping without looking: the director's own run, 60 battles each at 1.2, 3 and 4.5 s, wins 17 to 52% on easy, 8 to 30% on normal, 0 to 10% on hard.
- Missed and accepted: slow tappers win up to 78% on easy and 51% on normal in the author's run, as the computer takes them for beginners; a good player wins 66% on hard (goal 45 to 60). The ready-made champion decks are unequal (31 to 62%): the champions' own balance pass is next.

**Checks changed, old → new** (`packages/chess/test/rush.test.ts` unless named)
1. A rook holds a queen → the queen beats a rook 9 to 0 (two checks).
2. A jester is better than pawns → removed, no longer true.
3. A rook against a fork: the fork scores 0 → the rook wins 5 to 0.
4. A pawn turned home gives its points away: turned after 40 steps → after 20.
5. "Moves its arrow one file at a time": the computers as they are → easing off switched off in this test.
6. `rush-cards.test.ts`: level 3 set by step 2800 → by `RUSH.levelSteps`. `rush-feel.test.ts`: the turned queen set up with `back`, was `next`.

**New checks:** the life order; no queen stopped by pawns or jesters for less than half her cost; a turned piece comes back once; no clocks poured down one file; with champions, blind tappers' and a slow beginner's wins and the score at 1:00 (`packages/sim/test/rush.test.ts`).

**Tested:** typechecks; core, app, server and Rush's own tests; the three browser specs on phone and desktop. The director played it at 390 x 844 and 1366 x 768.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

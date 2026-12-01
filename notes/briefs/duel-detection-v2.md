# 1 v 1 detection v2: the human-move check, climbers and part-timers (Opus, xhigh, alone; `fairplay` with `engine`; FULL lane; TOP PRIORITY)

**Eric, Dec 1:** "A cheater using every engine move should be flagged in about 25 moves, not 10 games." On climbers: "what if somebody
cheats their way up to 2,000 ... or slowly cheats up to 2,000?" And: "keep cranking out on what we can do to improve this for cheater
detection, because we can't claim that we're good at flagging for cheaters if we can't actually do it, and it needs to be quick ... I
truly think that we can actually build something better because they weren't using the tools that you have."

**Branch: `claude/duel-detection` (PR #1120 stays open and becomes v1 + v2; the director's call, Dec 1: pre-launch nothing needs v1 live
sooner, and one review cycle for both saves a whole round).** v1 there: devices score each game's moves against the engine's best; the
fast path; residents scored. **First, fix the delta review's findings** (`git show origin/review/duel-detection-delta:review.md`): D1 (a
dispute charged to both accounts; both versions kept until the server decides; the reviewer brief reworded), D2 (started sides first,
then evidence-waiting games oldest first), S-a (`pending` sends to tier 0 without raising the level), S-b (count a failure when any
search succeeded; pass a failing side), S-c (settle empty listed games; filter before LIMIT; post for settled-but-missing resident games),
N-a (one residents' judge loop per core), N-b (say in the decision what real-phone determinism is still untested), N-c (the index order).
S-d (strong honest players, the after-Clear fast path, the honest headline numbers) is folded into the work below: the human-move check
replaces v1's near-best measure as the fast path's evidence, and the report puts every honest number (every kind together, Maia's
likeliest, short games) beside the headline.
Read `CLAUDE.md` (computing priorities), `.claude/agents/fairplay.md`, `.claude/agents/engine.md`, `docs/areas/fairplay.md`,
`docs/decisions/2026-12-01-duel-detection.md`, `reports/fairplay-duel.md`, and how Maia-3 is already used (`packages/maia-worker`, the Maia
box, `fairplay-maia.ts`). v1's limits, from its own report: one game carries ~6 evidence for an every-move engine user (only 20% flagged
after game 1 at 1500, 3% at 2400); engine on 20-40% of moves, or its 2nd/3rd choices, is not caught; the bar rises with the rating, so a
slow climber is judged as the player they're faking.

**The job: catch engine users within about one game (every move) and within a few games (part-time), including climbers, without
flagging more honest people (at most ~2 per 1,000 over 30 games; say the number).**
1. **The human-move check (the main lever).** Per counted move, how likely a person at that level is to play it in *this* position:
   Maia-3's move probabilities at the anchored rating (2), beside the engine's evaluation of each candidate. A move a person almost never
   finds that the engine picks is strong evidence; a move people play anyway is none. Score each game as a log-likelihood ratio,
   honest-at-that-level against a **mixture** (a share p of moves from the engine, the rest human), so part-time use is modeled, not
   missed; report the estimated p in the case. Weight **critical moments** (positions where the human-likely moves lose much more than the
   engine's: tactics, only-moves, defenses): selective cheaters switch the engine on there. Where it runs: devices first (Maia is already
   on them), cross-checked like v1's numbers (Maia's output must be deterministic for the same build and input: prove it, or define a
   tolerance); the server only when truly needed. Measure the information per move against v1's (the fix round estimated up to 3x).
2. **Anchor the level to who they were.** The expected level is the lower of today's rating and the account's rating ~50 rated games ago
   (or its lowest over a window: decide and say why), with provisional accounts read conservatively as v1 does. A real player improves
   slowly and their accuracy rises with them; a climb built on the engine stays "far above the player they were". Add a climb signal:
   rating gained vs what their human-move fit explains.
3. **Look back on a flag.** When an account reaches watch or review, re-score its earlier games (budgeted, devices first) so the climb
   itself is evidence in the case, and a reviewer sees the whole career.
4. **Clock use, measured not assumed.** Humans take longer on hard positions; an engine relay often shows flat or odd timing vs
   difficulty. Measure whether time-vs-critical-moment separates in what data we have; add it to the score only if it's shown to separate,
   otherwise log it on the case page for the reviewer.
5. **The sim** (extend `fairplay-duel-sim.ts`): honest players drawn from Maia at 1100-2500 (and the held-out fit); cheaters: every move,
   20% / 40% random moves, critical moments only, the engine's 2nd/3rd choices, a slow climber (1200 to 2000 over 100 games at 20-40%),
   and a fast climber. Report per type and rating: flagged after game 1/2/3/5/10, rating gained before the flag (climbers), and honest
   flags per 1,000 (in-sample, held out, and the stress case). Targets: every-move users flagged after game 1 in most cases at every
   rating; 30% part-timers within ~5 games; climbers before +300.
6. Settings in `FAIRPLAY.duel`; admin case page shows the human-move evidence (the moves no human finds, p, the anchor, the climb);
   decision note (< 300 words); `docs/areas/fairplay.md`.
7. **The Handbook's Chess first, "Protected in layers"** (Eric, Dec 1: worth telling players, without internals): once the sim backs it,
   replace the line "Games are analyzed after they're played and compared with how real players at each level actually play." with
   one in this spirit: "We know how real players at every level play, from millions of real games. Play that steps outside that, all at
   once or bit by bit, is flagged automatically." No engine or model names, no numbers, no "immediately" unless the sim shows it; update
   `handbook.test.ts`. If the sim falls short of a claim, weaken the claim, never the truth.

Prove it: unit tests (the mixture score, anchoring, look-back budget, the Maia cross-check), the sim report, `fairplay.spec.ts`,
typecheck. Push to `claude/duel-detection` at each real step; PR body to `notes/pr-body.md` (< 40 lines). Don't open PRs or wait on
CI. Commits end with only `Claude-Session: <your session URL>`. American English.

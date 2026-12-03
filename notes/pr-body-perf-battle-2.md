The vote screen draws at its own moments, not every frame

## What changed

The pre-game vote (`VoteScreen`, `screens/Vote.tsx`: the 50 v 50's votes and Squads') rendered its whole screen every animation frame
(`useFrameNow`). That meant a hundred pawns, about 9,000 DOM nodes, diffed sixty times a second, and a main-thread frame asked for every
vsync even once every pawn had landed. It now renders at each moment its look can change. `voteMoments(vote, animate)` lists them: each
vote showing and its pawn landing, the vote's close, the crowd's walk to the winner and its line, the banner's and the board's cues
before the next vote or the game, the "in N…" seconds, and the zone tags' show. The new `useNowAt(times)` (Countdown.tsx) sets a timer
to 40 ms before the next moment, then watches animation frames until it has come, so each change lands in the first frame after its
moment, as before. `VoteZoneTags` keeps its own moment, the fade's end after your vote.

Lane: targeted (one screen's rendering, no rules). `Countdown.tsx` is a shared foundation in `e2e/areas.json`, so the PR runs every
spec.

## Before and after (390 x 844, CPU slowed 4x, 50 v 50 with bots, 3 s windows from the first vote's start)

On top of perf-battle-1 (the clock's bar), which the vote also has, so this PR's own gain is what shows:

| Window | perf-battle-1 alone | perf-battle-1 + this |
|---|--:|--:|
| votes landing (0–3 s) | 100% busy | 99% |
| votes landing (3–6 s) | 99% | 99% |
| most landed (6–9 s) | 95% | 76% |
| all landed, the count (9–12 s) | 89% | 40% |

On main itself: 90% → 17% in the last window. While pawns are gliding in, the page stays saturated either way. That cost is not the
render (about 10 ms of script a second): it is each pawn's 700 ms glide on `left` and `top`, which lays out and repaints the 9,000-node
page every frame. That is cause 3b in `notes/perf-battle.md`: a separate, bigger change (glides as transforms), which needs its own
look at the pixels.

## Quality

- **Timing:** the same. For every bot's vote, the moment its pawn turns "in" (a MutationObserver) after the vote's own time, over 30 s
  of votes, two runs each: main p50 9 ms, p90 16, p99 18, max 18–25; this p50 9, p90 16, p99 18, max 19–25 (about 220 pawns a run).
  That is the first frame after the moment, as before. The probe is `notes/tools/perf-battle/vote-lag.cjs`.
- **Pixels:** unchanged. Nothing about what is drawn changed, only when the screen is drawn again.

## Tests

- No test changed or removed. No guard of `docs/rules/eric.md` touched.
- Ran locally: the app's typecheck and the timing probe above (main against this). CI runs the votes' specs (`votes`, `opening-vote`,
  `vote-hint`, Squads') as part of the full run.

## Player-visible changes

None meant: the votes look and move the same, and a phone works less once the pawns have landed.

# Rank-up moment on the end screen (Opus, high; targeted lane; animation)

Effort high: animation and timing on a shared end-screen component (EndRewards runs on every end page).

## Eric's words (Dec 16, verbatim)
"Rank up should work like this, say you gain enough RP to go gold 3 to gold 2, when the bar fills, the emblem that turns to gold 2 should
just have a small animation bounce, I don't think we need a fancy thing. We need fancy if you go from one new rank to another, gold to plat
or whatever follows gold, the bar goes up like it normally does, then instead of simply changing the icon, the screen loads a new container
that takes of most the space, same color schemes we've been using, your emblem is shot with light from all directions (same light style we
use for crates and stuff) the color scheme being what the new rank scheme is, and it slowly lights up the emblem until it's a gradient of
light, then it explodes the light off in all direction and the new emblem appears with the new rank name, send me a recording when one is done"

## What to build
1. **A division up within a tier** (e.g. Gold III → Gold II): the bar fills as today, the emblem turns to the new division, and it does
   one small bounce. Nothing else.
2. **A new tier** (Wood → Silver → Gold → Paragon → … → Radiant, plus Radiant I → Pearlescent and Pearlescent → Transcendent; tiers in
   `RANKED_1V1.tiers` / `topTiers`, settings.ts): the bar rises as usual. Then, in place of the icon swap, a new container opens over the
   end page, taking most of the space, in the end screens' own color scheme (the panels and windows we already use). Inside it, your old
   emblem is struck by light from every direction. Reuse the crate opening's light (`crate-open/crate-open.css`, `.cox-light` /
   `.cox-rays`, its masks and plus-lighter blend), tinted in the NEW tier's color (`rankColor`, the tier's `color`). The light slowly
   builds on the emblem until it is a gradient of light, then it bursts out in all directions, and the new emblem appears with the new
   rank's name. Then a way back to the end page: a tap or a button, matched to the crate reveal's close.
3. Where: `EndRewards` / `RankBar` / `RankEmblem` (components/EndScreen.tsx, RankBar.tsx, RankEmblem.tsx). Today a division crossed
   flashes the bar and shows the new name (docs/areas/ranked.md, "The end screen"). Keep the RP → XP order and the skip button: skip
   jumps to the end, past the big moment. Reduced motion: the end state at once, with the new emblem and name shown.
4. It works wherever an end page shows a rank (1 v 1, and 50 v 50 and Squads where their mode ranks show). A demotion stays as it is today.
5. **Make it testable at any rank:** a scene in `packages/app/src/scenes.ts` for each case (division up; tier up, e.g. Gold I → Paragon V;
   Radiant I → Pearlescent), and through the test ladder if that's cheap. Eric has already asked that it be testable at any rank.

## Rules (read first)
- docs/rules/eric.md, .claude/LESSONS.md, docs/rules/writing.md, docs/areas/ranked.md.
- Simple beats flashy in code: reuse the crate light and its masks; don't build a new effect system. CSS animations where they'll do.
- Nothing shifts: the end page under the container keeps its layout, and the container opens over it.
- Every key size: the container and the emblem look right at every key size (`node scripts/key-sizes.mjs`, the scenes), light and dark.
  The emblem keeps its proportions.
- Frame rate: it's a new animation, so measure it once on the phone project (the `@perf` way) and say the number.

## Deliverables
- Branch `claude/rank-up-moment`. Push at each real step.
- **Recordings for Eric:** real-speed videos (Playwright video or frames to mp4/gif) of (a) a division up and (b) a tier up, on a phone
  (390×844) and a computer (1366×768), light mode, plus (b) in dark on a phone. Put them on branch `stills/rank-up`, with the key-size
  sheets of the tier-up scene at its peak and at its end.
- One focused e2e check in an existing spec (ranked-1v1.spec.ts or the end-screen one): a tier up opens the container and closes back
  to the end page; a division up doesn't open it.
- A decision note of about five lines (Eric's words, what changed, any call), and the ranked.md page updated.
- Report with send_message to "@parent": the head sha, where the videos are, the PR body (what changed, what players see, checks changed
  old → new, at most 40 lines) and what you ran.

Budget: about an hour or two. Typecheck, the unit tests you touch, the specs you change (phone and desktop, under the shared e2e lock).
`node scripts/impact.mjs` before you start and `--diff` before you push. Helpers never list processes, inspect /proc or the environment,
print env vars, call session/agent tools beyond the report, or read auth/config files. Never force-push. Commit messages end only with
the Claude-Session line. American English.

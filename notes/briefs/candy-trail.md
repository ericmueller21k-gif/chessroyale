# Brief: the candy-cane trail to the dungeon gate (Chess Town)

**Eric, Dec 20 (verbatim):** "We need to add a little festival trail that kind of like zigzagss, kind of maybe like 10-15 squares that has
like little Christmas candy canes, and then like lights that kind of drip between them or dangle between the poles. And it needs to be
something that makes it even more visible that there's like this kind of dungeon that's open. So they should, you know, kind of lead from
like, here, I'll send a screenshot. So like basically right where I'm standing, like it should just kind of like start there, move to the
left, and then go straight up. So just like an L-shaped sort of, like almost like a, you know, an entrance you'd see at like a amusement
park, but the way I described it."

His screenshot: `notes/briefs/candy-trail-eric.png` (branch claude/director-notes). He stands in the square in front of the Colosseum,
on the spawn spot. The dungeon gate is the candy-cane arch at the top left ("The west gate", `packages/app/src/town/dungeon-gate.ts`;
its bobbing "!" is `town/gate-bang.ts` + engine3d `gateBang`, PR #1572).

**What to build**
- An L-shaped trail of about 10 to 15 squares: from the spawn spot, left along the square, then straight up (toward the back) to the
  west gate's opening. Small candy-cane poles along both sides of the trail (or one side, if that reads better: your call, note it),
  with string lights hanging in a gentle sag (a catenary dip) from pole to pole. "Zigzag" = the lights' swags; the path is an L.
- The lights glow and twinkle slowly (cheap: reuse the lamps' glow or gate-bang's approach; no per-frame redraws of art). It should read
  like a theme-park entrance queue leading to the gate.
- Only while the dungeon is open, the same condition the gate's "!" uses. Poles never block walking (check the town grid's walls/blocked
  squares) and never cover the gate, the statues' plaques, the lamps or the chess tables.
- Simple beats flashy (CLAUDE.md): least code, least lag on a phone; reuse the town's existing dressing/sprite path (`town/dressing.ts`,
  `kit/`, `boxes.ts`) and settings in `town/feel.ts`.

**Lane:** targeted (town drawing). Read CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/` town page, `docs/rules/eric.md` (the town square's
frame-rate rule: measure frame rate since this changes drawing). Run `node scripts/impact.mjs` first.

**Checks:** typecheck, the town's unit tests you touch, one focused check in the town's existing e2e spec (the trail's poles present when
the dungeon is open, absent when closed, none on a blocked/walk square), the `@perf` town spec on phone.
**Stills:** the key-size sheet of the town square from the spawn spot (`node scripts/key-sizes.mjs <out.png> /town ...`; check every cell
by eye), plus one phone still and one computer still like Eric's screenshot. Don't commit images.

**Rules:** American English. Decision note in `docs/decisions/2026-12-20-candy-trail.md` under 250 words. Update the town's area page.
Commits end only with your `Claude-Session:` line, no Co-Authored-By. Push work in progress at each real step to branch
`claude/candy-trail` (from origin/main). Never force-push, push empty commits or rebase a pushed branch. Never list processes, inspect
/proc or the environment, print env vars, read auth/config files, or call session/agent tools other than the final report. Don't open a PR.

**Report** with send_message to session_id "@parent": what you built, where, the stills' paths are not reachable by me, so describe them
and push the stills to branch claude/director-notes? No: instead attach nothing; I'll take my own stills. Give the PR body (what changed,
player-visible, checks changed old → new, lane), and anything you were unsure of.

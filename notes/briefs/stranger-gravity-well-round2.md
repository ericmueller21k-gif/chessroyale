# The Stranger's Gravity Well, round 2: the look (Dec 10)

Helper: Fable on medium, on the weekly usage (Eric, Dec 10: "Let's just use Fable at medium for phase 2 ... We don't have the money for
it, so let's just use the weekly usage."). Branch: claude/stranger-gravity-well (round 1's rules are on it). Lane: boss.

## Read first
- `docs/ideas/stranger-gravity-well-next.md` on the branch: round 1's handoff (the files, the hooks, beat by beat). It is your plan.
- `notes/briefs/stranger-gravity-well.md` on branch claude/director-notes: Eric's whole message, verbatim (the look in his words).
- CLAUDE.md, `docs/rules/writing.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/areas/bosses.md` (the Stranger's lines).

## The bar for the look (Eric, verbatim)
"The last time we kind of did this with his ult, it looked really bad, and then it looked like too animated. So I'd rather have it look
like higher quality than the crap quality it was. So, but obviously somewhere in the middle, like matching the same sort of, I guess, just
like graphical quality of where his other ult is would be the ideal state."
So: his storm on main is the bar. Pre-drawn frames in the same pixel style and palette family (`scripts/storm-art/`), played back as
`StormRing` / `StormRift` do; not shapes drawn live with plain canvas or CSS gradients. About the same amount of motion as the storm.
Before you call it done, make a side-by-side sheet of your stills against the storm's.

## Eric's beats, in his order (the handoff maps each to code)
1. He lobs a tiny glowing purple orb underhand to the board's exact center; it forces its way into the board.
2. A purple ripple outward (reuse the storm's ripples), then another, then a few building.
3. Black-light purple beams shoot UP out of the board from different directions and form a 3D dome over the whole board (it may spill a
   little past the edges), partly see-through, spinning. The light: the rift's beam (the hidden boss's suck-into-the-board light),
   recolored black-light purple.
4. He holds his hands out wide and pushes them in, in pulses; each pulse the dome's color pulses and the pulled pieces budge toward their
   new squares with a dragging, resisting feel, then are pulled harder.
5. The final squeeze: hands together, a big pulse, the pieces land on their new squares.
6. The dome fades from the board upward to its tip, then is gone.
He stays where he stands (phone: the boss bar; computer: his spot left of the board). Everything waits, the clock included.

## Also in this round
- The pull should help him: round 1's last run picked a position only 0.08 pawns in his favor (its fallback). Widen the candidates (more
  than 16, or a second pass) so the pick lands in the 0.3 to 1.5 band when the board allows. Rules files: the handoff's "Rules" line.
- The handoff's "Also owed": his line and sounds (reuse his), the words (`power-words.ts`, the players' Handbook, one plain line, per
  writing.md), the dock line measured on a 360 px phone, keep round 1's e2e check true.
- Every key size (`scripts/key-sizes.mjs`) and both themes; watch it frame by frame (`scripts/frames-stranger-gravity.mjs`); `@perf` on a
  phone once the drawing lands (`npx playwright test --grep @perf --project phone`, under the e2e lock).

## Working rules
- Push work in progress at every real step: `git push origin claude/stranger-gravity-well`. Commits end ONLY with
  `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR` (no Co-Authored-By line).
- Tests: the helper testing budget (CLAUDE.md): typecheck, the touched packages' unit tests, the Stranger's tests, the boss kit, the
  Stranger's e2e. Don't edit a guard test in docs/rules/eric.md.
- Stills: the GIFs (phone and computer), about 8 stills and the side-by-side sheet, pushed to claude/director-notes under
  `notes/assets/gravity-well/round2/` (a separate `git worktree`; never under docs/ or on your branch).
- Update `docs/ideas/stranger-gravity-well-pr.md` (the PR body: round 2's changes, what a player sees, checks changed old → new) and
  `docs/areas/bosses.md`. Don't open a PR.
- When done, send the director (session_01JuCWRuPpvjpkJLcU3sM3cR) a short report with send_message: what you built, the calls you made,
  the tests and results, the stills' paths, anything unfinished. Then end.

## Eric's review of the work in progress (Dec 10, after a recording at a3a26e70f), verbatim
"I really have nothing to change other than maybe the pulses that go out to the board. Right now they're more of like a solid color. We
could kind of make them look more, true to how the actual dome looks, with like how it's a bit more, not like a scratched look, but like,
yeah, just not like a solid purple when they pulse out. Maybe they could have a little like character or texture to them, if that makes
sense. But other than that, it's actually perfect. And then I'll work on like a sound for that, unless you're going to be putting one in
that you have, but it should probably just be like honestly, the sound should just kind of follow with the ult, like when the things pulse,
when it when it comes in, when it starts pulling on the, which doesn't give you a lot of direction, but just like we do like use our normal
library of chiptune kind of synth. This one could probably be, I don't even know if it's probably not even a synth though. I don't know. It
should probably be like it needs to have like a pulse, sort of the sound properties of like something that more falls in line with like I
think for the gator he used like one of his guns uses some sort of pulse sound. We could probably pull from that for inspiration."
Sent to the helper: only the pulses change (the dome's texture, not flat purple); sounds on the beats, in the style of the Gator's gun pulse.

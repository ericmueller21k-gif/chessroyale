# Intros and room features out of the shared room loop, one go (Dec 9)

Model: Fable (Eric: "you just use Fable for this"). Effort high: it moves about 1,500 lines of every boss's intro.

## Eric's words (verbatim, Dec 9, about 10:10 a.m. Central)
"one helper just do them all, this isn't that hard, doesn't need to be tested, if it breaks it's easier to just try have it try each
intro after it's merged and see which one breaks, I'd rather it just build them all in one go and send each to a test machine if we have
40 on GitHub 1 per boss to test all at the same time if that's how it works"
Earlier (Dec 9, 1:30 a.m.): "once this new engine is done well, a new room should be easy to build ... there was just so much slop."

## The job
Steps 4 and 5 of `notes/rooms-one-path-scope.md` (on `claude/rooms-engine-wip`), all in ONE branch and ONE PR:
4. Every custom intro behind one interface (its figures by row, what it draws over the room, its step), as `RoomFx` is for scenes:
   Dash, Ginger, Wrangler, Hollow, Folio, Grex, each in its own file. The data intros (`cast`: Timber, Chandy, Don Dough, the rest)
   stay data. After this, `startRoom` in ShopRoom.tsx names no boss.
5. Every room feature as a scene module its room's definition names: Grex's crew, Ginger's elves and catwalk, Boingo's claw machine,
   Birdie's flap board, Chandy's water, Rolling Dough's people. `RoomArt` loses those fields.
Behavior and looks unchanged: a pure move. One commit per boss or feature, so a break points at one commit.

## Testing, as Eric said
- Don't test each boss as you go: no local A/B, no per-boss e2e loops. Typecheck and the unit tests of the packages you touch, once at
  the end.
- Push to `claude/rooms-intros-out`; the director opens the PR with the full-e2e label: GitHub runs every boss's spec on 15 machines at
  the same time. Failures come back to you by name.

## How
- Read CLAUDE.md and docs/areas/town-square.md first. Branch from main (31c508ba or newer). Push WIP at every few commits.
- Commit messages end only with your own `Claude-Session:` line. Never force-push or rebase. No guard test edited.
- Done: a short PR body in your final message (what moved, the line counts before and after for ShopRoom.tsx, "no behavior change"),
  and send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR, priority "now") with the head. Don't open the PR or wait on CI.

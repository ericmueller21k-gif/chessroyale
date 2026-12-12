# Mockup: the 50 v 50 cut's names (stack, then one slash). Mockup only: no game code changes.

Effort high (animation and timing design Eric reviews). Opus. Push WIP at each real step.

## Eric's words (Dec 12; he watched today's cut on video)
"looking at the current cut thing, it seems okay. What I don't like is the names underneath the way that they're shown ... try to
give me like a mock-up of this ... it taps the gavel and then ... as each [pawn] fades individually and it like makes a sound, it stacks
all of the names up underneath that. Like, so it almost gives like an effect of like a little 3D pile of stacking like names with like
maybe they're inside little like kind of containers possibly ... something that looks kind of like clean, but doesn't look like out of
place, but also not just like a basic white oval kind of container like they're in now. But then as the names, after they stack up,
like all the ones that are going to be eliminated, the gavel taps again. And then it does like a slice through like angle animation on
all of the names at once. And then the individual pieces start like falling and kind of disappear and fade out like to the left or
right respectively, depending on which side of the slice they were on ... the text could turn like, you know, red ... like in a game
when you take damage, there's like a little bit of like a pulse that happens. So you could kind of pulse on the screen like once when
that cut happens ... It's like a kind of an epic like slash of all the names. And then that would happen every time there's
eliminations."

## Today (read first)
`packages/app/src/screens/Crowd.tsx` (the cut screen `.crowd-cut`: "CUT · N out · X v X next", the gavel `components/Gavel.tsx`, the
100-pawn grid, "You're through …", the names as small white chips `.cut-out`), `styles.css` ("The cut as a judgment"), `docs/areas/
crowd.md` ("The cut"), the stage break's length (`stageBreakSeconds` in `packages/core/src/settings.ts`). Video of today's:
run it yourself in solo 50 v 50 (`/?debug&mode=crowd&format=team&rounds=2&clock=15&augments=0`, e2e helpers `soloFromHome`).

## The sequence to mock up (keep the banner, gavel and pawn grid as they are)
1. The gavel taps once.
2. The pawns going out fade one by one, quickly, each with a small sound; as each fades, its player's name drops onto a stack under
   "You're through", in its own small container: a neat pile with a little depth, in the game's look (not the white ovals).
3. When every name is stacked, the gavel taps again.
4. One angled slash cuts through every name at once; the text turns red; the screen pulses once (a damage pulse); each name's two
   halves fall and fade out, the upper/left piece one way and the other piece the other way.
5. "You're through" (or "You're out") stays; then play goes on as today.

## What to deliver
- A mockup page, `packages/app/src/dev/cut-names-mockup.tsx` (like `dev/tower-shop-preview.tsx`), playing the sequence with fake names
  at real speed: a 1-out cut, a 10-out cut, and the biggest cut the game makes (find it in the settings; e.g. 32 out). Your own name
  in the list once (what does yours look like?). Sounds with Web Audio, reusing the game's sound helpers where they exist.
- Videos (mp4) of each case on a phone (390 x 844) and on a computer (1280 x 800), plus a key-sizes sheet of the stacked moment and the
  slash moment (`node scripts/key-sizes.mjs`). Branch `stills/cut-names-mockup` for the videos and stills.
- The timing must fit inside today's stage break (or say exactly how much longer it needs: it's a setting). Name the per-name step
  and the total for the biggest cut; the biggest cut can't take forever (e.g. speed the drops up as the count grows).
- Normal CPU speed only. Simple beats flashy (Eric, Oct 14): CSS animations and the existing gavel, reuse what the game already has
  (e.g. an existing slash or hit effect, the existing shake/pulse) before writing new.
- Nothing shifts (Eric's rule): the stack's room is fixed for the screen; the names don't push the board area or anything else.

Branch: `git fetch origin main && git checkout -B claude/cut-names-mockup origin/main`; push the mockup page there (it may later be
the start of the real PR). Add the new file to `e2e/areas.json` if `check` asks. Report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn,
by send_message, with the video paths, once pushed. No PR body yet. Read notes/briefs/rules-common.md (branch claude/director-notes)
first. Commit messages end only with your Claude-Session line. American English.

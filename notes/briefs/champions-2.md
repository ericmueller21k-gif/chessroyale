# Brief: Champions, part 2: the Ninja (Dec 21)

Fresh helper. Part 1 merged as PR #1600 (a2d00375): read its registry, contract test and the "Adding a champion" recipe on docs/areas/god-king.md. Opus, effort high (drawing,
animation, synthesized sounds). New branch `claude/champion-ninja` from main. `notes/briefs/rules-common.md` holds. Read champions-1.md
(all of it: Eric's words and the no-breakage rule), docs/areas/god-king.md ("Adding a champion"), the champions decision note, LESSONS.md.

Eric, Dec 21: "then try to make one that's a ninja with those stick thingies, you can just come up with his animation and sound swaps, we
can swap his text lines too since it should be super easy just keep the lengths roughly equal".

Do, by the recipe part 1 wrote (one file per champion + one registry line; if adding him needs more than that, the recipe failed: fix the
recipe, not around it):
1. **The Ninja**: a black-clad ninja with a face wrap, red sash and headband tails, swinging **nunchucks** (the "stick thingies"). Same
   60x60 square, feet bottom center, top-left light, house style; the black look recolors his garb to dark gray-blue (both colors, Eric's
   rule). His own animation for every one of the God King's anims, at the God King's exact timings: idle (a ready stance, nunchucks
   twirling now and then), the summon/command beats (a spin and point: the bolt leaves from the nunchucks' tip at the frame and spot the
   God King's sword tip does), the strike (fast nunchuck flurry on the slashes' beats), the Last Stand, the "can't" shake. The board
   effects (his bolt, the slashes) stay as they are this round.
2. **His sounds**: synthesized like `god-king-sounds.ts` (made ahead in the sound worker's table), same cue names and lengths: whooshes
   and nunchuck clacks, a short "hyah" style shout made from synthesis (no voice samples), a soft two-note "can't".
3. **His lines**: every `KING_LINES` key, same count per key, each line within 25% of the God King's matching line's length, in a quiet,
   clipped ninja voice; American English and docs/rules/writing.md (whole plain sentences, no slogans). His name where the God King's
   shows: "The Ninja" (or a better short name; say why).
4. The contract test passes for him; the God King's path stays pixel- and timing-identical.
5. Mockup first: a GIF of each anim beside the God King's and the Wizard's, and a sound sheet (each cue as a short .wav on the stills
   branch), pushed to `stills/champion-ninja`; report them to the director, then carry on. Then every mode he appears in x every key size,
   as part 1 did, with him on. @perf once.

Prove: typecheck, app unit tests touched, the god-king/boss e2e specs, `node scripts/impact.mjs --diff`. Lane: targeted. Push; PR body
to notes/pr-body-champion-ninja.md on claude/director-notes; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message.
About 2 hours.

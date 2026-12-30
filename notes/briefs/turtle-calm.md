# The Turtle stands calmly (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/god-king.md` (champions). Branch: your outcome branch, from main (bebc4b192 or newer). Picture: `notes/briefs/pics/turtle-eyes.png`.

Eric: "He does this wide eye pop way too much, like every 3 seconds. It's really distracting. It should be just kind of a little bit moving back and forth, and maybe once every like minute it can do this, but it should be a much more
chill kind of motion."

- `packages/app/src/characters/turtle.ts` `idleFrame`: every loop he lifts his chin (frames 4 to 13), then his eyes go wide, his mouth opens and his head jumps forward (14 to 17), then a happy face.
- New: a calm loop. He sways or breathes a pixel or so, blinks now and then, his flag and candle move. No wide eyes, no open mouth, no jump of the head.
- About once a minute, a much gentler version of the look: his head turns or lifts slowly and his eyes open a little. Never the pop. Find the simplest way: a longer list of frames reusing the same drawings if the player of frames and the
  tests on the God King's timing allow it, else a small rare gesture. If neither is simple, leave the look out and say so: the calm loop is what matters.
- Everywhere he stands by: beside the board, the picker, the shop, the end page. His other animations stay (a hit, a win, a throw).
- **Also look at the other eleven champions' standing loops** and the God King's. Change none. List the ones with a big gesture every loop, with how often it comes, so Eric can say.

One clip for Eric: the old loop and the new one side by side at the size he has beside the board on a computer, about 70 s of the new one so the once-a-minute look is in it (or a second clip of the look). Look at its frames yourself first.

Lane: light (art only). Tests: the champions' unit tests (`champion*.test.ts`), typecheck. A decision note of about five lines. Deliver: the sha, `notes/pr-body-turtle-calm.md` (at most 20 lines, on this branch), the clip on
`stills/turtle-calm`, the list in your message to the director. Don't open a PR.

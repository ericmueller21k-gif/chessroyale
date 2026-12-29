On a boss win, what flew off some champions' hits crossed your name on the end page (the Baboon, Reina, the Turtle and the Snowman: up to
28 px under the ground, where the name starts at 12). Nothing of a hit is drawn below the feet line now, for every champion at once.

**What players see**
- The hits on the win page end at the ground, and your name stays clear.
- Three lines reworded, from the review of the two new champions (#1886): the Sumo Wrestler's "ten thousand times" echoed a real person's
  famous saying, and two of the T-Rex's answers weren't true of every power they answer.

**How:** one clip in `components/Finisher.tsx`. Reasons: `docs/decisions/2026-12-29-finisher-ends-at-the-ground.md`.

**Checks**
- New in `e2e/finisher.spec.ts`: the Baboon's hits reach past the name's top but are never shown there. It fails on the old code on both
  projects (16.6 and 14.6 px over) and passes on this one. No existing check changed.
- The whole finisher spec passes on phone and computer; the line-fit checker finds no line of either champion that doesn't fit at any key
  size (2,008 checks each).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

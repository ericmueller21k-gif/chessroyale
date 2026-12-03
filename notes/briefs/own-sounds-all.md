# Brief: every sound ours (Eric, Dec 3)

Eric: "can we see what sounds we still need to pull out that aren't our own creation? So then we can finally say everywhere on the site
that all the sounds were our original creation … and be honest and say that there are no AI sounds or music." Colosseum: "we can just
pull the Coliseum crowd noise out completely." The line (Eric: "a good one"): "Every sound and every note of music in HunChess was made for
the game by us, built in code or recorded ourselves. None of it was made with AI."

Model Opus, effort high (audio Eric judges by ear). Lane: light/targeted. Read CLAUDE.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/decisions/2026-12-02-own-god-king-warning.md (the W4 method: measure the old file, rebuild its shape in code) and
docs/decisions/2026-12-02-own-menu-sounds.md.

1. Rebuild in code (packages/app/src/god-king-sounds.ts, beside `warn`), each copying its old file's measured shape (timing, pitch path,
   loudness, no harmonic over 6 kHz): summon, appear, bolt, hit, cutin, last-leap, last-crash, last-slashes, last-grunt1, last-grunt2,
   last-groan (sounds/god-king/), and banner/start.mp3. Keep shout-1..4 (Eric's voice), slash.mp3, leave.mp3 (ours). Delete the replaced
   files, their CREDITS rows, and scripts/god-king-last-stand-sounds.py's steps. The grunts and groan are voice: make them in code
   (formant-shaped noise and a pitched buzz); if one can't come close, say so and offer cutting one of Eric's own shouts instead.
2. Delete banner/queen-gasp.mp3 (unused since Oct 11) and its credit.
3. Remove the Colosseum's ambient crowd completely: colosseum/ambient.ts, AMBIENT_URL, sounds/colosseum/ (file and CREDITS), the gear's
   "Ambient crowd noise" option, its setting and tests. A decision note.
4. (Eric, Dec 3: "that Stranger's theme where we borrowed the human sound, I don't think we're going to be able to recreate that … we got to
   figure this one out.") Try, in this order, and let Eric hear each beside the current theme: (a) every instrument in code and the voice
   in code too (formant-synthesized choir "ooh/aah" on the same notes); (b) if the voice isn't close, a voice made from Eric's own singing:
   ask the director for a short list of sung notes for Eric to record on his phone (as he did the God King's shouts), then build the
   choir part from them. Until one is picked, FluidR3 keeps its one credit line, and the site's line must not say every sound is ours.
   The Stranger's theme (music/stranger-loop.mp3) plays through the FluidR3_GM sound bank (MIT). Re-render it with the game's own
   in-code instruments like every other theme (scripts/reel/music/ on claude/trailer-v2; docs/decisions/2026-11-27-stranger-music.md),
   same notes and length, and drop FluidR3 from /licenses/third-party.txt, the FAQ and LICENSES.md.
5. Listening first: put each old/new pair as mp3 on a stills/own-sounds-all branch with an index.md (one line each), and report the link
   to the director. Eric picks; wire only after his OK (the director relays it). Iterate as he asks.
6. After his OK: the words everywhere. Handbook CREDITS line (content.ts ~523) → the line above, near the top of the Handbook too;
   /licenses/third-party.txt ("The sounds are CC0, royalty free or the game's own" → all ours); sounds/SOURCES.md; music/README.md;
   docs/areas pages. (The landing page's footer line goes in the landing PR, merged after this one.)
Checks: typecheck, the unit tests you touch, the sound/colosseum e2e specs. Push work at each real step to claude/own-sounds-all; the PR
body to notes/pr-body-own-sounds-all.md on claude/director-notes. Don't open the PR. Commits end only with your Claude-Session line.

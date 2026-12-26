# The 1 v 1 tutorial: step away from the game and show how we catch a cheater (from the director, Dec 26)

Eric, Dec 26: "when it does the 1v1 tutorial and it explains anti-cheat ... it should step away from the game or like show an example ... it could even show from our side what it looks like ... this player over 10 games played ... tried to use an engine for several moves during each game at critical points ... it's suspicious that the best moves came at the most critical points in the game versus ones that were more obvious ... this player has been automatically flagged ... or if someone reported him ... even sooner ... I want people to watch it and be like, whoa, these guys don't fuck around with cheaters."

**Every line must be true of what the system does today.** Check each one against `docs/areas/fairplay.md` and the code, and say in your report which code makes it true. Two things to keep:
- **No line anywhere in the scene about a person reviewing a ban** (Eric, Dec 26). The front page, the Handbook and this tutorial lose theirs in the director's PR of the same day. Never write that anyone is banned automatically either: the word is "acts".
- What the system does by itself may be said: it checks every online move, flags by itself, and acts on obvious cheaters by itself without waiting for anyone. Go no further into how it acts, and give no number, bar or threshold that isn't already in the Handbook. The terms already say what they need to.

**Agreed with Eric (Dec 26: "Yeah, I think your phrasing is cleaner"):** the line is "Our system checks every move and acts on obvious cheaters by itself, without waiting for anyone." (Check "every move" against the code: today's own line says every online move.)

**The scene** replaces today's lines `anticheat` to `person` (not the report sheet or Rank Protection, which follow it):
1. "Let's step away from the game for a second." The dark comes in and goes (the kit's own skip-ahead transition), and a page of its own shows: an example player's case, as our reviewers would see it, marked **Example** and with a name no account can have.
2. Ten games in a row, small, each with its moves as a strip: ordinary moves quiet, the engine's moves lit. They sit at each game's hardest moments.
3. He points at one: a hard move, found at the moment that decided the game, while easier moves elsewhere were missed. One game like it can be luck. Ten in a row isn't.
4. "Flagged automatically" stamps the case. Then what follows: the system acts on it by itself, and a report from a player helps us get to it sooner (check that this is so before you write it).
5. **A live example too** (Eric, Dec 26: "show like the cheat lines being drawn for the enemy ... looks like he's trying to use the third best option every time ... like this gets picked up by our system"): on the board, the opponent's engine lines appear (the arrows a test lobby's cheat lines already draw), first, second and third choice, and they play the third to look human. He says so, then: "Our system looks for that too." Don't write "just as easily" or "always": `reports/fairplay-duel.md` says it's slower. Decide whether this comes before the ten games (I think so: one move you can see, then the ten games) and say why.
6. Back to the game.
About eight lines, each one or two short sentences. It should look serious and impressive, built from the game's own parts and lettering, and simple: markup and CSS, no new engine, nothing that runs a frame loop.

**Mockup first.** Send me stills of the case page on the phone (440x786) and as a whole computer page (1886x959), light and dark, before you wire up the steps; I show them to Eric.

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md`, `notes/briefs/tutorial-common.md`, `notes/tutorial/duel.md`, `docs/areas/tutorial.md`, `packages/app/src/tutorial/duel/`, `packages/app/src/handbook/chess-first.ts` (what we already tell players), the admin case page (its look only; none of its private words or numbers).

Only `tutorial/duel/`, its words, tests and docs. The time vote there was changed today on another branch (Rapid against Bullet, landing on Blitz): don't touch its steps. Targeted lane, plus the layout watch's own check of the new page at every key size. Stills in a separate last commit. Report by message. How it could be got around goes in the message only, never in a file.

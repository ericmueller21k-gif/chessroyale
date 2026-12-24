# Three small things a new player tripped over (Dec 24)

Read first: `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, and `reports/fresh-eyes*.md` ("Just missed the ten").

**Before each one:** read the code's comments, `docs/decisions/` and `docs/history/`. **If Eric asked for it the way it is, leave it and tell me in one line.** He doesn't
want his designs questioned.

1. **The tower clerk's card:** a gray "START" stands above a gold "Start", and "Two lives: the third loss ends it" took two reads. Plain words for the lives, and
   nothing that looks like a second button. The card keeps its size and every part its place.
2. **"Est. rating"** said 3008 and 2606 for moves of about 1500 strength against easy bosses. Find out why (few moves? won positions where every move is fine?). Propose the
   smallest honest fix to me before building it. Nothing that pays or ranks may read the changed number without me knowing: list everything that reads it.
3. **The town map has no names:** the player tapped the wrong building. See whether a building's name already shows somewhere on a tap. If a small label is the answer, make a
   still at phone and computer size first and send it to me; don't build before I answer.

Do 1, then send me 2's cause and 3's still together. Light lane for 1 and 3; 2 depends on what reads it.
**Hand-off:** branch `claude/small-clarity`, key-size sheets of what changed, one decision note (at most 250 words), `notes/pr-body-small-clarity.md` on claude/director-notes, and the
sha by message to the director, session_01JuCWRvS8s1R844zXALBNfq. The director opens the PR.

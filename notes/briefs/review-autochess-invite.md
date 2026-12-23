# Independent review: inviting a friend to Auto chess (Dec 23)

Read only: you change no branch. Read `rules-common.md`, CLAUDE.md, LESSONS, `docs/areas/autochess.md` and `docs/areas/hub.md` (the queue, friends), `notes/tutorial/autochess-invite-plan.md`, the PR text
`notes/tutorial/autochess-invite-pr.md` and `notes/reviews/autochess-screen.md` (what was already checked). The branch is `claude/autochess-invite` at **698f80549d8d14068881a28a22489bad3d0b6c11**, on main 237417693:
`git diff origin/main...698f80549`. A one-line text change may follow it; that isn't yours.

Admins and beta testers only. **1 v 1's search (`queue.ts`, `matchmaker.ts`), every other kind of friend invite and the bot game are live for players today**, and this changes code they share.

Look hardest at:
1. **The rest unharmed:** 1 v 1's search, party and 1 v 1 invites, the friends sheet, and accepting any invite during a bot game (now asks first): asked where it should, never where nothing would be lost, and
   No really keeps both the game and the invite.
2. **The private search:** the code is the server's, never chosen or guessed by a client; a stranger can never be paired with either of the two; a third friend, a forwarded code or a used code gets nothing.
3. **Who may:** both friends of each other, both allowed in (admin or tester), neither banned, blocked, under a pause or in a match, checked at the invite AND at Accept. Do refusals tell the sender anything they
   shouldn't know (same text, same time)?
4. **Moments at once:** Accept against Cancel, Back, Play a bot, a closed tab, a lost connection, a reload, two tabs, both inviting each other, two invites to one friend, Accept twice. Nobody is left waiting for someone
   gone, and no game starts for someone who left.
5. **Play again** after a friend's game: that friend only, also after a reload (the stored `invited` mark); a game stored by today's main still reads right, and a mark read by an older version does no harm.
6. **It pays nothing** and doesn't count for quests, stats or fair play any other way than a found game does.
7. The invite's limits: how many a minute, to whom, and what stops someone from pestering a friend.
8. Tests that would still pass with the thing they guard broken: break a few guards, one at a time.

Prove a finding where you can with a small failing test in your scratchpad. No whole e2e; the online spec on one project is fine. One pass, about 40 minutes. Looks are the layout watch's and the director's. Hand
back: findings ranked (must fix / follow-up / note) with file:line and what a player would see; what you checked and found right; MERGE, MERGE AFTER FIXES or NOT. Write it to `notes/reviews/autochess-invite.md`
on claude/director-notes (pull --rebase first), and message the director (session_01JuCWRvS8s1R844zXALBNfq).
**The repo is public: a weakness that works on the live site today goes only in your message to the director, never in a file.**

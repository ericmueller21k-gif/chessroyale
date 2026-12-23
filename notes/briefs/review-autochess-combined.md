# Review: #1699's combined push (Dec 23), full lane, a fresh pair of eyes

Read `notes/briefs/rules-common.md`, `notes/reviews/autochess-screen.md` (two reads so far, MERGE at d1e30dbea), docs/areas/autochess.md and ranked.md ("the queue").
Read only what's new: `git diff 13aaf403d...79e87446c56c04fdae0c0754542ff6b97c6b532a` limited to commits 65bfa8cd3, c4ad21eb2, c57aef017, b4c1c6b31, 7a3d1cb6a, 891c808d5 and
41e03409d, plus how the merges (aeacb58ad, 075f23bf5, 79e87446c) were settled. PR text: `notes/pr-body-autochess-screen.md`. Read-only: push nothing, change nothing.

Look hardest at:
1. **The search (1 v 1 is live and ranked):** each search names itself and so does its cancel (`queue.ts` `SearchId`, `enqueue`, `cancel`, `joinPlaying`; `matchmaker.ts` `ask`; `duel.ts`).
   A cancel that arrives late, twice, before its own search, or never; two tabs; a reload that resumes a search; a party or an invite that ends one; an app from before the deploy against the
   new server and the other way around; someone making up or repeating names to jump the line, dodge an abandoned game's cost, or end someone else's search or game.
2. **Who gets in:** Auto Chess against people is for admins and beta testers. Nobody else by any route: the page, the queue's door, the socket, an invite, `/api/me`. A tester who is taken off loses it.
   Testers' emails never in an answer, a log or an error.
3. **`/api/me`:** the tester mark comes with the account's own row; nothing else changes for an ordinary player, and no extra D1 read.
4. **Leaving:** Back, the side menu and a friend's invite just after a reload in a running game ask first; Challenge is greyed in a 1 v 1; none of them asks when there's no game.
5. New tests: break each new guard once and see that a test fails. The writer says one has none (the side menu's question after a reload): say how much that matters.

Run the unit tests and typechecks of the packages touched, and the browser specs you need for a doubt, no more. A fair-play weakness that works today on the live site never goes in a file on
this public repo: send it to the director in the message only.
Write it as "Third read" at the end of `notes/reviews/autochess-screen.md` on claude/director-notes if you can push there; if not, put it all in the message. Send the director the word: MERGE, or MERGE AFTER with
the fixes, each with file and line, how it's reached and how sure you are.

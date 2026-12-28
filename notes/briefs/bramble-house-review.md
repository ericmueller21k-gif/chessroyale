# Review: Bramble's Honey Tree (home, shop, crate, token, ride). Read-only, full lane because a crate has odds. About 45 minutes

The change: `git diff origin/main...origin/claude/bramble-house`. What was asked: `notes/briefs/bramble-home-build.md`; Eric's design: `notes/designs-bramble.md` (both on claude/director-notes).
Read `notes/briefs/rules-common.md`, CLAUDE.md, `docs/rules/eric.md`, `docs/areas/shop.md` (boss crates, tokens, rides) and `docs/areas/town-square.md` first.

Find what's wrong, most serious first. Look hardest at:
1. **The crate:** its odds, tiers and price are the same rules as every boss crate; the Honey Wand is the only Mythic; every id it can give exists and can be worn; the odds page adds up; buying it through the
   server (local server, a test account): charged once, refused when short, a prize arrives. The build didn't try a real buy.
2. **Who can see or get it:** a player who isn't an admin can't see the home, buy the crate by a direct request, get his token from a drop, or get the Honey Wand from any other crate, bonus, tutorial crate or welcome item.
   What happens to something an admin already has.
3. **The town:** the changed lot and street plan (nobody boxed in, no path lost, the removed lamp), the bake, the load, the ride's frames in memory.
4. **The room and the challenge:** walls, doors, the stools; the God King's attack in the challenge's opening scene was not clearly seen by the builder: watch it frame by frame, phone and computer, also with a champion worn.
5. **The ride:** all four directions, the smallest and biggest pawns, a tall hat, a held item, the locker, the crate's opening, the end of a match.
6. **Every key size** for the new screens (the layout watch's own check: nothing cut, nothing over a button, letters not under their limits).
7. The words players read: American English, whole plain sentences, one at most in a box.

Change nothing on the branch. Write findings with file:line and how you proved each to `review/bramble-house` (REVIEW.md, pictures only where they show a fault), then message the director: must fix, should fix, nits, and what you didn't check.
Don't wait for CI. A weakness in accounts, coins or fair play that works in the live game today goes in the message only, never in a file.

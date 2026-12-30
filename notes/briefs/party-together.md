# A party that stays together (design first; nothing is built until Eric says yes)

Read `rules-common.md`, CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `docs/areas/hub.md` (friends, parties), `accounts.md`, `matchmaking.md`, `squads.md`, `battle-tower.md`, `town-square.md`, and the decisions named party, friends and invite.

Eric (Dec 30): "I think we also need a feature where you can host a party and people don't leave … you can invite people from home screen or whatever and they join ur party and they are in there till they leave or u leave etc, so you can keep the party whole until you want to disband it, ie you could have the host click chess
town and you all load in, could then maintain the party if u fought the hidden boss etc. Issue is how do we fit this into the main page ie a 'party' button, maybe we just do this, the friends button, within it on top there's a start party or if ur in one it tells you plainly and says who is in it with options for each
person like promote or kick etc".

Today each mode has its own party that ends with it: Boss Battle 3, Battle Tower 4, Squads 4, 50 v 50 8, the Hidden Boss's room 4, Auto Chess's invite of 1.

**1. What's there** (short): how each of those is made, joined, left and ended, in the app and on the server, and what they share (`squads-party.ts` and its object). What can carry a lasting party, what stands in the way.

**2. How it should work.** Decide each, with the reason in one line; keep it simple enough to say in three sentences to a player:
- Starting, inviting (friends, a link, someone in the town), joining, leaving, promote, remove, ending it. The leader leaving or losing the connection. How long a party lives with nobody online. One party at a time.
- **The leader picks where to go and everyone comes along**, member by member: in a menu, in the shop, in a game of their own, on the tutorial, away. What a member sees and may refuse. Nobody is ever pulled out of a running game.
- Each mode with a party too big or too small for it, one who can't enter (level, a lockout, not signed in, resting mode). How big a party may be. After a game: back together, with "again" one tap away.
- In Chess Town: you all arrive together, see each other marked, and stay a party while each walks on their own; into the tower and the Hidden Boss's room together.
- What becomes of today's separate parties: they should turn into this one, not sit beside it as a seventh kind.
- Chat among the party: only if it falls out for free from what exists; else later.
- What fair play, blocks, Do Not Disturb, focus mode and guests mean for it.

**3. The pictures** (phone 390x844 and the whole computer page 1366x768, made from the game's own parts, checked hard):
- **The friends window**, as Eric says: "Start a party" at its top; in a party, plainly that you're in one, who's in it (their pawns), who leads, and for each person promote, remove; leave and end. Friends below with Invite.
- **Home** in a party: how you see at a glance that you're in one, with no new clutter and nothing moved (Eric: nothing hidden, nothing shifts). The friends button is the way in.
- A member's view when the leader picks a mode, an invite arriving, the town with the party in it, and after a game.
One recommendation, and one alternative only where the choice is real.

**4. The plan:** the parts in order, each able to ship by itself, what each touches, its lane (protocol, stored data), its tests, how long, and what could go wrong. At most three questions for Eric, in plain words, each with your answer.

**Deliver:** `notes/party-together-design.md` on the notes branch (at most 150 lines), pictures on `stills/party-together`, a message to me. Then stop. Six helpers are testing today's parties beside you (`party-test-common.md`); read their reports as they come (`notes/party-test-*.md`).

**Members who aren't the host (Eric, Dec 30):** "gray out modes they can't choose and just make it say 'leave current party to queue' or something, and an option maybe just make that instead 'leave current party?' on the same popup". So: modes and PLAY greyed in place; a tap opens
one pop-up, "Leave current party?", with Leave party and Stay.

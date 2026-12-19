# Santa's Sleigh Ride in his prize match is the engine server's pick (Dec 19, 2026)

The Sleigh Ride and the server-refereed match met on main and broke each other: the ride's step asked the player's device, which
took the match off the server's word, so no win that saw a ride could reach the Claus Crate. The first fix landed the ride by
its fallback, each rider hopping a rank, with no engine looking at it.

The director's call, the same day: the prize match's ride is searched on the engine server, and the cost is accepted. Eric's rule
for the ride is "a small edge over where he was, never a crushing one", and a hop nobody searched can be a big one.

- **Same list, same rule.** The server searches the candidates a device would and picks with `pickRide`, in the same two looks.
- **A few at a time.** The engine server is one queue for every match. Four positions are out at once, so another match waits
  behind a few of his searches and never behind all 54.
- **One deadline, 30 s** (20 s first; the review measured 10 to 17 s a ride on an idle engine). Past it the pick is made from
  what is in, the proper look's numbers over the glance's. With nothing in, nobody rides. That is neutral, where a
  hop is a guess and "no result" would throw away a match for one power.
- **No mate flag.** The engine server never reports one, so a position at the decided bounds counts as one.

Not done: a run against the production engine server, and asking again after a deploy mid-search.

Code: `packages/server/src/bosses/santa-ride.ts`, `lobby.ts` `rideAsk`. Area page: [santa-match.md](../areas/santa-match.md).

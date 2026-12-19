# Santa's fight from the maze is the server's match

Dec 19, 2026. Lane: the director (the maze's host and Santa's match). Area pages:
[santa-match.md](../areas/santa-match.md), [dungeon-tokens.md](../areas/dungeon-tokens.md).

## What was asked

Eric, Dec 18, of the dungeon's matches: "make sure that those matches should probably get run on our server ... just so we can
verify no cheating", with the Claus Crate as Santa's prize. The server's half was built first and no screen started it.

## What we did

After Santa's third line the maze's host asks `POST /api/dungeon/santa` and joins the lobby it answers as a party battle of one,
as the Hidden Boss's refereed fight is joined. The maze still only calls `onFight` and takes a result back.

## The calls

- **No answer still gets a fight.** With the server away or his match resting, he is played on the device as a minion is. That
  fight can end the run and wins no crate. Refusing the fight would strand a player at the end of a long maze. (Guests never
  reach the dungeon, so there is no guest case.)
- **No result costs nothing.** When the server can't referee a turn, the maze puts you back where your move started with your
  token and your extra life.
- **The end card says where the crate is**, from the server's own answer: won, held for a person to look at, or not won.

## What it costs

Two requests a fight at the most. Nothing runs in a frame, and nothing was changed in Cloudflare.

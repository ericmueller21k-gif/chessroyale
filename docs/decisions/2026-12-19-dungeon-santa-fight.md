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

After the full-lane review (the same day):

- **A fight that isn't played costs nothing.** A refused join, a lost lobby, backing out before the battle and a limit's refusal
  all put you back in the maze as a no-result match does. A resign once the battle is up is still a loss.
- **A limit's refusal makes no fight.** A device fight there would win no crate and read as the server's fault. The maze says
  why instead. This is my call for the director to change.
- **The server is asked at his "!"** (Dec 19, the director's call), so a refusal is said before his lines, in two rows. The
  cost: a maze left during his arrival leaves a match open for its 60 s wait.
- **The card's line fits the fight**: "You won" only on the run that won it, "still being saved" after a refereed win, the
  device's line only after a device fight. The card keeps room for its longest line from the start.

## What it costs

Three requests a fight at the most. Nothing runs in a frame, and nothing was changed in Cloudflare.

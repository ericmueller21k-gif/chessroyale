# Boingo's second ultimate: the stacking tower (Eric, Dec 14). Opus xhigh, boss lane. Design numbers below; mockup/GIF for Eric.

## Eric's words (Dec 14, condensed; whole message in the director's chat)
"Like in the arcade... those tower stacking games... a few blocks and they go left and right, so when you stack them, but then as you
get taller and taller, they get down to 2 blocks and 1 block, so we can actually recreate this on the chessboard. He does his normal
Funhouse ult, but then this will be another one of his ults... you stop it just tapping anywhere on the board... 3 to start or 4...
if you stacked 4 and then 3, but one of them was off to the side, it would show a falling animation. It's really simple since we
already have the blocks, it doesn't need to be fancy, it just lights up the tiles... as it gets higher it gets faster and fewer
blocks... If you get 3 from the top, nothing happens. Lower than that... he takes one of your pawns, and if you do really, really bad,
he takes one of your stronger pieces, but basically no one would ever fail that bad. If you get all the way to the top... something
that gives you a slight favor, and he says something about how he can't believe it... utilize this cool blue color."
And: "when it does this... we can screenshot the board and it kind of freezes everything for a moment while you play this mini game,
and it clears all the pieces from the board as well."
(Our own name and look: a generic mechanic, not a copy of any arcade cabinet's name or art.)

## Director's first numbers (put in settings.ts; change if play shows better)
- The board freezes (the clock paused, the position kept), the pieces fade off, the squares become the tower; after, the pieces
  come back exactly as they were, then the result.
- Rows from the crowd's side up, 8 of them. A row of lit tiles slides left and right; a tap anywhere on the board (or Space/Enter
  on a computer) stops it. Tiles past the row below fall off (a short drop and fade); the next row is only as wide as what stayed.
- **Off the edges (Eric, Dec 14): "when the thing is sliding back and forth, it kind of goes off the screen... disappear off the
  board, like to the left and right, and then come back in... it doesn't just hit the left or the right side and then instantly
  come back... move to empty tiles that don't actually exist."** The row travels past each edge onto unseen squares (proposal: as
  far as its own width, so it fully leaves the board) before turning back; tiles off the board aren't drawn. A tap while part or
  all of it is off the board counts as it stands: only the tiles over the row below stay (all off = a miss, the run ends there).
- Width: 3 on rows 1-3, at most 2 on rows 4-6, at most 1 on rows 7-8 (the arcade's squeeze). Each row a little faster.
- Results: all 8 rows = a slight favor for the crowd (proposal: he loses a pawn, his line of disbelief); topping out on rows 6-7
  ("3 from the top") = nothing; rows 3-5 = he takes one of your pawns; rows 1-2 = he takes a stronger piece (never the king or
  queen? decide), all through the normal power path (legal, judged as a power turn, never a check-giving removal).
- How he picks: funhouse or the tower (alternate, or random from the battle's seed; decide).
- Online and crowds: where each player taps on their own device, decide whose result counts (proposal: Boss alone = yours; a crowd
  = the median height of everyone who played); taps are timed on the device, so the server checks each run's taps against the seed
  and its speeds and drops one that's impossible.
- Cool blue lit tiles (a fixed color in both light and dark), his lines (≥ 3 per set; dock lines ≤ 12 characters at 360x640),
  sounds from what exists; every key size; real-speed GIFs on a phone and a computer for Eric.
- **Sounds (Eric, Dec 14): "typical arcade sounds, like for tapping, for as it's moving back and forth... get faster as you're
  going."** A short blip per step as the row moves (its rate follows the row's speed), a tap/lock sound, a drop for tiles that fall,
  a jingle for topping out and a sad one for a miss. Muted devices stay silent like every sound (the sound log still records them).
- **The Battle Tower Easter egg (Eric, Dec 14): "if this happens in the Battle Tower and you get to the top... we'll give 1,000
  tickets for getting all the way to the top, because those tickets can be used for that same run."** On a tower floor, a full
  tower adds 1,000 Tickets to the climb (on top of the slight favor), granted by the server from its own record of the run, said in
  a line and shown on the ticket counter. In settings (`towerTopTickets: 1000`). docs/areas/battle-tower.md, "Tickets".
- **Tickets every time (Eric, Dec 14, replacing "1,000 at the top only"): "always pays out tickets... exponential, like 1,000 is the
  grand prize, and then 250, 100, 50, 25, 25 or something, so you always kind of get a little something."** On a tower floor, by
  rows stacked: 8 = 1,000; 7 = 250; 6 = 100; 5 = 50; 4 = 25; 3 or fewer (even none) = 25. `towerStackTickets` in settings, one entry
  per height. Paid on top of the height's normal result (the pawn he takes still happens). Outside the tower there are no tickets.

## Director's calls (Dec 14; record them in the decision note; Eric may change any)
- Top (all 8 rows): he loses one of his pawns (the one whose removal is legal and costs him least to explain: the seed's pick among
  legal ones), with his line of disbelief.
- Rows 1-2: he takes a rook, bishop or knight of yours (the seed's pick among legal removals), never your queen or king. None legal:
  a pawn. None at all: nothing.
- Which ultimate: his first in a battle from the seed (50/50), then they alternate. A test switch for each (`?power=stack`).
- Off the edges: the row travels as far as its own width past each edge before it turns back.
- A crowd: the median height of everyone who played (ties round down); Boss alone and 1-on-1: yours. The server checks each run's taps
  against the seed and its speeds and drops one that's impossible (then it counts as a miss on row 1).
- Start from main once PR #1411 (Stranger floors) has merged if it touches the same files; otherwise from main now.
Workflow: branch `claude/boingo-stack`; push at each real step; GIFs and key-size sheets on a separate branch
`claude/boingo-stack-stills` (never merged); report to the director with send_message; don't open the PR.

# 50 v 50, razor sharp: two helpers (Dec 31)

Eric, today: "send 2 helpers now new ones to play 50v50 and go through it and look for oddities and slowness, things that break, needs to be razor sharp, this mode
I think will be popular, it's close but maybe we can find something that's slowing it down or other things idk".

Read first: `notes/briefs/rules-common.md` (this branch), CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `.claude/LESSONS.md`, `docs/areas/crowd.md`, `matchmaking.md`, `board.md`,
`screen-containers.md`, `ops.md` ("Test switches"), and for what's already known `notes/SMALL.md` and the newest entries of `notes/STATUS.md`.

**Play it like a person first.** Real taps in the real game (your own `wrangler dev` server, bots filling the seats), from home to the end page and Play again, whole games, not scenes. As a white and a black
player, cut early, cut late, winning, losing, drawn. Record video and frames; look at them. Your first hour is playing and noting, not reading code.

## Helper A, "speed": what makes it slow or heavy
Every place a player waits or the page stutters, measured, on a phone (390x844, CPU slowed 4x and 6x, "Fast 4G" and a poor line) and a computer (1366x768, 1920x1080):
- Tap to answer: from a tap on a piece or a square to the first drawn change; from your pick to seeing it counted; from the turn's end to the piece moving. Every pause with its cause: is it a designed
  one (settings), the server, the network or our own drawing?
- Home to seat, seat to the first move, the votes, each round's reveal, the cut, the end page: how long each takes and which part nobody needs.
- Frames: long frames and what's in them (a trace each for the vote, picks streaming in from 49 teammates, the reveal, a capture, the scoreboard reordering, chat busy, the cut, the last moves, the end page). Which
  components draw again when nothing of theirs changed? Which styles make the page lay itself out again? A game's last minutes against its first: elements, listeners, memory.
- The line: size and number of messages a player gets a minute with 100 seated, what's repeated or unused in them. The server's work per tick with 100 (local only).
- The engine on the phone during play: does the judging in the background take frames from the board?
There's no `@perf` test of a 50 v 50 in `e2e/perf.spec.ts`: write one with a budget once you know what's normal.

## Helper B, "oddities": what looks wrong, breaks or confuses
- Two, three and eight real pages in one game (both teams, a party), the rest bots; then things going wrong at every stage: reload, Back, phone asleep 30 s and 3 min, line lost and back, two tabs, leaving and coming
  back, the leader leaving, joining at the last second, a tap as the clock ends, a pick changed twice, a premove or a promotion pick at the very end, castling, en passant, a ballot tie, nobody picking, resign or draw votes, mate on the last move.
- All 8 key sizes, light and dark, long names, all five other languages on the match's own screen. Things that jump, flash, overlap, get cut, or stay up too long. Numbers that disagree between places (points, place,
  players left, rank points, XP, captured pieces, the end page against the match).
- Is it clear? As a new player: what's happening, whose turn, what my pick did, why I was cut, why I moved up. Does anything on screen say something that isn't true?
- Sound: missing, doubled, late.

## What to do with what you find
1. **A list first**, the worst on top, each with: what you saw, how to make it happen, a picture or number, the cause in the code, how sure you are, and the smallest fix. Push it as `notes`? No: send it to me by message (≤60 lines),
   and the pictures on a branch `stills/crowd-razor-a` or `-b`. First list within about 90 minutes.
2. **Fix straight away, on your own branch**, what's plainly a bug or plainly slower than it needs to be and changes nothing Eric decided: one commit each, with a test that fails without it (run it on the old code and say so).
3. **Don't change without asking me:** how long anything designed lasts, rules, points, cuts, layout, words' meaning, what bots do, anything in `docs/rules/eric.md` or its guard tests. List those as proposals with a picture.
4. A guess is not a find: anything you can't make happen again goes in a separate "maybe" list. "Nothing wrong here" is a good answer for a part: say what you tried.
5. (Rule changed Jan 1, Eric: everything found goes in a file on GitHub like all other work, numbers and weak spots included. Only passwords, keys and real people's names stay out.)
Leave the clean-up helpers' work alone (branches `claude/lean-*`): dead code isn't your job. Never test on hunchess.com, and no load on anything but your own local server. You are two: A sends B the oddities, B sends A the
slow spots; don't both fix the same file (A: the match's drawing, `net.ts` and the server's messages; B: everything else; ask the other first when it's the other's).

## Deliver
Branches `claude/crowd-speed` (A) and `claude/crowd-oddities` (B), pushed at each step, no PR (I open it); PR body per rules-common; a short decision note only if something was decided; `docs/areas/crowd.md` true.
Reports to session_01JuCWRvS8s1R844zXALBNfq by message. Read your notifications between steps.

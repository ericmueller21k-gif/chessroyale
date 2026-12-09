# A challenge's late start says so; loading the battle ahead measured and dropped

Lane: targeted (the battle's start flow from the town). Brief: `notes/briefs/challenge-loading.md` (Eric, Dec 9: "the moment you hit
challenge, it can probably just start loading it in the background"; "loading screens are preferred over any time a frame is dropped").

## The finding
The battle can't load ahead under today's rules, and what could be moved doesn't pay. Under the boss's transition the cover holds for
three things (a phone slowed 4x, Alfil, from the cover): the town closing, about 0.2 s; Stockfish starting, about 0.35 s, while the
battle's code loads for free beside it; the match and its first drawing, about 0.25 s. Stockfish can't start earlier: it stays ended
while the town is open (Nov 27, iOS reloaded the page out of memory).

Tried, each against main taken in turn (`scripts/challenge-load.mjs`, medians of 3, Alfil and Babur, 1x and 4x), and dropped:
| What | Result |
| --- | --- |
| The battle's code and his figure under the black on the way in | the hold 0.1 s shorter; the black 0.25 to 1.0 s longer |
| His theme from the Fight tap | the walk's worst frame 117-133 → 167-233 ms (4x) |
| Maia's files from the Fight tap (40 MB, read on the page) | the intro's worst frame 83 → 150-183 ms (4x) |
| His figure made while Stockfish starts | Alfil's worst frame under the transition 100 → 217 ms; the hold +0.3 s at 4x |

Main, the intro's end to the battle showing: Alfil 1.13 s (4x: 1.98 s), Babur 1.42 s (4x: 1.98 s), of which 0.6 s is the transition
coming in. With this PR: the same (Alfil 1.18 s, 4x 1.97 s). The walk's and the intro's frames: unchanged.

## What this PR changes
- **Player-visible:** a battle still not started 1.5 s into its transition's cover shows a small card over it, "Loading the battle…"
  with the loading card's sliding bar, until the battle shows (`town/late-card.ts`, `CHALLENGE_FEEL.lateCardMs`). Seen only on a late
  start (a first visit's files on a slow connection). New text: "Loading the battle…" *(mine)*.
- `?lateStart=MS`, a test switch: holds a town challenge's start back under its transition (ops.md).
- `scripts/challenge-load.mjs`: the measuring script (each stretch's length, worst frame and long tasks; `net=4g`).
- Docs: the decision, town-square.md (5 lines), ops.md (the switch).

## Checks
- Changed: `e2e/boss-challenge.spec.ts`, Alfil's test (phone and computer), old → new: the first challenge went straight to the battle →
  its start is held back 3 s; the card shows over the covered storm, says "Loading the battle…", is whole in the window, and is gone as
  the battle shows. Fails on main's build (no card), passes here. No guard test changed.
- Stills: the card at all 8 key sizes, `notes/assets/challenge-loading/late-card-key-sizes.png` on `claude/director-notes`.

## For the director: what would make the battle start at the intro's end
1. Let the street go as a challenge goes in (under its black): the cover loses the town's closing, and with the street's memory freed
   Stockfish could start during the intro. Cost: Back during the intro reloads the street under its card. Touches Town.tsx and world/.
2. Engine lane: draw the battle before the engines answer (about 0.35 s off the cover, no memory change).
3. Engine lane: Maia's files read by the service worker, off the page, so they can come down during the intro.

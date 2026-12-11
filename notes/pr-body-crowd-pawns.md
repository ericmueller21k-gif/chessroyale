Title: Vote screen: the crowd's pawns drawn once for all the votes, not rebuilt at every vote

## What changed
- Each other pawn on the vote screen is keyed by its player, not by the vote (`screens/Vote.tsx`). Before, all 100 dressed pawns were
  built again as each vote opened. Each pawn's art is kept as one element, and its look stays the same object from vote to vote.
- Nobody walks back: a pawn glides only with `.in` (into a zone). As the next vote opens it's on its side at once (`styles.css`).
- The pop starts again by class: every other vote uses a twin animation name (`fresh-b`, the same fade). Reduced motion still turns both off.

## What players see
Nothing new: the same pop, glide, depth order and moving items. A vote opens without a hitch on a slow phone.

## Measured (phone emulation, 4x CPU, longest main-thread task in ms over 3 rounds, builds taking turns; traces on `stills/crowd-pawns`)
| | main | this PR | #1367 | #1367 + this PR |
| --- | --- | --- | --- | --- |
| The turnover into vote 2 | 258, 298, 571 | 120, 117, 148 | 715, 304, 198 | 72, 94, 78 |
| The first vote's render | 1237, 854, 801 | 1309, 585, 644 | 526, 544, 654 | 760, 582, 583 |

A later vote's turnover is well under 200 ms. The first vote's render is not, and its largest share isn't the pawns: on #1367 plus this PR
with no pawn art drawn at all, it was 360, 813 and 548 ms (Preact building the screen and taking the queue down, plus OwnBoard's size
read forcing the first layout). The pawns add about 150 to 250 ms across that task and the frame after it. That floor is the next lever,
outside this job.

## Changed checks (old → new). This edits a guard test, so it needs Eric's OK
- `e2e/votes.spec.ts`, "the vote board…": the per-frame walk-back record kept every pawn element's last place for the whole run. Now it
  starts over whenever the vote shown changes (`.vote-step`'s text). Before this PR each vote drew new pawn elements, so the old record
  was in effect per vote too. Proof that it still guards: with the old glide put back (left/top transitions without `.in`) it fails with
  "pawns that moved without voting: bot0 in vote 1, …".

## Tests (local, phone)
votes.spec "the vote board…", "time's up…" and "online, the time control's increment…"; formats.spec "boss raid (solo)…" and
"Play now…" (online Crowd): all pass. Typecheck clean. Key sizes: one sheet 2.6 s into vote 2, `stills/crowd-pawns`.

Lane: targeted (`screens/Vote.tsx`, styles.css, one changed check in a guard spec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrXGpZw7UH7ZcMqcyE

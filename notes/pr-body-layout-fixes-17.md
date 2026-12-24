# Play again goes straight to the queue, and one count for a match's places

Findings 124 and 125 of the layout audit. Finding 126 (the Chat tab on small phones) is not in here: it waits for #1776 and #1778.

**What players see**
- **Play again after a 50 v 50 or Squads:** home no longer flashes up between the result and the queue. The result stays with Play again
  greyed until the queue is there. Going back to your 50 v 50 party had the same flash and the same fix. If the server refuses or can't be
  reached, you land on home with the reason, as before. Home still works while it asks, and stops the asking.
- **The end of a 50 v 50 somebody left:** the top says "1st of 100" over "All 100". It said "1st of 99". The same count is used by the cut
  screen ("You're out: 82nd of 100") and boss battles with others.
- **A boss battle everyone else left:** the board, scoreboard and chat stay where they are. The computer's board used to jump sideways (71 px
  in a raid, 50 px in the tower) and the scoreboard went. The end page is as before, without a crowd's lines.
- No new text. No place, point or reward changes.

**Why**
- 124: the match was dropped before the server was asked for the next lobby, so home showed for as long as the answer took.
- 125: the app counted the lobby's list, which loses whoever leaves. They keep their row and place, so the standings are counted now.

**Checked**
- Every frame from the tap, main against this branch, phone and computer, at normal speed and with 1.5 s added to the answer: main goes
  result, home, queue; the branch goes result, queue. The party the same. Refused, and Home tapped meanwhile: both end on home (phone).
- The end page at every key size, 440x786, 390x664, 1886x959, 1536x730 and 320x568, light and dark, with a made-up result: only the line
  with the number changed.
- Squads was walked on a phone only. 1 v 1 and Auto Chess show their search in the same step, and boss battles go home or start again
  without a gap: read in the code, not walked.
- A friend leaving a raid lobby and a tower floor, main against this branch, at 440x786 and 1886x959, to the end page.
- Typecheck, the app's 4,872 unit tests (before main was merged in) and the three browser tests below (after).
- Sheets: `play-again.png`, `count.png` and `friend-left-*.png` on `stills/layout-fixes-17`.

**Checks added** (none changed or removed; no guard of a rule in eric.md touched)
- `matchmaking.spec.ts` (the ranked 50 v 50) and `squads-play.spec.ts` (the Classic final): Play again greyed, then result, queue and
  nothing between. Both fail on main.
- `friends.spec.ts` (Play again with a party): the same, from the result to the party.
- `crowd-midgame-net.test.ts`: the count after somebody left, and which end page a boss battle shows then.

**Lane:** targeted. No server or protocol change.

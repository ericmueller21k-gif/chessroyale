# Quick lines: 8, one a square (Dec 13, 2026)

Eric, Dec 13, after seeing the 1 v 1's start: "I like the way you put them inside of the chess pieces [squares], so I guess we need to
make it 8, so it's all 8, and then it makes more sense." The brief: `notes/briefs/eight-lines.md` on `claude/director-notes`.

- **The cap:** `QUICK_CHAT.maxLines` 7 → 8. The server's cap is the same setting (`cleanChatPickList`), so it takes 8. A stored list of 7
  stays 7 until the player adds one. The profile's count reads "n/8" (its existing "n/cap" form).
- **The 8th default line is "Let's go!"** (`lets-go`, the free pack's greetings, said to everyone). It fits any game, and it fits the
  1 v 1's start best of the free lines left, since the start is where these lines are buttons. "Well played", "So close!" and
  "Rematch?" read as lines for during or after a game, "Hi all!" is for a crowd, and the crowd's plans stay out of the defaults.
  The order keeps the groups together: Good luck!, Have fun!, Let's go!, Nice move!, Wow!, Oops…, GG, Thanks!.
- **The start's buttons fill your third rank, a to h,** one a square, and their count reads `QUICK_CHAT.maxLines` (the review's note B:
  no hard-coded 7).
- **Where your pawn stands:** through the result it stays where it voted, as before. In the countdown (and through the result, for a
  pawn with no pick or a Weekly Cup game) it stands on your fourth rank's a square, from your side: White's a4, Black's h5
  (`duelTalkSpot`). That square is outside every zone (they're files b to g), well clear of the countdown in the board's middle, and
  right over your first button, so the pawn never covers a button and its bubble still comes from it. The other player's pawn mirrors
  it on their side. The other option, staying in its zone through the countdown, would put a Blitz voter under the countdown digit.

# Squads recorded for fair play (Dec 2, 2026)

Eric, Dec 2: "Is there a smart way we can run it on all game modes PvP". Every person's Squads pick is now a `FairMove`, written
with their result and read by 50 v 50's score. No schema change.

Calls made:
- **The judge** is Squads' own device work: the board's top moves (the half's bot work when it has them), then a pick outside
  them scored from the position after it. Only idle devices take it, so the bots never wait.
- **Trust:** numbers resting on the picker's own party's devices alone never count; when two parties' devices are up, both
  answer. A pick no other party could judge isn't asked.
- **No crowd:** teammates see each other's picks. An engine user's 20 counted picks score about 16 (review),
  10 about 7 (watch).
- **Skips:** a Stockfish token's lines (`engineToken`), blocks that took moves away (`power`), a teammate's same pick made first
  (new `teammate`), and admins, whose Cheat lines never reach the server. Squads has no premoves.
- A result written as the match ends can miss its last half's picks. No sim: no signal changed.

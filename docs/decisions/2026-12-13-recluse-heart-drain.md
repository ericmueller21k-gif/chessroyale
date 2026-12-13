# The Hidden Boss's phase 2: your heart at stake drains live (Dec 13, 2026)

**Eric's words:** "it's hard to tell how much time you have before you lose one... each one should like tick, like drain basically
from top to bottom. And then when it reaches 0, then it like, it disappears while it's still your turn. Right now, it only goes away
after you play a move."

**Why it seemed to go only after a move.** The cut already landed live: solo checks every 200 ms, and the server's alarm is set for
the moment the move turns slow (both covered by tests). But players are told 5 s while the move is judged at 6.5 s (the hidden
allowance for lag), the cut heart stays drawn whole through the slash's 0.5 s wind-up, and nothing on screen showed the time running.
So a move made around 5 to 7 s looked as if it took the heart with it. This was a display problem, not a bug in the rules, server
or sync.

**What changed.** The top heart left on your board drains from the top while it's your move (`heartDrain`, `RecluseHearts.tsx`). It
runs over the whole judged time (`slowJudgeMs`) from the board's `turnAt` on the synced clock, and while paused it holds where the
clocks stopped. It's empty at the same moment the rules cut it, and then his slash cuts the empty shell. The drained part takes the
empty slot's look, so at empty it already matches the slot the cut leaves (dark mode hid the full heart's dark outline). After the cut,
nothing drains for the rest of that move. Your move made, the heart is full again. Bots' boards never drain, because their hearts are
cut by the think they rolled.

**Call: drain over 6.5 s, not 5 s.** If it drained over 5 s, the heart would sit empty for 1.5 s and still be yours, and a move then
would keep it: the same mismatch Eric hit. The rules text still says 5 s, and the allowance stays unsaid. No new setting: the drain
uses `slowMoveSeconds` and `slowAllowMs`. Lane: targeted (boss content).

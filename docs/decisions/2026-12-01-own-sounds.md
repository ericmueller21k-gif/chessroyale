# Our own move, capture and castling sounds (Dec 1, 2026)

**Eric, Dec 1**, after six rounds of listening to ours beside the PyChess knocks: "Yep, you got it now. Do letter A
over B. A is the way to go. Good work." (His notes on the way: crisper; "some texture sound" behind the move; the
capture's second sound less muted, "the exact rhythm", then its pitch.)

- **What changed:** `sounds/move.mp3`, `capture.mp3` and `castle.mp3` are now made from nothing by
  `scripts/make-sounds.py` (same length, loudness and byte size as before); the six "classic" variations are made from
  those by `scripts/piece-sounds.py`. No PyChess audio, GPL sound, notice, credit or source archive is left.
- **Castling** (Eric, on the new move knock twice: "This one sounds like a muffled knock. It needs to sound more like a
  real knock"; then, of three candidates beside the old one, "B is good"): two brighter, harder knocks at the old
  castling sound's timing and balance.
- **Calls made:** Kenney's options
  were not re-leveled: the new defaults measure within 0.04 dB of the old by the script's own measure. The picker's
  ids and labels are unchanged, so every stored pick still works.
- **Checked in the game:** through the game's own sound path (its 6 kHz low-pass); the numbers are in the PR.
- **Every chess sound is ours** (Eric, Dec 1, by the director: the Handbook is to say the chess sounds are all
  original, made from scratch): the picker's nine options from Kenney's CC0 pack are removed, not remade (Eric had not
  heard remakes; fewer, known-good options beat nine unheard ones). The picker is now five moves and four captures; a
  device that had picked a removed option hears the default.

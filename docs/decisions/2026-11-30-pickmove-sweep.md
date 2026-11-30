# The pickMove sweep (Nov 30, 2026)

- Why: twice an e2e test's own move picks let a boss mate it mid-test and main went red (recluse's a-pawn, Nov 20; Boingo's pie, Nov 30, #1105). Fix the cause: every spec that picks its own moves while a boss or bot plays on now picks through `pickMove`, its own choice first (`prefer`), so a move that lets the other side mate at once is never played while another isn't.
- Changed (test only, no check changed): alfil (the queen hang), banner-time (QUEEN DOWN!'s hang, then queen out, then the king's pawn), stranger (Storm's Fire turn), squads-replay and squads-three-boards (the Relay move), perf (seven boss battles' `move()`).
- Left: a single move early in a game, a refused tap, a fixed position, or a capture the test needs (alfil's queen trade: `pickMove` ranks captures last, so `prefer` can't put it first; low risk, his queen gone); judges (Crowd's rounds go on after a mate; it counts judged reveals).
- Not changed, for the director: `chooseMove`'s `want` (boss-battle.ts) skips the mate guard; its wants are early knight or pawn moves today.

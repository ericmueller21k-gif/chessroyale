# A judging device that doesn't answer is remembered (Dec 31, 2026)

Found by the Battle Tower sweep: a device that let its 15 s window pass was drawn again round after round. Hosts and boss checkers had a
memory of this; judges had none. How it works now: `docs/areas/engine.md`, "A device that lets a whole window pass".

**Calls:**

- The window counts from when the job was sent, even when the engine server has already settled the job. Jobs lost to a dropped connection
  don't count.
- The try every 5 rounds is a copy of a job, never a judge's place. In a place, a silent device can leave its honest partner's answer standing
  alone, and the partner is then paid as for a solo game.
- After 3 missed windows the mark stays for the match, for the draw only.
- Never a strike or a fair-play note: a phone can be asleep.

**Measured** (the lobby's code, a test clock, 120 rounds, one silent device), mean wait for scores, before and after: three devices 4.1 s and
3.6 s, or 7.5 s and 0.5 s with no engine server; two devices 4.5 s and 3.6 s, or 15 s both ways with no engine server.

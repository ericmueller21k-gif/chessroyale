# One ranked game at a time (Dec 3, 2026)

The ranked audit's issue 4 (probe 3): once a ticket was placed, the same account's next first ask (a second tab or device) was a new ticket,
so one account could play two ranked games at once. The leave rules and fair play assume one.
- The queue remembers each account's latest game (`QueueCore.playingOf`, up to three hours); a first ask while the game says it isn't
  over is refused: 409, "You're already in a 1 v 1 game. Finish it before you start another one." A game that can't be asked counts as over.
- Where I differ from the probe: it asked `QueueCore` alone to refuse, but only the game knows whether it's over, so the test is the
  matchmaker's (`duel-queue.test.ts`, "one game at a time").

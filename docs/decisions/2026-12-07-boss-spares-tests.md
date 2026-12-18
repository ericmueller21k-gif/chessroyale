# A boss never ends a battle an e2e plays by his own move (Dec 7, 2026)

- Brief H1 (pipeline audit Dec 7, "fix the cause"): five boss specs flaked with "play" expected, "results" got (pie, recluse, zebra Nov 27-30; pig, xp Dec 4).
- Cause: none stopped early or on a clock. The boss really won (a mate, a mate through his ultimate, pig's "Defeat" right after his reply to a forced duel) while the test still needed the game; each spec fix guarded only its own way (pickMove's mate-in-one guard, `?ult=0`).
- Fix: a test switch, `?spare` (`settings.bossSpareTest`): in a solo battle the boss never plays a move that ends the game while he has another. The e2e harness turns it on in every context (`bossesSpare`, helpers.ts, as `quietEvents`); `?spare=0` turns it off. When no move of his ends the game his search and brain run exactly as before.
- Call: pig's showdown test picks a duel whose best reply goes on (a mating reply is what the switch replaces). Solo only: no online flake had this shape.

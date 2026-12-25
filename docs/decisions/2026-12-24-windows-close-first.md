# A window over a page closes before the page moves (Dec 24, 2026)

The tapper (`e2e/tapper.spec.ts`, a robot that uses every screen at random) found the feedback sheet, the sign-up prompt and "Turn on
chat?" left open over another page after Back: they are drawn outside the page, so Back changed what was under them.

- Those three have a history step of their own now (`BackStep`), as the other pop-ups drawn outside a page do. Back closes them and the page
  stays. A pop-up inside a page still goes with its page (the Dec 21 call).
- Nine windows closed on a tap outside but ignored Escape. They share one hook, `useEscape` (`hooks.ts`). New windows use it.
  With several open, the one opened last closes. It never throws away typed feedback, or a name or drawing you haven't saved.
- **Back in a game still moves nothing** (the Dec 3 call), and now that holds for the address too. In a lobby, a match, a 1 v 1 or its queue,
  Squads, a tower floor, Auto chess or the Colosseum, the address became the page before's, so a reload opened that page and you
  were out of the game.
  The app puts the game's own address back.
- The tapper runs by hand and never in CI: a random run can't be a gate.

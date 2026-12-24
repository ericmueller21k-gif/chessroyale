# A window over a page closes before the page moves (Dec 24, 2026)

The tapper (`e2e/tapper.spec.ts`, a robot that uses every screen at random) found the feedback sheet, the sign-up prompt and "Turn on
chat?" left open over another page after Back: they are drawn outside the page, so Back changed what was under them.

- Those three have a history step of their own now (`BackStep`), as the other pop-ups drawn outside a page do. Back closes them and the page
  stays. A pop-up inside a page still goes with its page (the Dec 21 call).
- Nine windows closed on a tap outside but ignored Escape. They share one hook, `useEscape` (`hooks.ts`). New windows use it.
- The tapper runs by hand and never in CI: a random run can't be a gate.

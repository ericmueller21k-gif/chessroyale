**The practice players' program says it stopped, and that's the last thing the server hears.** Its regular heartbeat could still be on its way when the program stopped. It then landed after the last one, so the server's newest word was "still running", and the next copy of the program refused to start for about 2 minutes. `unit (2)` failed on this once, on #1899.

- `scripts/residents/run.ts`, `beat()`: no ordinary heartbeat starts once the program is stopping, and the last one waits (5 s at most) for the one on its way.

**What players see:** nothing.

**Changed checks:** one new test in `residents-program.test.ts`, "stopped while a heartbeat is on its way…". It holds a heartbeat back for a second and stops the program meanwhile. It failed on the old code and passes now, six times over with the machine busy. No existing check changed.

**Tested here:** typecheck, `residents-program.test.ts` and `residents-start.test.ts`.

Targeted lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

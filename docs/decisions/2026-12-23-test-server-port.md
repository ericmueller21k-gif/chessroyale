# The kill switches' test server starts again when a port is taken (Dec 23, 2026)

`e2e/kill-switches.spec.ts` starts a second `wrangler dev`. On #1701's run it stopped at once with "bind(): Address already in use", and
the retry passed. Port 8789 itself had just been checked and was free; the runtime takes others too and doesn't say which one failed.

**Call:** a start that ends with that message is made again, twice at most, inside the same 120 s. It's over before any test begins,
so no check of the game is retried. Any other reason still fails at once, with the log's end.

**Tried** with a stand-in for `npx`: one failed start passes now and failed before; another reason fails on the first start; a port taken
every time fails after three.

**Not known:** which port it was. If it comes back after three starts, the log's end is in the error.

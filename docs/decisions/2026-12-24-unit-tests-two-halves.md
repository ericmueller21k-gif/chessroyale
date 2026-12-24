# The unit tests run in two halves (Dec 24, 2026)

- **Why:** on GitHub the `unit` job took 9 to 14.5 minutes that day (563 files), and #1786's was cut off at the 15-minute limit with every
  test passing so far. The number of tests has grown; nothing hung.
- **What changed:** `.github/workflows/check.yml` runs `unit` on two machines: packages/app (326 files), and every other package but
  packages/chess (237 files). The same files run, each once, on every pull request and on main. The limit stays at 15 minutes, `check` still
  needs every half green, and the checks on a pull request's own files run on the first half.
- **Not chosen:** a longer limit, which would have let every run get slower.

# The tower's tests play on when the champion takes a blunder back (Dec 29, 2026)

On #1883's run the desktop's "a floor of Alfil and Big Boy" waited 90 s for a sixth move and passed only on the retry. Its page showed why:
five moves made, "✕ Na4", your turn. The test's sixth move was a random quiet one, a blunder, and the champion's save (once a floor, after
your first five moves) took it back, so the count stayed at five.

`playTo(page, n)` in `e2e/battle-tower-shared.spec.ts` plays your move and waits for your turn with `n` made, playing one more if the first
was taken back. The file's four loops that count moves use it. Tests only; the game is unchanged.

Forced with `?laststand=1`: the old test fails as on GitHub, the new one passes, on both projects.

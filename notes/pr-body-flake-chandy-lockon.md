# Chandy's first-capture test: give him a piece instead of waiting for his opening

Branch `claude/flake-chandy-lockon`. Fixes the flaky check at `e2e/chandy.spec.ts:228` (now `:231`), "his first capture", which failed on
main's run for 8e3ed1fa (run 49133854485, phone) with `kinds` empty and passed on its retry.

**Cause (the test's picker; his brain and the `?power=lockon` switch are fine).** The test played a move only when it left a piece
undefended and attacked. Otherwise it fell back to the moves in name order (a3, Ra2, Ra1, Ra2, ...), which never bring a piece near his,
so whether he could capture at all was up to his own opening. The failed attempt: he played ...e6, ...c5, ...b6, ...Be7, ...Nc6, ...Bf6,
and ...d5 only at move 7, so nothing hung until the 8-move loop had run out. The passing retry: ...e6, ...d5, then c4 hung and he took it
at once. The switch took the first piece offered both times.

**Fix.** Each of your moves gives him what his switch would take (`testCapture` after the move, never the queen). Until a move can, the
test plays a plain opening (e4, d4, Nc3, Nf3, Bc4, Bf4), which brings your pieces to his. Offline, over 2,000 games each against random
and "safe random" openings: the old picker gave him no capture in 8 moves in about 1.5% of games (and only on the 8th in about 1% more,
which also fails, since the loop ends while he thinks); the new one gave him a capture by your 2nd move in every game.

**Changed checks (old → new)**
- `e2e/chandy.spec.ts:231` "his first capture": the moves it plays. *Old* = a move that leaves an undefended, attacked piece (not the king
  or queen), else name order. *New* = a move after which his switch's `testCapture` takes a piece of yours other than the queen, else the
  plain opening's next move. Every assertion after the loop is unchanged, and so is the 8-move limit.

Nothing a player sees changes. Lane: light (a test only). Decision note: `docs/decisions/2026-12-13-chandy-first-capture-picker.md`.
Local: typecheck clean; e2e `chandy.spec.ts:231` on phone, `--repeat-each 5`: 5 passed (16 to 18 s each).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtPW4N9eHtroVeSrxY

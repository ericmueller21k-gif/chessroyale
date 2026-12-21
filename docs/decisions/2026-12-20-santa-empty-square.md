# Santa's missing square stays empty (Dec 20, 2026)

Eric, playtesting: "when the Santa match starts, it's showing like upon flashing ... in the spot where it's missing. There should be
just no piece there until he throws a piece on."

What changed: the scene's mark on the missing pawn's square (`.sm-empty`: an amber fill and outline with a faint pawn breathing in it)
is gone. The square shows the plain board until the thrown piece lands. `e2e/santa.spec.ts` now checks, every frame before the landing,
that no piece and no scene element sits on that square (it used to check the mark's place).

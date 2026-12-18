# A key tap walks its square even between two frames (Dec 14, 2026)

town-street-render.spec.ts:515 failed both tries twice on slow CI shards. It held ArrowDown until a poll saw the step, and a slow
poll came back with the pawn already at (47,31) and the camera turned back. The test can't release the key in time on a slow runner,
and a quick press (`keyboard.press`) can land between two frames, where the app dropped it (1 in 10 locally).
The call: a press counts as held until the key walk has looked at it (`arrows.ts` `fresh`, spent in `keyWalk`'s `start`). A tap
always walks one square, as Eric asked on Nov 17. The test now taps. Held keys and the finger's run behave as before.

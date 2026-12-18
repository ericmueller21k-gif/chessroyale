# The Hidden Boss's transformation theme, scheduled with room to spare (Dec 11, 2026)

Eric: fix the cause, never loosen a test. `e2e/recluse.spec.ts:442` flaked `music:start:recluse-phase3:late`: the music code first saw
the phase change at its first render, about 180 ms before the intro was due (`musicAtMs`, 300 ms in). The call: the phase change's
start is known from his fall (the cutscene's end), so the switch is scheduled from there, `MUSIC.switchAheadMs` (2 s) ahead. Nothing
heard or seen moves: the beaten theme plays until the intro, then fades as before. Solo's phase change starts at its planned moment,
as online's does, so drop and split share one clock. Music off or a hidden page in those 2 s stops the beaten theme early.

## Load flakes (Dec 15): the front room's pop-in and aim, and the lost context's colors, read by frames

**What changed**
- e2e/zebra-home.spec.ts:
  - "nobody pops in" asks the scene's clock where each carrier was between two frames that came far apart.
  - "They turn and aim at you" is checked on every drawn frame against where you stood then.
- packages/app/src/town/shops/zebra-people.ts (test hook only, behind the test switches): `__shopZebra()` gives `drawnAt` and `youDrawn`; `__shopZebra(t)` replays the set-up at moment t.
- e2e/town-street-render.spec.ts (:515, not the :261 guard): after a lost context, waits for the loading card to lift (40 s, as :261 does) before reading colors.
- docs/decisions/2026-12-15-load-flakes.md: each cause, the counts and the music finding.

**What players see:** nothing changes.

**Checks changed (old → new)**
- zebra-home "front room: each carrier first drawn behind the back door (r < 6)" → "first drawn behind it, or behind it by the scene's clock between that frame and the one before, and drawn where the clock has him".
- zebra-home "they turn and aim at you by the door": one poll after the walk (3 s) → "every drawn aim frame aims at you; each aims east, then west once you're west of him (excused only when you first stood west after his last aimed frame)". The poll stays for the stills.
- town-street-render :597 "colors back within 15 s of the restore" → "the loading card lifts (40 s), then colors back within 15 s".
- None of these guards a rule in docs/rules/eric.md.

**Lane:** targeted (specs plus a test hook).
**Load runs:** 10 each under far heavier load than CI's. Pop-in failed 7 → 0, the aim 4 → 0, :597 1 → 0. recluse:592 didn't reproduce in 16 runs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn

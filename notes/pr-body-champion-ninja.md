# Champions, part 2: the Ninja

Branch `claude/champion-ninja`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-ninja.md`. A second champion who can stand in the
God King's place, with his own moves, sounds and lines. Only testers can pick him: Settings, Testing, "Champion", or `?champion=ninja`.

**He keeps the God King's timing and nothing else of his.** Every animation is drawn fresh at the King's frame times and cues. His strikes
leave his nunchucks' tip: exactly the King's spot when he points, one pixel off when he raises them. His 16 sounds are made in code at the
King's lengths and loudness. His lines answer every cue. His name is "Ninja", so labels read "The Ninja has fallen".

**With the God King on, nothing changes.** `champions.test.ts` still matches every frame of his to main's pixels and times.

**The recipe grew by two things:**
- `likeKing` takes a `split`: several pictures inside one of the King's frames, so a spin can be fast while every cue stays put.
- A champion's files go in `e2e/areas.json`, "the God King". Without that, a PR runs every spec.

**One fix found by eye:** the dock draws a dome of shadow behind the King, which his robes hide. It showed between the Ninja's legs. Any
other champion, the Storm Wizard too, now gets a flat shadow at his feet. The King's own style is the same as before.

**Where he appears** (`stills/champion-ninja`, `stills/sheet-*.png`, every key size, each cell checked by eye): `battle`, `strike`,
`last-stand-banner`, `last-stand-blows`, `last-stand-fallen`, `santa`, `two-boards`, `tower-floor`, `hidden-boss-phase-2` (greyed, as the
King is), `settings`. The same branch has a GIF of each animation, the sounds and the lines. No sheet: online raids, parties, the Crowd's
boss final and the King's result-screen rise (its GIF is there).

**What a player sees change:** nothing. Only a tester can turn him on.
**For Eric to judge:** the sounds, which were measured but not listened to. Bosses still speak to the God King ("Frostbite, your
majesty!") whoever stands there.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard only → the Storm Wizard and the Ninja, each with
his name on the strike's banner. `champions.test.ts` is unchanged and covers the Ninja through the registry.

**Run locally:** typecheck; `champions.test.ts`; e2e `boss-dock`, `boss-speech`, `king-save-altered` on phone and desktop (28 passed, 3
skipped); two `@perf` specs with the Ninja on (at rest, p95 17 ms); all 165 lines measured whole in his bubble at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuE9mP6kTtv3L9kAX5

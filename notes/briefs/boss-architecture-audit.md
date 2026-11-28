# Independent audit and design: the bosses as a system. Fable, high. Read-only (no code changes). About 3 hours; stop at 4.

high (Eric's cap for Fable). Eric, Nov 28: "having a look at ... the code for all the bosses and the moves and the special cases ...
doing a code review of how all of that works. I don't know if that's all pieced together in the same kind of architecture ... see if
it notices anything that's a real big win that would be worth doing. The game runs smooth and the bosses are smooth for the most part,
but ... a different take on how everything was built for how the bosses work and the rules around the bosses ... and the animation."

Same spirit as your town audit (`DESIGN.md` on `origin/claude/town-architecture`: read it for the format, the plain-words section and
the phased plan): find what's structurally costly or fragile, why it keeps costing, and what one structure would remove it. Not a bug
hunt and not a style review: big wins only, ranked by payoff against risk. "No change needed here" is a fine answer for a part.

Read CLAUDE.md, `.claude/LESSONS.md`, `notes/RULES.md` (simple beats flashy; fix the cause, not add a checker), `docs/areas/bosses.md`,
`docs/areas/god-king.md` (and the other areas they point to), `docs/history/` for the bosses, and the code end to end:
- **Rules and powers:** `packages/chess` (each boss's rules, the boss template, powers, freeze/pie/blizzard/funhouse and the rest),
  `packages/core` (settings, timing: `boss-timing.ts`, KING_ATTACKERS), the server's side (online raids, the judge, sync, what's checked
  where), solo vs online.
- **Presentation:** `packages/app/src/characters/` (sprites, `boss-beats.ts`, kits, `king-strikes.ts`, sounds, lines), the components
  (`BossCharacter`, `BossPowers`, `PowerParts`, each boss's component, `KingAttack`, `LastStand`, `ResultDuo`, the boss dock, banners).
- **Tests:** `packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`, the per-boss specs; what adding a boss costs today.
Questions to answer: Is there one shape every boss follows, or many? What does adding the 21st boss touch (files, lines, places that
must agree)? Where do the rules, the server and the presentation each hold their own copy of the same fact (timings, which boss has
what)? What breaks most often (`docs/history/lessons.md`, git log of fix commits on boss files) and why? What would make a boss a
small declarative thing (data plus a few hooks) with the engine, sync, timing and animation shared, if that's worth it?
Measure what you can (files and lines a boss touches; places that list every boss; fix commits per boss area in the last month).
Write `DESIGN.md` on a new branch `claude/boss-architecture` (from origin/main): "In plain words (for Eric)" first, then findings with
file:line, the structure you'd build, a phased plan (each phase shipping alone, hours, risk, how it's measured), what to keep as is,
and how you measured. Commit AND push it with `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Never write the
Hidden Boss's name (internal id `recluse`). Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).

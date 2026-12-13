# Brief: Birdie's Train comes less often, sometimes rides an empty line, and never traps a piece (Eric, Dec 13)

Model Opus, effort `xhigh` (a boss's rules and the judge). Lane: boss (targeted + the boss kit + a quick fresh review). Branch
`claude/birdie-train-softer` from main.

## Eric's words (Dec 13)
"I think Birdie does his normal move too much, and it's like actually it's like a bit too strong. I think what it should do is also
target rows where you don't even have any pieces sometimes. Yeah, I think it's a bit too strong. Like one time it targeted my queen, and
if I moved my queen, it put me in check. So I literally had to sacrifice my queen, and it was bad. Like that's like too strong of a normal
move for a boss to have."

## Now (verify)
- `BOSS_POWERS.birdie` in settings.ts: `trainFrom` 2, `trainEvery` 5 (Nov 25: was 3), `armoredTrainEvery` 3. Rules
  `packages/chess/src/bosses/birdie.ts`: `trainLines` picks a rank or file with exactly one of your pieces that "can move" and whose smash
  is legal (`smashLegalNow`); the seed's pick. Area page `docs/areas/bosses.md` (Birdie's row), decisions 2026-11-23-birdie-rules.md,
  2026-11-24-birdie-train-miss.md.
- Eric's queen: almost certainly pinned (to his king) along the train's own line, or its only legal moves stayed on the line, so "can
  move" was true but it could never get off the line. Reproduce it in a unit test first.

## The changes (calls are the director's; adjust with a reason in the decision note)
1. **A real escape only:** a piece is a target only if it has at least one legal move that takes it off the line (and, if a check can
   be tested cheaply, whose escape doesn't simply hang it is NOT required: keep it to "can get off the line legally"). A pinned piece
   whose legal moves all stay on the line is never a target.
2. **Less often:** `trainEvery` 5 → 7 (Eric: "does his normal move too much"; Nov 25 he asked "about once every 4 to 5 turns", today
   "too much"). Armored stays 3 unless the sim says it's now out of line; say so either way.
3. **Sometimes an empty line:** about 1 ride in 3 (`emptyLineChance` in settings, the seed's roll) targets a rank or file with none of
   your pieces (his own step aside, as now). It's warned and rides the same way, and the dock says something fitting (e.g. "Clear
   track!" or a Birdie line: at least 3, his voice, 48 characters, per the new lines rule in docs/rules/eric.md). If no empty line exists,
   a normal target. The judges and the Last Stand: an empty-line turn isn't a power turn (nothing of yours can be hit).
4. Online and solo the same (the server's rules are the same module; check `packages/server/src/bosses/` for Birdie).

## Checks
- `node scripts/impact.mjs` first and before pushing. Unit tests: the pinned-queen case never targeted; an empty-line ride; the new
  cadence. The boss kit (`packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`) and `e2e/birdie.spec.ts` (update its turn
  numbers if the cadence moves them; list every changed check old → new). Guard tests in docs/rules/eric.md: don't edit any without the
  director.
- One sim run at one setting for Birdie (packages/sim, the boss's own report if there is one) to show the crowd's score moved the right
  way; estimate if no Birdie sim exists.
- Internal handbook (`npm run handbook:internal`) and the players' Handbook text if it states his cadence or target rule.
- Push work in progress; write `notes/pr-body-birdie-train-softer.md` on claude/director-notes; report with send_message. Don't open a PR.
Standing rules: American English; commits end only with the Claude-Session line; never force-push; no secrets.

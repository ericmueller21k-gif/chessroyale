# Checks that fail only under load (Dec 15). Opus, high. Targeted lane. Branch: claude/load-flakes from main.

The Dec 14 starved-runner study found that our e2e failures on slow CI runners follow tight wall-clock checks, not 3D rendering. #1431, #1432
and #1433 fixed most of them. These four are left. Each fails sometimes on CI, or locally when the machine is loaded, and passes on a quiet
machine. Fix each at its CAUSE (CLAUDE.md: "Fix the cause, not add a checker"; docs/decisions/2026-11-13-fix-the-cause.md):
- If the GAME is late under load (a phone would see it too), fix the game.
- If only the TEST is wrong (it reads a wall clock or samples too rarely), make it read frames or the page's own clock. #1432 added helpers
  for this in e2e/helpers.ts: `watchFrames().within` and `stepsDrawn`. Use them.
Never loosen a check just to pass, and never raise a timeout to hide a real delay. Order by how much a player would notice:

1. **recluse.spec.ts:592: the Hidden Boss's phase-3 theme decodes late** (`music:start:recluse-phase3:late`: the theme loaded after its
   intro started). On Dec 11 it measured as reaching only 172-196 ms before its intro on both branch and main, and
   notes/briefs/recluse-music-margin.md handled part of it. Find what still makes it late under load. Most likely game-side: the theme
   should be fetched and decoded well before phase 3 (e.g. when phase 2 starts). If so, a phone hears the music start late too.
2. **zebra-home.spec.ts: the front room's pop-in check fails under load on desktop** (also on main). Possibly the same at zebra-home:258.
   Read what it asserts, reproduce under load, and decide test or game.
3. **town-street-render.spec.ts :604 (tap walk) and :597 (colors after a lost WebGL context)**: these failed 2 of 10 at nice-0 load in the
   tsr-walk helper's runs (#1431's report), before any key was pressed.
4. If time allows: dash.spec.ts:346 (named as a possible one; check it first).

**How to load the machine:** run e.g. `for i in $(seq $(nproc)); do nice -n 0 sh -c 'while :; do :; done' & done` next to the spec, and kill
exactly those PIDs afterward. Or use CDP CPU throttling at 4x. Reproduce each failure before fixing it, and prove the fix with about 10 runs
under the same load. Report the before and after counts.

## Rules
- Read CLAUDE.md, docs/rules/eric.md and .claude/LESSONS.md first. `node scripts/impact.mjs <files>` before each fix and `--diff` before
  pushing; run its starred tests.
- Don't edit a guard test named in docs/rules/eric.md. If one is involved, report it and leave it.
- Local Playwright: a scratch config with `launchOptions: { executablePath: "/opt/pw-browsers/chromium" }`; `E2E_PREBUILT=1` after a build.
- Docs: one short `docs/decisions/2026-12-15-load-flakes.md` (each cause, each fix). Area pages get a line if game behavior changed.
- Commit messages end with only the `Claude-Session:` line. American English. Push to claude/load-flakes at each real step. Never force-push.
  Never list processes beyond the PIDs you started; never read /proc, env vars or auth files.
- Report by send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): head sha, per item the cause, the fix (game or test) and the
  before/after counts under load, the tests run, and a PR body (what changed, what players see, checks changed old -> new).

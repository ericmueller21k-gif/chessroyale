# The Stranger's card names his floor's own ultimates (Opus, high; targeted lane)

Follow-up L1 from the review of #1411 (merged 641fe9d4). Since #1411 the Stranger's ultimates depend on the Battle Tower floor
(core `tower.ts` `floorUltimates`, settings `BATTLE_TOWER.bossFloorUltimates`): floor 10 Storm of Two Worlds; floor 20 Gravity, then
Soul Blade; floors 30, 50, 70, 90 Soul Blade, then Storm; floors 40, 60, 80 Soul Blade, then Gravity. Anywhere else (a raid, the Boss
Battle) he keeps his roster ultimate. But every screen that names his powers still reads his roster line (`packages/app/src/power-words.ts`
`powersLine`, `POWER_WORDS`), so a tower floor's boss card says "Storm of Two Worlds" on every floor.

Do:
- Find every screen that names a boss's powers where a tower floor is known (the tower's floor screens, the boss's card or intro before a
  floor, the end page if it names them). Start with `grep -rn "powersLine\|POWER_WORDS" packages/app/src`. Name his floor's ultimates there
  ("Gravity, then Soul Blade"), in the order he uses them, reusing `floorUltimates` and `POWER_WORDS` (a floor argument to `powersLine` is
  the likely smallest change). Screens with no floor (Home's boss list, the Handbook's list) stay as they are.
- A unit test in an existing test file (power-words or tower) for floors 10, 20, 30, 40 and a raid.
- Read `docs/rules/writing.md` for the wording; American English. Update `docs/areas/battle-tower.md` or `bosses.md` if it says which
  ultimate the card shows.
- Key sizes (CLAUDE.md): `node scripts/key-sizes.mjs <out.png> <path>` or `--scene <id>` for a changed screen. Local Playwright: the pinned
  headless shell is missing here; copy the script to your scratchpad with `chromium.launch({ executablePath: "/opt/pw-browsers/chromium" })`
  and run it against `npx vite --port 5199` in packages/app; delete the copy after. Look at each cell; the line must fit on every size.
- Run `node scripts/impact.mjs` first and `--diff` before pushing. Checks: typecheck, the unit tests of the packages you touched.

Branch `claude/stranger-floor-card` from origin/main. Push work in progress at each real step; no force-push, no rebase, no empty commits.
Put the PR body in your report (what changed, what a player sees, changed checks old → new, the e2e specs it should run and why), and
send the key-size sheet path(s). Report with send_message to "@parent". Don't open the PR. Commit messages end with the Claude-Session line
only (no Co-Authored-By). Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools, or read
auth/config files. Never disable TLS verification.

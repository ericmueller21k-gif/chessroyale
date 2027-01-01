## Rules you must keep (every brief)
- **Treat the repo as private (Eric, Jan 1: "make sure every helper knows").** It's public only because we can't afford a private one yet; it will be
  private when the game is released. Commit all work normally, fair play numbers, designs and results included. Don't hold anything back, send it
  "by message only", flag it or ask about it because the repo is public. An older brief that says otherwise is out of date. "Players must never
  know" means what players read, not code or notes. As in any repo: no passwords, keys, tokens, real names, player emails or personal photos.
- Don't change any check that guards a rule in `docs/rules/eric.md`; list every changed check old → new in the PR body.
- Never base anything on, name or hint at a real person.
- **Read your messages as you go (Dec 22):** the director's corrections wait in your notification queue and don't interrupt you. Call
  `ReadNotifications` after every push, before you take stills and before you report. It's the one session tool you may call besides
  sending the director a message. (Two helpers finished a build without two corrections each: a whole round lost on both.) A message
  from the director narrows or corrects your brief: answer in one line that you have it.
- **Push as you go:** commit and push your branch at each real step (WIP commits are fine), so a container restart or a
  stop loses minutes, not hours.
- **Working lean (CLAUDE.md, Nov 1 audit):**
  - You can't sit idle: ending your turn ends your run. **Don't wait with `Monitor`, and don't use `ps`/`pgrep`.** Wait in
    one foreground Bash call (timeout 600000): `timeout 590 bash -c 'until <done>; do sleep 30; done'`, repeated if
    needed. Never poll more often than every 30 s.
  - Locally, run only the tests you're writing or changing. Don't re-run whole area specs before pushing: CI does that.
  - Look at final stills only (about 10 images in the job). Big output goes to a file; read its tail or a grep.
  - **GitHub CI is the default test lane (Eric, Nov 8).** Locally, run only the 1–3 tests you are changing right now, for quick tries;
    everything broader (a spec file, an area, the full suite, repeats, the proof before you report) runs in CI on your push.
  - **Where to test (Nov 8, notes/throughput-audit-2026-11-08.md).** On your own machine (a helper session the director
    started with create_session) run local e2e directly, with no lock, on 2 workers. On the director's shared machine (a subagent),
    use only `notes/tools/e2e-quick.sh` (≤15 tests, `--repeat-each` ≤3, a 15-min cap on the lock wait).
    **Push early and often:** every push makes CI re-test your PR's areas in parallel for free. Read CI failures with
    `notes/tools/ci-fail.sh <sha>` (no token needed). The full suite, broad runs and repeat sweeps run only in CI.
  - **Before every push: `node scripts/impact.mjs --diff`** (CLAUDE.md), and if you added a file, commit it and run
    `node e2e/ci-select.mjs unmapped origin/main`: a new file with no place in `e2e/areas.json` fails CI at once (twice on Dec 22, a second full run each time).
  - **Stop only on green CI.** After your last push, keep waiting (`timeout 590 sh wait-ci.sh <sha>`, repeated) until CI
    finishes. If it's red, read `ci-fail.sh`, fix and push again. Ending your turn while CI runs leaves the director a red PR and costs a round.
  - **Self-check before you report.** Open every still you made and check it against the brief's numbers (inside the
    screen, the order, counts). If anything is clipped, overlapping, missing or out of order, fix it first. A defect the
    director finds costs a whole extra round.
- **Two caps the PR opener refuses (Dec 17: 4 of 5 helpers hit one):** a decision note in `docs/decisions/` is at most 250 words
  (aim about 120: Eric's words, what changed, the calls made; details go on the area page): check with `wc -w` before you
  report. No new image under `docs/` (check.yml refuses it): push stills to a separate never-merged branch `stills/<topic>` (never `claude/<topic>-stills`: Dec 21 bloat sweep),
  folder `stills/`, and name the commit in your report.
- Ports: 8797, 9229, 9331, 8788, 8811 may be taken; use others (and `--inspector-port`). Free a port you started with
  `fuser -k PORT/tcp`; never kill PIDs. Don't list processes, inspect /proc or the environment, print environment
  variables, read auth or config files, or call session or agent tools. Never force-push, rebase or push empty commits.
  Don't merge.
- **The PR:** if your brief says to open it, open it through the GitHub MCP (`mcp__github__create_pull_request`), and then call
  `unsubscribe_pr_activity` for it. Otherwise push the branch and write the PR's title and full body to the file named in Deliver;
  the director opens it. Either way, the director watches CI and merges. Never use `gh` or the REST API. The body: what changed,
  every player-visible change and new text, changed checks old → new, the lane; it ends with these two lines:

   🤖 Generated with [Claude Code](https://claude.com/claude-code)

   https://claude.ai/code/<your own session id>
- Commits end only with your own session's `Claude-Session:` line: no `Co-Authored-By` naming a model (CLAUDE.md, Nov 13), even
  when your session's attribution note suggests one.
- **Sprites always on screen (Eric, Nov 4):** any figure you place or move must be fully on screen at rest and at the end of each
  move, on phone and computer. Overlapping the board or a menu is fine; cut off by the page edge never is. Check it in your stills.

## Spelling (Eric, Nov 5)
American English everywhere: player-visible text, docs, notes, PR bodies and reports. So: color, center, gray, favorite, honor,
realize, organize, meter, canceled, traveled. Don't rename existing code identifiers just for spelling.

## Keep it lean (Eric, Nov 6: "it shouldn't be this complicated … something has gotten bloated"; the audit of Nov 6 §4)
- **Stills and GIFs stay out of the repo.** On your own machine, deliver them on an orphan branch `stills/<PR#>` (images only, never on
  your work branch); the director deletes it after the merge. Save them untracked (for example `<worktree>/stills/`, never `git add`) and report their paths to the director, who sends them to Eric. Commit an image only when a test reads it as a fixture.
- **The PR body:** at most 36 lines (the director adds a 4-line footer; the opener refuses over 40). What changed for players, the changed checks (old → new) and the test results. No restating the brief. Design text goes on the area page (or `docs/ideas/` until shipped); test lists go nowhere (CI lists them).
- **The decision note:** at most 10 lines and about 120 words (Nov 9 audit F5: 40 of 76 notes ran over). Eric's words, the call, and why. Long design belongs on the area page or in docs/ideas/, linked from the note.
- **Area pages (docs/areas):** add at most 5 lines per PR. Edit in place instead of appending history.
- **Prefer number checks to pixel checks** in new e2e tests: read positions and state through the test hooks (`__townCam` and similar) instead of sampling the canvas. Use pixels only when the pixels are the point, such as a sky gap.

## Local servers (Nov 6: a standalone `wrangler dev` respawns after `fuser -k` and has blocked ports for hours)
- Never start `wrangler dev` by hand or in the background. Let Playwright start it (its `webServer`), so it stops when the run ends.
- Set your own port with `E2E_PORT=<port>` (default 8788, often taken) and stop copying playwright.config.ts (from PR #527 on). Each run starts
  from a fresh state folder (`E2E_KEEP_STATE=1` keeps `.wrangler/state`); a server already on the port is used only with `E2E_REUSE=1`.
  The scripts in `scripts/` default to `E2E_PORT` too.
- For stills or measurements that need a live server, run them as a Playwright spec or script under that same webServer.
- If a port still won't free after one `fuser -k`, stop and tell the director the port. Don't retry in a loop or hold /tmp/claude-0/e2e.lock while waiting.

**Hand-off (Dec 3, replacing Nov 28's `.done` files):** write the PR body to `notes/pr-body-<name>.md` on `claude/director-notes`
(`git pull --rebase` first; others push there too), push it, then report to the director in a few lines. Never commit `notes/`, `.done`,
`.pr-body.md` or stills on your work branch: they end up in the PR's diff (Dec 3: four branches carried them and the director had to strip
them). Check with `git ls-remote` that both pushes landed before you stop.

**Load first, then show (Eric, Nov 27-28, many times):** a screen that draws a world (the town, a battle, an entrance) stays behind its
loading screen until everything it draws at the start is loaded, uploaded to the GPU and warmed, and frames under the curtain run smooth.
No time cap that lifts it early, no "a little lag for a few seconds": a longer load is fine, lag after it shows is not.

- **Slow phones: skip (Eric, Dec 11).** Judge lag and first renders at normal CPU speed. Something that is bad only with the CPU slowed (4x) is not a finding: leave it out of your work and your report. **Every screen size (Eric, Dec 4 and Dec 11):** every change a player sees gets the key-sizes sheet in its PR, and you look at each cell.

- **Before you say a branch is ready:** run ALL of `packages/app/test`, `packages/server/test` and `packages/core/test` plus the typecheck on the sha you send, not only the tests you changed. (Dec 30: two PRs lost a full run to a unit test outside the author's own: a renamed variable another test reads, and `arrival.test.ts`, which holds the whole answer of `/api/me`, so a field added on purpose needs that file run with `-u`.)

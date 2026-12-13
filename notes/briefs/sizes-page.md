# The sizes page: every screen at every key size, on demand (Eric, Dec 13)

Opus, effort high (a new admin screen with logic, plus test switches many screens share). Branch `claude/sizes-page` from main. Read
CLAUDE.md, .claude/LESSONS.md, docs/rules/eric.md ("Every screen"), docs/rules/writing.md and scripts/key-sizes.mjs.

Eric's ask: "an intermediary step that allows us to see every different screen size that we're offering for each different possible thing
on a moment's notice… with less tokens and usage… it could be thrown on the website on an admin URL."

Why it costs today: `scripts/key-sizes.mjs <out.png> <path>` already makes the sheet, but only for a screen a URL reaches. Every screen behind
a game (each end page, the 1 v 1 vote and countdown, a boss result) needs a helper to write steps that play a game first, then read images.

Build two things that share one list:
1. **Scenes.** A test switch `?scene=<id>` (admin-only, like the other debug switches; works with `?debug`) that opens one screen directly
   with sample data: no game played, no server writes, no real wallet, account or rank touched. One list of scenes in one file
   (e.g. `packages/app/src/scenes.ts`: id, a plain name, and how to show it). Reuse the screens' own components with made-up props.
   Start with: home, shop, locker, Boss Battle pick, the 1 v 1 vote result and its countdown, and every end page (1 v 1 win and loss, boss win
   and loss, raid, Battle Tower floor, 50 v 50 ranked and unranked, Squads), plus profile and the Handbook. Light and dark: `&theme=`.
2. **The sizes page** for admins: `/sizes` in the app (refused to anyone not an admin), linked from where admins find their other tools. A
   scene picker (and a box for any path), a light/dark switch, and all eight KEY_SIZES side by side in iframes of the true size scaled to
   fit, each labeled "phone · 390 × 844". It stays live: Eric can tap inside a frame. One import of KEY_SIZES, never a second copy of the list
   (move it to a small shared module if the app can't import scripts/).
   Iframes on a computer can't fake touch, so add a switch the frames pass (e.g. `&device=touch`) that makes the app treat the screen as
   touch: the phone layout and the sideways-tablet frame (`tablet-across.ts`) must show in their cells exactly as on a real device.
3. `scripts/key-sizes.mjs` takes `--scene <id>` (and `--theme`), so a helper's sheet is one command with no steps. Add a line to the
   helpers' docs (docs/areas/ops.md or wherever key-sizes is described, and CLAUDE.md's "Every key size" line) pointing at scenes.

Tests: one e2e check that a non-admin is refused `/sizes`, and that two or three scenes render (end page, countdown, home) with no page errors;
a unit check that every scene id is unique and each opens. Add the new files to e2e/areas.json. Targeted lane.

Stills: the sizes page itself on a laptop (one still, light) and `node scripts/key-sizes.mjs` sheets of two scenes (a boss win end page, the
1 v 1 countdown) to a `stills/sizes-page` branch. A short decision note in docs/decisions/, PR body in notes/pr-body-sizes-page.md on
claude/director-notes. Push at each real step; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or
wait on CI.
Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Run with `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=8798 npx playwright test <spec> --trace off --retries 0`.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.

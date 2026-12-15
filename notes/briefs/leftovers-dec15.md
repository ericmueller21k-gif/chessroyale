# Leftover asks, Dec 15: check each, fix what's still wrong. Opus, high. Targeted lane. Branch: claude/leftovers-dec15 from main.

These are Eric's older asks that were queued but never confirmed built. For EACH: first check today's code and the game (a still or a
frame run) to see whether it's still a problem. If it's already fixed, say how you know and move on. If not, fix it at its cause.
One branch, one PR. Report per item: fixed / already fine (how you know) / left (why).

1. **Keep the screen awake in queues and matches (Eric, Dec 4: "Phone dims while waiting for bots").** Use the Screen Wake Lock API
   (`navigator.wakeLock.request("screen")`) while a player is in a queue, a lobby or a match; release it when they leave. Re-request
   on `visibilitychange` back to visible (the browser drops it when the tab hides). Do nothing where the API is missing. One small
   module (e.g. `packages/app/src/wake-lock.ts`) used from where the queue/lobby/match screens mount, with a unit test using a fake
   `navigator.wakeLock`.
2. **Tower result: "Victory" and "Floor cleared" look off-center (Eric, Dec 10).** On a tower floor's end screen, check these words are
   centered (measure the ink, not the text box: the pixel font's line box isn't its ink; see #1349's `pixelCentered`). Every key size.
3. **Big Boy says his line only after the block toss (Eric, Nov 27: "wait to have him say something until after he throws it").** On his
   tower entrance/floor, his opening line must come after the toss animation ends. Check with `npm run frames:boss` or the tower frames.
4. **Tower shop "clearly not random" (Eric, Dec 10: the same 3 items after selling and buying back 8 times).** Read how the tower shop
   picks its offer (`packages/app/src/town/TowerShop.tsx` and what it calls). If the pick is seeded so it repeats, find out whether that
   is intended (read docs/areas and docs/decisions on the tower shop). If it's a bug, fix it; if it's by design, write the reason in
   your report in one plain line for Eric.
5. **Stock emoji in the game (Eric, Dec 4: "We don't use any default emojis in our actual game").** Known: 🏆 in `packages/app/src/solo.ts`,
   🤖 in `SquadsParts.tsx`, 🐞💡💬 in `Problems.tsx`. Search for any others a player sees (not in comments, tests or admin-only pages).
   Replace each with what the game already uses elsewhere for the same idea (our pixel icons, see how #1228 and #1349 did chat and the
   tower menu), or plain words if no icon fits. Don't draw new art: if one needs new art, list it in the report.

## Rules
- Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md and .claude/LESSONS.md first. `node scripts/impact.mjs <files>` before each
  item and `node scripts/impact.mjs --diff` before pushing; run its starred tests.
- Every screen change: key-size sheets (`node scripts/key-sizes.mjs`), each cell checked by eye; light and dark where colors change.
- Don't edit a guard test named in docs/rules/eric.md: if an item needs that, build the rest and report it.
- Tests: typecheck, unit tests of touched packages, the touched areas' e2e specs locally (scratch Playwright config with
  `launchOptions: { executablePath: "/opt/pw-browsers/chromium" }`). One check added to an existing spec per item where a check makes sense.
- Docs: each area page you change gets its line; one short `docs/decisions/2026-12-15-<item>.md` per call you make.
- Commit messages end with only the `Claude-Session:` line. American English. Push at each real step. Never force-push. Never list
  processes, read /proc, env vars or auth files.
- Stills: about one per changed screen, on a branch `stills/leftovers-dec15` (not the work branch).
- Report by send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): head sha, the per-item result, tests run, stills, a PR body
  (what changed, what players see, checks changed old -> new).

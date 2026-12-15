# Guest pop-up: "Play as a guest" asks first. Haiku, xhigh. Light lane (markup, CSS and copy, one small state). Branch: claude/guest-popup from main.

## Eric's words (Dec 15)
"when somebody clicks guest, just like a pop-up should be like ... guests can play limited modes for 15 minutes and cannot play versus
other players. This is just like, this is to protect, like the integrity of the game and like cheaters ... making an account simply makes it
more difficult for cheating ... and then there's just like an okay or I understand or something ... guest mode is very limited to prevent
or to discourage like people from cheating, and just like to help the integrity of the game."

## What to build
1. `packages/app/src/screens/Landing.tsx`: today the "Play as a guest" button's `guest()` posts `/api/auth/guest-start` and calls `onGuest()`.
   Change it so the button opens a small pop-up first. Only the pop-up's "I understand" button does what `guest()` does now (the same POST,
   then `onGuest()`). Tapping outside the box, or pressing Escape, closes it and leaves the player on the landing page. Nothing else changes.
2. The pop-up's words go in `packages/core/src/guest.ts` inside `GUEST_LINES` (add a `popup` entry with `title`, `body`, `ok`) so they're
   easy to edit. Use these words exactly (the director wrote them to `docs/rules/writing.md`):
   - title: `Guest play is limited`
   - body: build it from the settings, never type the numbers: `` `Guests can play the first ${GUEST.bosses} solo boss battles for ${GUEST.trialMinutes} minutes. They can't play against other people. An account makes cheating much harder, which keeps every match fair.` ``
     If `GUEST_LINES` can't import `GUEST` from settings without a cycle, make `popup` a function or build the body in Landing.tsx from the parts.
   - ok: `I understand`
3. Reuse an existing pop-up's look; don't invent a new one. Look at how other small confirm boxes in `packages/app/src/components/`
   are built (search for `role="dialog"` or `role="alertdialog"`, e.g. `BotLevelBox.tsx`, `PageLayer.tsx`) and use the same classes or
   component. It needs `role="dialog"`, `aria-modal="true"`, an `aria-labelledby` pointing at the title, and focus on "I understand" when it opens.
   Light and dark mode both. Phone first: a big tap target on the button.
4. Tests:
   - Find the e2e specs that tap "Play as a guest" (`grep -rn "Play as a guest" e2e/`). Each must now tap "I understand" after it.
     If many specs do it, put one helper in `e2e/helpers.ts` (e.g. `playAsGuest(page)`) and use it everywhere.
   - Add ONE check to an existing guest spec (find it via `e2e/areas.json`, the "guests' limits" area): the pop-up shows the title and the
     trial minutes; Escape closes it and you stay on the landing page; "I understand" takes you in.
   - If a unit test pins `GUEST_LINES`' keys, update it.
5. Key sizes: `node scripts/key-sizes.mjs <out.png> /` with the pop-up open. If the script can't open it, add a scene to
   `packages/app/src/scenes.ts` (see how other scenes open a state) and use `--scene <id>`. Check every cell by eye: the box is centered,
   nothing cut off, the text wraps cleanly. Light and dark.
6. Docs: one line in `docs/areas/front-door.md` (or whichever `docs/areas/` page covers the landing page) and a 5-line
   `docs/decisions/2026-12-15-guest-popup.md` (Eric's words, what changed, the calls: Escape/outside closes; the words).

## Rules
- Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md and .claude/LESSONS.md first. Run `node scripts/impact.mjs packages/app/src/screens/Landing.tsx packages/core/src/guest.ts` before you start and `node scripts/impact.mjs --diff` before you push; run its starred tests.
- Don't edit any guard test named in docs/rules/eric.md. If one breaks, stop and report.
- Tests: `npm run typecheck`, the unit tests of packages you touched, and the specs you changed (local Playwright: copy playwright.config.ts to
  a scratch config with `launchOptions: { executablePath: "/opt/pw-browsers/chromium" }`).
- Commit messages end with only the `Claude-Session:` line. American English. Push to `claude/guest-popup` at each real step.
- Never list processes, read /proc, env vars or auth files; never force-push.
- Write a short PR body to `notes/pr-body-guest-popup.md` on branch `claude/director-notes` is NOT needed: put the PR body in your report.
- Report by send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): head sha, what changed, the key-size sheet's path on the branch
  (commit the sheet PNG under `stills/guest-popup/` on a branch named `stills/guest-popup`, not on your work branch), the tests you ran,
  and a PR body (what changed, what players see, checks changed old -> new).

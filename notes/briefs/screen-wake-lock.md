# Keep the screen awake while queued or in a match (Eric, Dec 4)

Effort high (a small new feature with state across screens). Opus. Push WIP at each real step.

## Eric's words (Dec 4)
"somehow my iPhone lowered its screen brightness, because I literally thought, like, I thought it was a bug ... I noticed it had turned
my brightness all the way down. It was almost like it thought when we dimmed the background that it, like, then it auto-dimmed the
phone. So I don't know if we can even do anything about that, because this is on Safari on an iPhone, but just something to take a
look at if there is something we can do". He had waited about 60 s for bots in a Squads queue. The director told him: "I've queued a
small job to keep your screen awake while you're waiting in a queue or playing a match, and let it sleep normally everywhere else."
It was never built (no `wakeLock` in packages/app/src as of Dec 11).

## Job
1. Hold a screen wake lock (`navigator.wakeLock.request("screen")`) while the player is in a queue or its waiting screen, a lobby
   waiting to start, or any match (solo, online, boss raid, tower floor, Squads, 50 v 50, Duel, watching one), and release it everywhere
   else (home, the town, the shop, menus, a finished match's result once the player leaves it). Your call where the line falls for a
   result screen; say why in the decision note.
2. The browser drops the lock when the page is hidden: take it again on `visibilitychange` when the page shows and the player is still
   where it applies. Feature-detect: no Wake Lock API (older iOS, some browsers) means do nothing, with no error and no message.
   A refused request (low battery, a policy) is ignored quietly.
3. Simple beats flashy (Eric, Oct 14): one small module (for example `packages/app/src/wake-lock.ts` with one function or hook) and
   one place that decides "a match or queue is on screen", reusing what App.tsx already knows about the current screen. No setting,
   no toggle, nothing on screen.
4. Tests: a unit test of the decide/acquire/release logic with a fake `navigator.wakeLock`; one focused check in an existing e2e spec
   (a stub `navigator.wakeLock` via `addInitScript` that records requests and releases: held in a queue and a match, released on home).
   No new spec file.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages, the lessons). Before
pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about how long it
saved or cost you.

Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/screen-wake-lock origin/main`. PR body at most 40 lines in
`notes/pr-body-screen-wake-lock.md` on branch claude/director-notes (rules-common's hand-off), plus `.pr-body.md` and `.done` on your
branch: commit and push both when finished; don't open the PR. A decision note of about five lines; the area page that describes the
match shell (docs/areas/) updated in place. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run only the
tests you write; CI runs the rest. Commit messages end only with your Claude-Session line. American English. Report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message.

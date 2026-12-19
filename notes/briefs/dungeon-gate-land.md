# Brief: land the Holiday Dungeon's gate in Chess Town, open for admins (Dec 19)

Eric, Dec 19, after the whole dungeon went live at /dungeon-tokens: "I don't see like the glowing square for like how do I get to the
dungeon from the actual website, or is it on only the test website right now, or what?" The way in was built by an earlier helper and
never merged: PR #1518 (claude/dungeon-gate: the west gate dressed, its card, the map's wreath) and PR #1534 (claude/dungeon-gate-enter,
stacked on it: Enter opens the maze, Back returns to the gate). Earlier Eric said to open the gate "when the thing is ready". It is ready.

## The job (Opus, effort high: a town screen with logic; may run beside one other helper)
Read: CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/dungeon-gate.md (on the branch),
docs/areas/dungeon-tokens.md, docs/areas/town*.md. Run `node scripts/impact.mjs` on the files you change.
1. Work on `claude/dungeon-gate-enter` (it holds #1518's commits too). Merge `origin/main` into it; resolve conflicts (App.tsx, TownPage.tsx,
   the maze's page are the likely ones; main has the full Santa stack since today).
2. **Open for admins without any address trick.** Today the gate shows only with dates (both empty) or `?dungeon=1`. Change it so that
   wherever the dungeon's page is allowed (`dungeonAllowed`: admins and the test switches), the gate is dressed, its card shows, and Enter
   opens the maze, with no `?dungeon=1`. Players still see the plain wall until `HOLIDAY_DUNGEON`'s dates are set (keep them empty: launch
   is Eric's call). `?dungeon=0` still shuts it for an admin's checks. One small rule in `dungeon-gate.ts`/`Town.tsx`; record the call in a
   short decision note (about five lines).
3. Make sure the whole path works on main's code: town → walk to the west gate (or tap the map's wreath) → card → Enter → maze → a minion
   fight → back to the maze → Back → the town at the gate's square. Fix what breaks.
4. Every key size: the gate and its card, phone and computer (`node scripts/key-sizes.mjs`), stills of real game screens. #1518 never got
   its key-size sheet; this is it. Stills on `claude/dungeon-gate-stills`.

## Rules
- Targeted lane: `check` plus the PR's e2e (dungeon-gate, dungeon-tokens, town). Locally only the specs you change, under the shared e2e lock.
- Push at each real step. Don't open a PR (the director will retarget #1534 or close #1518 into it). Report to the director
  (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what changed, the stills and sheet, checks changed (old → new), and a PR body
  file outside `docs/` (never committed).
- Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars, list processes or read auth files.
- Wait with one foreground `timeout 590 bash -c 'until ...; do sleep 30; done'`. American English. Aim for about an hour.

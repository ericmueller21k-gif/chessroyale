# Brief: a tower floor's battle plays all its bosses' themes in turn, crossfading, on repeat

**Eric, Dec 20 (verbatim):** "right now it just plays one song on repeat. I think it should be take whatever bosses, 2 bosses, 3 bosses,
and it should create a loop of those 3 songs, and they kind of just fade in and out of each other. So it shouldn't really require some like
really complex thing. Just stack them next to each other with like a fade in and fade out to the next one on repeat for whatever the
bosses are."

**Read first:** `docs/areas/battle-tower.md` ("Its music", Nov 19: a floor plays one of its bosses' themes, picked at random and kept,
`tower.ts` `FloorPlay.music` -> `KeptFloor.music`, `pickFloorTheme`, `MUSIC.towerRecent`), the music code (App.tsx `musicBattle`, the
music player module it feeds, themes.json), `docs/decisions/2026-11-19-tower-music.md`, CLAUDE.md, `.claude/LESSONS.md`,
`docs/rules/eric.md`. Run `node scripts/impact.mjs <files>` before you start and `--diff` before you push.

**What to build**
- A tower floor's battle (solo and party) plays a playlist: each of the floor's bosses' themes once, in order, then again, for the whole
  match. Each theme plays through to its end, then fades out while the next fades in (crossfade length a setting in `MUSIC`, about 2-3 s).
  A floor with one boss (or bosses sharing a theme) keeps one theme on repeat. Start order: begin with the theme today's picker chooses
  (so the "not the last 5 floors" variety still applies to what you hear first), then the floor's others in board order.
- Keep it simple: reuse the player's existing fade and loop code; if the player has no "next track at the end" hook, add the smallest
  one. Themes that aren't loaded yet are fetched ahead (one theme ahead), never stalling the music; a missing one is skipped.
- A reload rejoins at the start of the playlist with the kept first theme (no need to keep the position). Bosses' special music rules
  (Birdie's ult, the Hidden Boss, any boss whose theme switches mid-fight) win over the playlist while they run: check each boss that can
  stand on a tower floor and say in the PR which keep their special handling.
- The lobby and the floor room keep the tower's own theme. Other modes are untouched.

**Lane:** targeted (audio timing). Checks: typecheck; unit tests for the playlist (order, the crossfade's schedule, one-boss floors,
skipping a missing theme) in the music code's test file; one focused e2e check if the existing tower music e2e reads which theme plays
(look for it; extend it so a 2-boss floor queues both themes). No frame-rate work unless you touch the frame loop. No stills needed.

**Rules:** American English. Decision note `docs/decisions/2026-12-20-tower-floor-playlist.md` under 250 words. Update the area page.
Commits end only with your `Claude-Session:` line, no Co-Authored-By. Branch `claude/tower-floor-playlist` from origin/main; push at each
real step. Never force-push, push empty commits or rebase a pushed branch. Never list processes, inspect /proc or the environment, print
env vars, read auth/config files, or call session/agent tools other than the final report. Don't open a PR. Effort: high (audio timing).
Budget about an hour.

**Report** with send_message to session_id "@parent": what you built, the checks run, anything unsure, and the PR body (what changed,
player-visible, checks changed old -> new, lane).

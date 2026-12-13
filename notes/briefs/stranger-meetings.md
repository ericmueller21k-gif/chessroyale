# The Stranger: new greeting and farewell each time you meet him; Gravity Well heard over the music (Eric, Dec 13)

Haiku-sized, plain steps. Branch `claude/stranger-meetings` from main. Read CLAUDE.md and docs/rules/writing.md first.

Eric: "every time you see him, he needs to have new lines for his greeting and his exit for the battle tower… different things for the first 5
times you see him." He meets you on every tenth floor (10, 20, … 90). His meeting number is floor / 10 (floor 10 is the 1st, floor 50 the 5th).
From the 6th on (floors 60 to 90) he uses the 5th set.

Step 1. In packages/app/src/characters/stranger-lines.ts, replace STRANGER_FLOOR_LINES and STRANGER_FAREWELL_LINES with arrays of five
pairs, one pair per meeting, and a small function `strangerMeeting(floor: number)` that returns 0 to 4 (Math.min(4, Math.floor(floor / 10) - 1),
never below 0). The lines (greeting pair, then farewell pair):
  1st (floor 10, unchanged): "You climbed this far. You must be strong." / "I crossed worlds for a real fight. Be one."
     farewell: "Don't think that was my real strength." / "I look forward to our next battle."
  2nd (floor 20): "You again? I was expecting someone else." / "No matter. I learned a new trick since our last fight."
     farewell: "So the first time wasn't luck." / "Next time I won't hold back."
  3rd (floor 30): "I was hoping I'd run into you again." / "Show me how much you've grown."
     farewell: "You keep getting stronger, and so do I." / "Keep climbing. I'll be waiting."
  4th (floor 40): "Back again? You don't give up." / "Good. Neither do I."
     farewell: "This is starting to feel personal." / "I'll see you on the next floor."
  5th (floor 50 and up): "You again. I knew you'd come." / "This time I'm ready for you."
     farewell: "You've earned my respect." / "But I'll be stronger the next time we meet."
Step 2. In packages/app/src/town/shops/tower-floor-scene.ts (lines ~238 and ~313 use the two arrays), pick the pair with
strangerMeeting(<the floor number this room is for>). Find where the floor room knows its floor (tower-floor.ts / the scene's input) and pass it.
Step 3. Gravity Well heard over the music. Eric: "fade the music to about 50% during it… we want it to be heard more." In
packages/app/src/music.ts add `dipMusic(level: number, ms = 300)` and `undipMusic(ms = 600)` that ramp the music's own gain (use the existing
`fadeTo`) to level × its normal level and back; a second dip while dipped just keeps it dipped. Add the level to packages/core/src/settings.ts
(next to the Stranger's Gravity Well settings): `wellMusicDip: 0.5`. In packages/app/src/components/Stranger.tsx, where the Gravity Well scene
(WELL_SCENE) starts, call dipMusic; where it ends (and on unmount, so the music never stays low), call undipMusic.
Step 4. Tests: a unit test for strangerMeeting (10 → 0, 20 → 1, 50 → 4, 90 → 4) and one for dipMusic/undipMusic on a fake gain; update any
test that reads the old arrays by name. Run `npm run typecheck` and the unit tests of packages/app and packages/core. Update
docs/areas/battle-tower.md (his floor lines) and docs/areas/bosses.md (Gravity Well's scene: the music dips).
Step 5. A five-line decision note docs/decisions/2026-12-13-stranger-meetings.md; a short PR body in notes/pr-body-stranger-meetings.md on
claude/director-notes. Push; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.

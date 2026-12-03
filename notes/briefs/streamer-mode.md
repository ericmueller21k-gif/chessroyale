# Streamer mode (Eric, Dec 3: yes to both)

Effort medium (UI and copy, one small piece of logic). Targeted lane. Branch `claude/streamer-mode` from main. Mockup first: one still
per platform (phone 390 x 844, computer 1366 x 768) of each change, pushed to `notes/mockups/streamer-mode/`, before the build.
1. **Do Not Disturb becomes "Do Not Disturb (Streamer mode)"** and moves to the top of its section in `FriendSettings`
   (packages/app/src/components/Friends.tsx). Its description says what it does in plain words (docs/rules/writing.md). The server side
   (`dnd` in packages/server/src/friends.ts) is unchanged.
2. **Join codes are hidden until tapped** while Do Not Disturb is on: every place the app shows a private lobby's or party's join code
   (find them all) shows it masked (e.g. "••••••", same width, nothing shifts) with a tap to reveal; copying still works. Off: as today.
Update the Handbook line, docs/areas/hub.md or chat.md where DND is described, a short decision note, and one focused check in an existing
spec. `notes/pr-body-streamer-mode.md` on claude/director-notes; report in 5 lines. Commits end only with a `Claude-Session:` line.

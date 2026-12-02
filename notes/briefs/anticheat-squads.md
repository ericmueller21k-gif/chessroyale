# HunChess AntiCheat: record Squads (Opus, xhigh; `fairplay` with `ranked`; FULL lane)

**Eric, Dec 2:** "Will this also be utilized in every mode? All of this anti cheat? Is there a smart way we can run it on all game modes
PvP" and "That's the goal we make a HunChess AntiCheat that's our own". Squads is ranked but isn't recorded for fair play at all
(`docs/areas/fairplay.md`: "Squads isn't recorded yet; its matches log which choices had a token's lines on screen (`assists`,
`isAssisted`), so when it is, they go in with `engineToken`").

Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`, `docs/areas/squads.md`, the Squads code (`packages/chess/src/squads/`,
`packages/server/src/squads-lobby.ts`, `squads-do.ts`, `squads-party.ts`) and how 50 v 50 records picks (`noteFair`, the `fair` record,
`skipReason`s: power turns, `powerUp`, `engineToken`, premoves). Branch `claude/anticheat-squads` from origin/main.

**The job:** record every human Squads pick for fair play exactly as 50 v 50 picks are recorded (same record shape, judged by the same
judges where Squads already judges picks; where it doesn't, the cheapest path by the computing priorities), with Squads' own skips:
Mercenary's Stockfish token on screen (`engineToken`), any mode rule that shows engine lines, premoves, power turns. Feed the existing
crowd-mode signals and suspicion score so a Squads cheater shows up on the review page like a 50 v 50 one. Don't merge into the 1 v 1
scorer yet: a later job unifies every mode into one HunChess AntiCheat package. Stored data stays within the existing fair-play tables if
it can; if a schema change is needed, say so plainly.

Prove it: unit tests (a Squads pick recorded; each skip; a token pick skipped), the Squads and fair-play e2e specs touched, typecheck. One
sim run only if signals change. Decision note (< 200 words), area pages. Push at each real step; PR body to `notes/pr-body.md` (< 30 lines).
Don't open PRs or wait on CI. Run `npm run typecheck` before every push. Commits end with only `Claude-Session: <your session URL>`.
American English. Report in 6 lines.

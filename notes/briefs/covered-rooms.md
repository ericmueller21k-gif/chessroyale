# A covered room and a covered maze stop drawing (Opus, high)

Read first: `notes/briefs/rules-common.md`, CLAUDE.md, `docs/areas/` pages for the town, the shop and the dungeon, `.claude/LESSONS.md`,
`docs/rules/eric.md`; then items 4 and 5 of `notes/hunt/RESULT.md` on branch claude/director-notes. Branch: `claude/covered-rooms`, from main.

**Why:** with a page open over a shop's room, the room behind it still draws (84 graphics calls a frame, the page on top at 37 frames a second
here against 60). The maze does the same under its big map (87 calls, 15 against 60). It costs heat and smooth scrolling for nothing seen.

**Build it, two small changes:**
1. `packages/app/src/town/TownPage.tsx`: hold the crate opening's cover (`holdOpening()`, `crate-open/cover.ts`) while a page is up. The room
   and the town already stop for it. Release it on every way out: close, back, another page, a page that throws, the room left.
2. `packages/app/src/dungeon-tokens/DungeonTokens.tsx:549`: skip the draw while `mapOpen`, once the first frame is drawn.

**Look hard at:** what else reads that cover (sounds, music, the resident's lines, other players walking, a crate opened from the page over the
room: two holds at once and the right one released); a page opened during the room's intro; the room and the maze coming back with no black
frame, no jump and no late step; a phone turned, and the app put away and brought back, while covered; an enemy or a timer in the maze while
the map is open (its rules must not change); a page that lets the room show through at any key size (then it must not stop).

**Prove it:** one check added to an existing spec for each (a covered room draws nothing and draws again after closing; the same for the maze),
`npm run frames` style stills of the moment of closing on a phone and a laptop, and calls and frames a second before and after in the PR body.
Players see no change. Targeted lane.
Send the director (session_01JuCWRvS8s1R844zXALBNfq): the sha and `notes/pr-body-covered-rooms.md` (at most 40 lines) on
claude/director-notes. No PR, no waiting on CI.

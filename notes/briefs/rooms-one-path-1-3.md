# One path for every room, steps 1 to 3 (Dec 9)

Model: Fable (Eric: "you just use Fable for this"). Effort high: it changes how every door and the tower's flows work.

## Eric's words (verbatim, Dec 9, about 1:30 a.m. Central)
"one set of code for every room, even the battle tower. The only difference is a switch in the battle tower that basically says, hey, if
you left the town, you spawn back here after you've left. Everything else you can always just spawn back in the center of town. But other
than that, I mean, all the idea behind a building should be coded the same ... say you just play one of the bosses in their building, and
then after the game's over, you hit back to the town, because, you know, in that case, you never stay in their building. It always spawns
you right outside their door. So, like, for those cases, you know, like, you're gonna have to load the town itself, not the building. ...
I'm gonna notice lag in the room, and then it's gonna be like, oh, we're accidentally loaded the whole town, like, instantly. And I just
don't want that to happen again. I mean, again, loading screens, if we can't load in the background, or if we can't load during, like, a
clever spot, like on an endgame screen, loading screens are preferred over any time a frame is dropped. ... more important than that even
is making sure, like, all those audit problems we ran into, that there was just so much slop. ... once this new engine is done well, a new
room should be easy to build ... I cannot keep fucking wasting time on this small part of the game."
And: "You walk into the room, it loads the room, and that's it. But it's the same engine."

## The job
The scope is `notes/rooms-one-path-scope.md` on branch `claude/rooms-engine-wip` (c2280a550). Read it first. Do its steps 1, 2 and 3,
in that order, on ONE branch and ONE PR:
1. The return point is one setting (`ShopDef.returnPoint`, true on the tower only; `canStartIn` reads it; back from a tower floor and
   the last spot become the same "open straight into a return point" call). Director's call: build it as Eric said on Dec 9: closing the
   app in any other building reopens in the center of town. A finished game in another building puts you outside its door, loading the
   street, not the building.
2. One way in: the five `setInside` places become one `enterRoom(home, part, how)`; the #1342 guard (nothing from the street fetched in
   a room opened straight into) runs on every way in.
3. A room names its own extras (its scene `RoomFx` and its own cards) in its `ShopDef`; `roomFxOf` and the tower's card branches leave
   Town.tsx.
The test of done: adding a room is its `ShopDef`, its art module and its house on the street, with no branch on its id anywhere in
Town.tsx. Grep and list what's left in the PR body.

Also, measure only (no build): the street's load under its card on a phone (4x CPU), opened from a room. Step 6 needs that number.

## How
- Read CLAUDE.md, docs/areas/town-square.md, docs/areas/battle-tower.md, docs/rules/eric.md, .claude/LESSONS.md. Run
  `node scripts/impact.mjs <files>` before starting and `--diff` before pushing.
- Branch `claude/rooms-one-path` from `claude/rooms-engine` (5c3195654, PR #1342, not merged yet). When #1342 merges, merge main in
  (merge, never rebase). Push work in progress at every real step to `claude/rooms-one-path-wip`; push to `claude/rooms-one-path` only
  when 1 to 3 are done and proven (each push to a PR branch cancels its running CI).
- Full lane: the tower's flows (floor, back, last spot, elevator), every door, the walk-up, Don Dough's walk-out, challenge in and back.
  Prove each on its existing spec (battle-tower, shop, boss-challenge, town-street-render's four paths). Nothing hidden or shifting; no
  guard test edited without Eric's OK (list any you think must change, don't change them).
- Done: PR body in notes/pr-body.md (short: what changed, player-visible changes including the return-point one, checks old -> new, the
  street-load number), send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head. Don't open the PR or wait on CI.
- Time: Eric wakes about 7 a.m. Central (13:00Z). Push WIP so he can see progress; quality over the deadline.

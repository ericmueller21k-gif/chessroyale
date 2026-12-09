# Every room on the world engine (Eric, Dec 9)

Model: Fable (Eric asked: "you just use Fable for this"). Effort high.

## Eric's words (verbatim, Dec 9, about 1:30 a.m. Central)
"The rooms are not different. How are they different than the fucking open part of the map? You walk into the room, it loads the room,
and that's it. But it's the same engine. ... there's not a lot in these small buildings. There's really not a lot in there. So I don't
even think we need to load them when anyone boots into the chess town itself. You can call it the world, you can call it the chess town,
it doesn't matter, it's all the same thing. The battle tower is no different. I mean, where it's different is that you're multiple in and
out, like you might stay in there a bit longer, but, you know, and maybe like the shop, like we may have a reason to like load the shop
every time somebody goes into the chess town area. But for all these individual boss rooms, they're not like needed to be loaded
immediately. Like honestly, if somebody walks into one, we could either render it, or you can render it like the moment they click go in
and there's like a 1 second thing there. That's honestly like, that should be enough to load. Those rooms are very tiny. And then when you
talk to a boss and like you hit challenge, the moment you hit challenge, it can probably just start loading it in the background. Or again,
I don't even care. You can just load all of it every time you load the chess town if we want ... Why would we run them both in tandem ever?
Every single thing should be built on the new engine in the entire open world. That's the whole point."
And earlier: "When I wake up, this is every building ... All the buildings, anything that we build in the future, it's all the same
fucking 3D engine now."

## Why
Since #1333 (Dec 9) the street is drawn by the world engine (`packages/app/src/world/`, `town/engine3d.ts`), but every building's rooms
(`town/shops/ShopRoom.tsx` and the room scenes and fx in `town/shops/`) still draw on the old 2D canvas. On Eric's iPhone the tower lobby
runs at about 40 fps with our JS at 0.4 ms a frame (the time goes to Safari rasterizing the 2D canvas); the street is smooth. His report:
`notes/assets/room-fps/eric-iphone-report.jpg` on this branch. The world-engine audit listed what the first room needs
(`docs/decisions/2026-12-08-world-engine-audit-2.md`: depth-tested ground, inside faces, moving lights, `setWorld`).

## The job
1. Read CLAUDE.md, docs/areas/town-square.md ("The world engine"), docs/areas/battle-tower.md, docs/rules/eric.md, .claude/LESSONS.md, and
   the previous helper's handoff (`notes/room-engine-handoff.md` on branch claude/room-fps, if it's there).
2. ONE general path in the world engine that draws any room (`LoadedRoom`: grid, floor, walls, props, keepers, bosses, crews, your pawn
   and ride, its fx), reusing each room's existing art as textures, so every room looks as today. Not a port per room. The old 2D room
   drawing is then gone from the open world, the same way `?engine=old` is the street's only fallback.
3. Loading, as Eric said: the tower (lobby and floor) and the shops may load with the town; small boss rooms load when you tap to go in,
   behind a short card (about a second); a boss's battle starts loading in the background the moment you tap Challenge. One engine, never
   two running together.
4. Order: the tower lobby first (prove it), then the tower floor, then every other room. Push at every real step (a restart loses anything
   unpushed). If a room's own fx or intro can't go through the path tonight, list it by name with the reason. Nothing dropped silently.
5. Proof: the lobby's frame times before and after on a phone-size page at drawn 2; every room's existing specs pass; one check added to an
   existing spec that fails if a room draws on the 2D canvas. Eric's standing rules: nothing hidden or shifting, figures keep their sizes
   and stay sharp, every key size checked (`node scripts/key-sizes.mjs`).

Branch: claude/rooms-engine from main. Time: Eric wants it when he wakes (about 7 a.m. Central, 13:00Z); push the lobby as soon as it
works so the director can ship it, then the rest. When a piece is ready: PR body in notes/pr-body.md (short: what changed, player-visible,
checks old -> new, the numbers), stills to reports/screenshots/rooms-engine/, send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR)
with the head. Say in your plan which pieces a second helper could take in parallel once your path is pushed.

## Eric's last message before bed (verbatim, Dec 9, about 1:30 a.m. Central)
"one set of code for every room, even the battle tower. The only difference is a switch in the battle tower that basically says, hey, if
you left the town, you spawn back here after you've left. Everything else you can always just spawn back in the center of town. But other
than that, I mean, all the idea behind a building should be coded the same ... say you just play one of the bosses in their building, and
then after the game's over, you hit back to the town, because, you know, in that case, you never stay in their building. It always spawns
you right outside their door. So, like, for those cases, you know, like, you're gonna have to load the town itself, not the building. ...
I'm gonna notice lag in the room, and then it's gonna be like, oh, we're accidentally loaded the whole town, like, instantly. And I just
don't want that to happen again. I mean, again, loading screens, if we can't load in the background, or if we can't load during, like, a
clever spot, like on an endgame screen, loading screens are preferred over any time a frame is dropped. ... more important than that even
is making sure, like, all those audit problems we ran into, that there was just so much slop. ... once this new engine is done well, a new
room should be easy to build, because effectively what we're doing here is we're just converting all these rooms using the new engine. So
we shouldn't be running into any of these problems."

What that means for the build:
- One building class/path for every room. The tower differs by one setting: it's a return point (you come back into it). Every other
  building returns you outside its door, which loads the street, not the building.
- Inside a room, nothing from outside it loads or runs (the street's world, people, pictures, sounds). Guard it in a test.
- A dropped frame is worse than a loading card: load in the background or at a clever moment (a result screen) where you can; otherwise
  show a card. Never load while the player is moving around.
- Clean, small code with no slop: adding a new room later should be a room definition and its art, nothing more.

# A/B stills of every room: the old 2D room against the room on the world engine (Dec 9)

Model Fable (Eric chose Fable for the rooms job), effort high (judging pixel art by eye).

## Why
Eric, Dec 9: every building's rooms move onto the same 3D world engine as the street, and they must look the same as today ("All the
buildings, anything that we build in the future, it's all the same fucking 3D engine now"). The main helper (session
session_01JuCWRt8dMU3jWT2GYBbQcp, branch claude/rooms-engine) is moving the rooms onto the engine's GPU layer (`world/pen.ts`); `?engine=old`
still draws today's 2D room. Your job is the check that nothing looks different.

## The job
1. On branch claude/rooms-engine (read only: never edit `packages/app/src/world/`, `town/shops/ShopRoom.tsx` or the engine; don't push to
   that branch), list every room a player can enter (`town/shops/shops.ts`, the bosses' rooms and their back rooms, the tower lobby and
   floor, the Recluse's rooms, the walk-up, Rolling Dough, any intro scene).
2. For each room, a still of `?engine=old` and of the new engine, same view, on a phone (iPhone 13 emulation) and a computer window
   (1440x900), plus its Close view where it has one. Build them with Playwright (`require('playwright')`, the e2e helpers in e2e/helpers.ts
   show how to reach each room). Compare by eye and by pixel diff.
3. Report each difference: room, view, where, what (missing piece, wrong order, color, blur, size, shift), with a crop. Eric's standing
   rules: nothing hidden or shifting, figures keep their sizes and stay sharp.
4. Put the sheets and crops in reports/screenshots/rooms-ab/ on your own branch claude/rooms-ab (from claude/rooms-engine), push, and send
   the list to the main helper (session_01JuCWRt8dMU3jWT2GYBbQcp) and the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with send_message:
   first the tower lobby and floor as soon as they're done, then the rest in one list. Re-run on the main helper's newer heads when it asks.
Keep it lean: a still per room per view, not every attempt. Stop when the list is sent and the main helper has no more asks.

# The Battle Tower's shopkeeper: a harbor seal merchant (the clerk's opposite number)

Draw **the shopkeeper** of the Battle Tower, a new character: a **harbor seal** who keeps a little shop on the east side of the
tower's lobby, across the room from **the clerk** (a penguin bellhop behind the front counter on the west side). Eric, Dec 5:
"since the clerk's a penguin… it can be a seal, and he wears the same kind of hat, but he like stands up just on his fin or
whatever, or like his back fin… same kind of idea as how the penguin's drawn… he has his little shop there". He is **nobody's
kid**: not a boss's sidekick, not tied to any boss's look. He belongs to HunChess itself, like the clerk.

**Start by reading the clerk**, your model in every way: `scripts/boss-art/out/sidekick-tower-clerk/sidekick-tower-clerk.ts`
(palette, outline, the rig, the cap, the bow tie, the frame size, how idle and wave are built). The reference picture in the first
message is the clerk's idle at 4x and at phone size beside Boingo. The seal must look like he was drawn by the same hand, at the
same size: same pixel size, the same dark outline (`k`, `#0e1014`) and faint halo, three-quarters, light from the top left.

## The look
- **A harbor seal standing upright on his hind flippers** (the tail fins spread flat on the floor like a little fishtail stand,
  his body a smooth tapering bean rising from them, like the clerk's penguin bean). Two short **fore-flippers** at his sides.
  A round head, a short muzzle with a dark nose, **whiskers** (a few 1 px pale dots/lines on the muzzle), big dark round friendly
  eyes with a white catchlight. Harbor seal coat: soft **dove-gray** (about `#8d949c`, lit `#b4bac0`, shade `#5f666f`) with a
  scatter of darker **spots** (`#4a5059`, a few, fixed: never random per frame), a paler **cream-gray belly** (`#dcd8cf`).
- **The clerk's hat, exactly:** the **gold pillbox cap with the chin strap** (copy the clerk's cap part and strap: same pixels,
  same golds `#f4b740` / `#c8860d` / `#8a5c08` and pale `#ffe39a`), sat a little jauntily on his round head.
- **One more house touch, kept simple:** a **gold bow tie** at his throat, as the clerk's. No jacket, no vest: his own spotted
  coat shows.
- **Character:** friendly, a little sly, a merchant who likes a deal: a relaxed half-smile at one corner of the muzzle, one brow
  a touch raised, eyes a little narrowed in a knowing way (not sleepy, not mean). Cute and readable first: a seal shopkeeper in a
  gold cap at a glance.
- **Facing our LEFT** (west), mirrored from the clerk, who faces our right: in the lobby they face each other across the room.
  Draw him facing left (the muzzle pointing left), with the light still from the **top left** (so his lit side is the far/back
  of his head and his top). Do not draw him facing right.

## Size (the same as the clerk)
- Frame **64 x 68** (drawn on a 64 x 64 grid set 4 px lower for headroom, as the clerk is), the foot near (33, 65), the bottom
  of his tail flippers at y 64.
- **About 55 to 58 px tall** from the floor to the top of his cap (the clerk is 57).
- He stands **behind a shop counter about 30 px tall**: his **cap, face, whiskers and bow tie must sit in his top 26 px** so
  they show over it (the bow tie at least 2 px above the counter's top, as the clerk's).

## The animations (whole pixels; a rig, so a pose is a few numbers)
- **idle** (loops, about 3 s; what's on screen most): a slow breath (1 px), a slow blink, a **whisker twitch** (the whiskers
  flick once or twice), and now and then a little sly side-glance or a pleased nose wiggle. Calm.
- **talk** (loops, about 1.2 s): he chats to a customer: the muzzle opens and closes in a few shapes, the near fore-flipper
  gestures (a little open-flipper "have a look"), a brow lift. Readable as talking at phone size.
- **wave** (plays once, about 1.2 s): he raises a fore-flipper in a friendly wave (two or three wave positions, eyes happy),
  then settles back to his idle pose. His hello when you walk up.
- **walk** and **sit**: the game's sheet needs these rows, but he never leaves his shop: make each **one frame**, his idle's
  first frame (`walk` and `sit` = that one standing frame, 300 ms, looping).
- Nothing else: no battle moments (entrance, capture, defeat…). Ignore "missing animation" warnings for those.

## Exports
Export the character as `SIDEKICK_TOWER_SHOPKEEPER`, id `sidekick-tower-shopkeeper`, name "Shopkeeper", with anims `idle`,
`talk`, `wave`, `walk`, `sit`.

## Quality bar
Look at idle, talk and wave at 4x, and the idle at phone size beside Boingo (`with: "clown"`), before calling done. He should
read at a glance as a harbor seal standing on his tail in a gold cap and bow tie, friendly and a little sly, and look like the
clerk's colleague (same size, outline weight and detail). Clean, cute and readable beats intricate. Keep the spots and whiskers
few and fixed.

Call done with notes: the frame size and foot, how tall he stands from his flippers to the top of his cap, the rows of his eyes,
muzzle and bow tie above the floor (to place him behind the counter), and each animation's frames and length.

## How to write it
Write a short skeleton first (palette, head, body, cap, tie, the idle's first frame) and render it; then the flippers, the
animations a few at a time, rendering as you go. Keep each turn's writing under about 600 lines.

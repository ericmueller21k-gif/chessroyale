# Hollow's smoke cloud (a ride, Boss Series): Eric's redesign, Nov 28

Draw a new ride for the boss Hollow, replacing his old ride (a Christmas bulb Eric found "cheap", "like junk": "It doesn't fit
with the rest"). Hollow is the Darkness boss: a lanky, shaggy creature of charcoal-black fur with glowing gold eyes, a swirling
band of violet darkness through his middle, and a strand of Christmas lights (the reference `hollow-idle.png`). On the board he
throws dark smoke over squares: the references `hollow-darkSquare-*.png` (a square covered in his dark: billows of near-black
violet smoke, lit a little from the top left, with tiny violet glints, wisps at the rim) and `hollow-darkPour-fly.png` (the same
smoke in flight). **The ride is that smoke.**

- **Eric's words:** "a cloud of dark smoke, like the stuff that he throws onto the board, basically, just like that. Almost like a
  cloud, a little mini cloud that you sit on that's dark, and then ... has a dark trail."
- **The shape:** a small, plump cloud of his dark smoke, floating a little above the ground, about as wide as a pawn and a half,
  made of round billows (the board cloud's shapes: several overlapping puffs round a dark middle, lit tops a little lighter),
  with a few soft wisps curling off its back edge (our left) as if it drifts. Its outline is the item style's bold dark line
  round the whole cloud (smoothly scalloped puffs, not pixel steps); inside, a few darker lines or shades separate the billows.
- **The pawn sits on it,** upright, its very bottom sunk into the top puffs (like sitting in a beanbag), never cut in half. Put
  a puff or two in front of the pawn's base (the cloud's Front) so it reads as sitting *in* the smoke.
- **Colors (two):**
  - **The smoke is the painted part (the item's color, `p`), always dark:** paint the cloud's body with a `Region` whose `fill`
    is the item's color mixed heavily toward black (e.g. `darken(p.hex, 0.72)`), its lit tops a little less dark (e.g.
    `darken(p.hex, 0.55)` billow highlights clipped inside it), so every color reads as dark smoke tinted by its color: Red a
    dark maroon smoke, Yellow a dark olive-brown, Cobalt a deep navy, Midnight nearly black, Pearl a dark gray. Check Red,
    Yellow, Cobalt, Midnight and Pearl, and say in your notes how it reads in each.
  - **The second color (`p2`): his lights.** A few tiny glints twinkling in the smoke (the board cloud's little four-point
    glints, 2 to 4 of them), in a light tint of the second color (`lighten(p2.hex, 0.35)` or so), each one blinking on and off in
    turn. They should read at town size as a few tiny sparks, never as big blobs.
  - Nothing else: no bulbs, no strand, no face, no eyes on the cloud.
- **Idle:** the cloud bobs gently and its billows churn slowly (puffs swelling and shrinking a little, turning like the board
  cloud's 8-frame loop), the wisps at its back curling, the glints twinkling. About 2 to 3 s a loop.
- **Town move:** it drifts across the square, bobbing, its back wisps streaming behind (they go along with it), a slight lean
  forward. One square per move, dx 0 to 100; its last frame leads into the next move's first.
- **Front and back views (draw both):** the same cloud seen end-on, a rounder pile of billows with the pawn sitting in its top,
  centered, at the same height as on the side; from behind, the wisps curl toward us. Their move: in place (dx about 0), the
  same bob and churn, the glints twinkling.
- **Its trail mark (keep this exact one):** copy the old ride's trail mark as it is, the smoky smudge below, as `trail`:
  `trail: { ms: [180, 180, 180, 160], w: 32, h: 18, Mark: SmudgeMark }` with this code (imports from the kit as needed):

```tsx
const SMOKE = "#241a33";
function SmudgeMark({ p, p2, f }: TrailProps) {
  const gid = `${p.id}-smudge-${f}`;
  const glint = lighten(p2.hex, 0.35);
  const a = [0.85, 0.6, 0.4, 0.18][f] ?? 0;
  const g = [0.7, 0.45, 0.2, 0][f] ?? 0;
  const grow = [1, 1.06, 1.1, 1.12][f] ?? 1;
  const blobs: [number, number, number, number][] =
    f < 2
      ? [[0, 0, 13 * grow, 6.5 * grow]]
      : f === 2
        ? [[-7, -1, 6, 3.5], [4, 1.5, 6.5, 3.2], [9, -2.5, 3.5, 2], [-1, -3, 4, 2.2]]
        : [[-9, -1.5, 3.5, 2], [6, 2, 4, 1.8], [11, -3, 2.2, 1.3]];
  return (
    <g>
      <defs>
        <radialGradient id={gid} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color={SMOKE} stop-opacity={a} />
          <stop offset="0.55" stop-color={SMOKE} stop-opacity={a * 0.8} />
          <stop offset="1" stop-color={SMOKE} stop-opacity="0" />
        </radialGradient>
      </defs>
      {blobs.map(([x, y, rx, ry], i) => (
        <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${gid})`} />
      ))}
      {g > 0 && <ellipse cx={0} cy={0} rx={3.5} ry={1.8} fill={glint} opacity={g} />}
    </g>
  );
}
```

- **Size (Eric: "be cognizant of the horizontal size"):** the whole ride, wisps included, every frame of every view, at most
  **110 units wide** (a small cloud: it should look like a mini cloud, not a carpet), and its top no higher than the pawn's
  shoulders. A soft dark shadow on the ground under it, shrinking a little as it rises.
- It must read at town size (a pawn about 45 px) as a dark cloud with a pawn on it, and look great at 4x. Spooky-cute, soft,
  in the item style (bold dark outlines, flat fills, a highlight or two), matching the other rides. Never draw letters or numbers.
- Tier: mythic, two colors (`colors: 2`). Name it "Hollow's Smog", id "hollow-smoke-ride". Its line: "A scrap of Hollow's own
  dark, rolled up and tamed. It goes where you go and leaves a little gloom behind." Say in your notes the ride's width in units.

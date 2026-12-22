/**
 * Shrinking a picture of smooth shapes (your pawn, made big: town/you-figure.ts `yourPx`) without a ragged or a soft edge: a pixel of the
 * screen is the average of every texel under it, each by how much of it is there. The street's figures (engine.ts SPRITE_FS) and the rooms'
 * pen (pen.ts) share it. `p`: the pixel's middle in texels; `r`: half its reach across and down; `box`: the picture's own rectangle.
 * It reads 17 texels a side at most: down to a sixteenth of the picture's size.
 */
export const AVERAGED = `
vec4 averaged(sampler2D map, vec2 p, vec2 r, vec4 box) {
  ivec2 a = ivec2(floor(p - r));
  vec4 sum = vec4(0.0);
  float all = 0.0;
  for (int y = 0; y < 17; y++) {
    float h = min(float(a.y + y + 1), p.y + r.y) - max(float(a.y + y), p.y - r.y);
    if (h <= 0.0) break;
    for (int x = 0; x < 17; x++) {
      float w = min(float(a.x + x + 1), p.x + r.x) - max(float(a.x + x), p.x - r.x);
      if (w <= 0.0) break;
      sum += texelFetch(map, clamp(a + ivec2(x, y), ivec2(box.xy), ivec2(box.zw) - 1), 0) * w * h;
      all += w * h;
    }
  }
  return sum / all;
}
`;

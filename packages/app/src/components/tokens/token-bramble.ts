/**
 * Bramble's boss token (Dec 28): the other tokens' coin (40 x 40, Birdie's gold and navy disc), his face on it in his party hat (the
 * circus, Eric, Dec 28), the pom-pom inside the coin's ring. He blinks now and then. His colors: town/houses/honey-kit.ts.
 */
import type { Character, Layer, Part } from "../../characters/sprite.ts";
import { paint } from "../../town/houses/kit.ts";
import { band, type Placed } from "../../town/houses/honey-kit.ts";
import { TOKEN_BIRDIE } from "./token-birdie.ts";
import { C } from "./coin.ts";

const inside = (x: number, y: number) => Math.hypot(x + 0.5 - C, y + 0.5 - C) < 14.2;
const TOKEN_PAL: Record<string, string> = {
  ...TOKEN_BIRDIE.palette, k: "#1a0f08",
  a: "#50301a", b: "#754823", c: "#9a6530", d: "#bb8242", e: "#d7a35e", f: "#ebc48a", g: "#321d11", h: "#4a2d1a", i: "#653f25",
  w: "#fff8ea", n: "#1a100e", "1": "#8a4306", "2": "#c96f0a", "3": "#f0a011", "4": "#ffc832", "5": "#ffe98f", "6": "#fffbe6", F: "#17508f", G: "#2f86d8", I: "#9ad3ff",
  T: "#3cc4a8", U: "#1f9c86", V: "#136f62", R: "#c8283c", S: "#f0586a",
};
const tuftEdge = (a: number) => 0.55 * Math.sin(a * 13) + 0.35 * Math.sin(a * 7 + 1);
const ear = (cx: number) => paint(cx - 5, 6, 10, 12, (x, y) => {
  const d = Math.hypot(x + 0.5 - cx, y + 0.5 - 12.5);
  if (d > 4.4 || !inside(x, y)) return null;
  return d < 2 ? "h" : x + y < cx + 10.5 ? "d" : "c";
});
const head = paint(7, 8, 26, 24, (x, y) => {
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - 20.5;
  const a = Math.atan2(dy, dx);
  if (!inside(x, y) || Math.hypot(dx / 10.6, dy / 9.6) > 1 + tuftEdge(a) * 0.06) return null;
  const l = 0.62 - 0.035 * dx - 0.045 * dy + ((x * 7 + y * 11) % 5 === 0 ? -0.16 : 0);
  return band(Math.max(0, Math.min(0.999, l)), "bcdef");
});
const muzzle = paint(13, 20, 14, 11, (x, y) => {
  const d = ((x + 0.5 - C) / 6) ** 2 + ((y + 0.5 - 25) / 4.7) ** 2;
  return d > 1 ? null : x + y < 43 ? "f" : x + y > 49 ? "d" : "e";
}, false);
const face = paint(10, 14, 20, 17, (x, y) => {
  const dx = Math.abs(x + 0.5 - C);
  if (y >= 21 && y <= 23 && dx < (y === 23 ? 1.2 : 2.6)) return y === 21 && x < 20 ? "w" : "n"; // his nose
  if (y === 24 && dx < 1) return "n";
  if ((y === 26 && dx > 0.6 && dx < 2.8) || (y === 25 && dx < 1)) return "g";
  return null;
}, false);
const eyesOf = (shut: boolean) => paint(12, 15, 16, 5, (x, y) => {
  const s = x < C ? x - 14 : 25 - x;
  if (shut) return y === 18 && s >= 0 && s <= 2 ? "g" : y === 17 && s === 1 ? "g" : null;
  if (y < 16 || y > 18 || s < 0 || s > 2 || ((s === 0 || s === 2) && y === 18)) return null;
  return y === 16 && (x === 14 || x === 23) ? "w" : "n";
}, false);
/** His party hat (characters/bramble-circus.ts's teal, dots and band) and its red pom-pom. */
const hat = paint(12, 8, 16, 11, (x, y) => {
  const half = (y - 7) * 0.56;
  const dx = x + 0.5 - C;
  if (y > 17 || Math.abs(dx) > half + 0.4) return null;
  if (y >= 16) return dx < -1 ? "4" : "3";
  return (x === 19 && y === 11) || (x === 20 && y === 13) || (x === 17 && y === 14) || (x === 22 && y === 15) ? "w" : dx < -half * 0.2 ? "T" : dx > half * 0.5 ? "V" : "U";
});
const pom = paint(16, 5, 8, 6, (x, y) => (Math.hypot(x + 0.5 - C, y + 0.5 - 7.5) > 2.3 ? null : x + y < 27 ? "S" : "R"));
const disc: Placed = { part: TOKEN_BIRDIE.parts.disc!, at: [0, 0] };
/** (His face 4 px lower than a bare one, for the hat.) */
const low = (p: Placed): Placed => ({ ...p, at: [p.at[0], p.at[1] + 4] });
const coin = (shut: boolean) => [disc, ...[ear(11), ear(29), head, muzzle, face, eyesOf(shut)].map(low), hat, pom];
const parts: Record<string, Part> = {};
const frame = (name: string, ms: number, shut: boolean) => ({ ms, layers: coin(shut).map((b, i): Layer => ((parts[`${name}${i}`] = b.part), { part: `${name}${i}`, x: b.at[0], y: b.at[1] })) });
export const TOKEN_BRAMBLE: Character = {
  id: "token-bramble",
  name: "Bramble token",
  w: 40,
  h: 40,
  foot: [20, 39],
  palette: TOKEN_PAL,
  parts,
  anims: { idle: { loop: true, frames: [frame("open", 1800, false), frame("shut", 150, true)] } },
  ...(TOKEN_BIRDIE.halo ? { halo: TOKEN_BIRDIE.halo } : {}),
};

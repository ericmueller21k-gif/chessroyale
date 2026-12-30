/**
 * The blacksmith walrus's sounds (Dec 30), made in code (synth.ts): his hammer. `strike`, on your item: a heavy steel hammer on a big anvil
 * (a low knock under two clear bells of iron, the anvil's ring dying away), deep as he is. `last`, his third strike, the one that sets the
 * etching: the same hit lower and longer. `tap`, his work on the hot bar in the town shop, which plays all the time he's near: hot metal
 * gives, so it's a short dull tink with hardly any ring (sound.ts `smithTap`, quieter the farther you stand).
 *
 * Each is a pure function of the sample rate, and stays quieter than a piece's move (walrus.test.ts measures it).
 */
import { bandpass, noise, osc, render, sine, soft, soundCache } from "./synth.ts";

export type WalrusSound = "strike" | "last" | "tap";

/** One hammer blow: a knock at `low` Hz, iron ringing round `f` Hz for `d` seconds at `ring`, and the grit of the contact. */
function blow(rate: number, f: number, low: number, d: number, ring: number): Float32Array {
  // (An anvil's partials aren't a chord's: these are what keeps it iron rather than a bell.)
  const parts = ([[1, 1, 0.42], [1.47, 0.6, 0.3], [2.09, 0.45, 0.2], [2.76, 0.3, 0.12]] as const).map(([m, a, len]) => ({ o: osc(rate, () => f * m, sine), a, len: len * d }));
  const knock = osc(rate, (t) => low * (1 + 1.2 * Math.exp(-t / 0.012)), sine);
  const grit = bandpass(rate, () => 3200, 1.2, noise(61));
  return render(rate, d, (t) => {
    const end = Math.min(1, (d - t) / 0.03);
    const iron = parts.reduce((s, p) => s + p.a * Math.exp(-t / p.len) * p.o(t), 0);
    return end * Math.min(1, t / 0.001) * (ring * iron + 0.9 * Math.exp(-t / 0.05) * knock(t) + 0.7 * Math.exp(-t / 0.006) * grit(t));
  });
}

const SOUNDS: Record<WalrusSound, (rate: number) => Float32Array> = {
  strike: (rate) => blow(rate, 620, 120, 0.7, 0.42),
  last: (rate) => blow(rate, 465, 84, 1.1, 0.5),
  tap: (rate) => blow(rate, 980, 210, 0.16, 0.22),
};
const LEVEL: Record<WalrusSound, number> = { strike: 0.15, last: 0.148, tap: 0.065 };

const cache = soundCache("walrus");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function walrusSound(name: WalrusSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) cache.set(key, (s = SOUNDS[name](rate).map((v) => soft(v * LEVEL[name]))));
  return s;
}
export const WALRUS_SOUNDS = Object.keys(SOUNDS) as WalrusSound[];

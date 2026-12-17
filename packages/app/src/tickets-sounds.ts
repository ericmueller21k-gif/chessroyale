/**
 * The Battle Tower's ticket sounds (Dec 7), ours, synthesized like the claw machine's (no files, no licenses; characters/synth.ts), each a
 * pure function of the sample rate (its noise seeded), so a test can measure it:
 * - `buy`: an item bought at the seal's counter, a short "bought it": a papery swipe (the tickets handed over), then a bright two-note
 *   register chime, the second a fourth above the first.
 * - `riffle`: a pile of tickets settling on the result screen, the ticket twin of the coins' clink: a papery riffle, like running a thumb
 *   across the top of a deck of cards, one flick for each ticket of a pile (TICKET_STACK.pile, TICKET_STACK.gapMs apart) and a soft pat as
 *   the last lands.
 * Both sit where the coins' clink does: about 4 dB under a move's mean loudness, under a soft ceiling.
 */
import { TICKET_STACK } from "@chessroyale/core";
import { MOVE_MEAN_DB, bandpass, lowpass, noise, render, soft, soundCache, type Voice } from "./characters/synth.ts";

export type TicketSound = "buy" | "riffle";

/** Up in `attack`, then down by e every `decay` (seconds); silent before `at`. */
const env = (t: number, at: number, attack: number, decay: number) => (t < at ? 0 : Math.min(1, (t - at) / attack) * Math.exp(-(t - at) / decay));

/** A small bell struck at `at`: a few inharmonic partials ringing down, the higher ones sooner. */
function bell(at: number, base: number, decay: number): Voice {
  const partials: readonly (readonly [number, number])[] = [
    [1, 1],
    [2.01, 0.35],
    [3.9, 0.12],
  ];
  return (t) => {
    const age = t - at;
    if (age < 0 || age > decay * 10) return 0;
    let s = 0;
    for (const [k, a] of partials) s += a * Math.exp(-age / (decay / k)) * Math.sin(2 * Math.PI * base * k * age);
    // (A 2 ms rise, so the strike never clicks.)
    return s * Math.min(1, age / 0.002);
  };
}

const SOUNDS: Record<TicketSound, (rate: number) => Float32Array> = {
  buy: (rate) => {
    const swipe = bandpass(rate, (t) => 2400 + 9000 * t, 1.6, noise(711));
    const a = bell(0.07, 1318.5, 0.12);
    const b = bell(0.15, 1760, 0.2);
    return render(rate, 0.6, (t) => 0.5 * env(t, 0, 0.012, 0.03) * swipe(t) + 0.8 * a(t) + b(t));
  },
  riffle: (rate) => {
    const gap = TICKET_STACK.gapMs / 1000;
    const n = TICKET_STACK.pile;
    // (Each flick a little brighter or duller than the last, so the run never sounds like one sample repeated.)
    const hi = bandpass(rate, (t) => 3800 + 900 * Math.sin(t * 97), 2.2, noise(712));
    const pat = lowpass(rate, 520, noise(713));
    return render(rate, gap * n + 0.12, (t) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += (0.75 + 0.25 * ((i * 7) % 4) / 3) * env(t, i * gap, 0.0015, 0.007);
      return s * hi(t) + 1.4 * env(t, (n - 1) * gap + 0.004, 0.003, 0.025) * pat(t);
    });
  },
};

/** Each at about 4 dB under a move's mean loudness (as the coins' clink sits), its peaks under a soft ceiling well below a move's. */
const TARGET_DB = MOVE_MEAN_DB - 4;

const cache = soundCache("tickets");
/** The samples for one of the ticket sounds at a sample rate (made once, then reused). */
export function ticketSound(name: TicketSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    const raw = SOUNDS[name](rate);
    let sum = 0;
    for (const v of raw) sum += v * v;
    const db = sum > 0 ? 10 * Math.log10(sum / raw.length) : TARGET_DB;
    const gain = 10 ** ((TARGET_DB - db) / 20);
    s = raw.map((v) => soft(v * gain));
    cache.set(key, s);
  }
  return s;
}

export const TICKET_SOUNDS = Object.keys(SOUNDS) as TicketSound[];

import { TUTORIAL } from "@chessroyale/core";
import { gameBus, isMuted } from "../sound.ts";
import { mumbleLine, syllables } from "./mumble.ts";

/** The mumble played through the game's own sound (its level, its mute). */
let bank: { ctx: AudioContext; sounds: AudioBuffer[] } | null = null;
function bankFor(ctx: AudioContext): AudioBuffer[] {
  if (bank?.ctx === ctx) return bank.sounds;
  const sounds = syllables(ctx.sampleRate).map((data) => {
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    return b;
  });
  bank = { ctx, sounds };
  return sounds;
}

/** Makes the syllables ahead (under the dark, never on a line's first frame). */
export function warmMumble(): void {
  const bus = gameBus();
  if (bus) bankFor(bus.ctx);
}

/** Mumbles a line from its first letter, or from `from` ms into it. Answers its stop (the line shown whole, or gone): what's still to come isn't heard. */
export function mumble(text: string, from = 0): () => void {
  const bus = gameBus();
  if (!bus || isMuted() || bus.ctx.state !== "running") return () => undefined;
  const { ctx, out } = bus;
  const sounds = bankFor(ctx);
  const all = ctx.createGain();
  all.connect(out);
  const t0 = ctx.currentTime + 0.02;
  const playing = mumbleLine(text, TUTORIAL.typeMs).filter((m) => m.at >= from).map((m) => {
    const src = ctx.createBufferSource();
    src.buffer = sounds[m.n]!;
    src.playbackRate.value = m.rate;
    const g = ctx.createGain();
    g.gain.value = m.level;
    src.connect(g).connect(all);
    src.start(t0 + (m.at - from) / 1000);
    return src;
  });
  return () => {
    const now = ctx.currentTime;
    all.gain.setValueAtTime(1, now);
    all.gain.linearRampToValueAtTime(0, now + 0.05);
    for (const s of playing) s.stop(now + 0.06);
  };
}
